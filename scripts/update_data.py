#!/usr/bin/env python3
"""Daily data refresh for the EU gas & LNG desk monitor.

Writes data/market.json. Each section is fetched on its own: if a source fails,
the previous value is kept and the failure is recorded in "status", so the page
always has something to show and says how fresh it is.

Sources
- GIE AGSI+ (EU and country storage) and GIE ALSI (LNG terminals): free API key,
  read from the AGSI_API_KEY environment variable (a GitHub Actions secret).
  GIE asks users to credit "GIE AGSI+" / "GIE ALSI" as the source.
- Yahoo Finance via yfinance: NYMEX TTF front month (TTF=F) and monthly contracts
  (TTF<month><yy>.NYM), Henry Hub (NG=F), JKM (JKM=F), EUR/USD (EURUSD=X).
- data.economie.gouv.fr: French station fuel prices (national diesel average).
"""
import datetime as dt
import json
import os
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "market.json"
KEY = os.environ.get("AGSI_API_KEY", "").strip()
UA = {"User-Agent": "eu-gas-lng-monitor (github.com/agatheechegut/eu-gas-lng-monitor)"}
MCODES = "FGHJKMNQUVXZ"
STORAGE_COUNTRIES = {"de": "Germany", "fr": "France", "it": "Italy", "nl": "Netherlands", "at": "Austria",
                     "es": "Spain", "pl": "Poland", "cz": "Czechia", "hu": "Hungary", "sk": "Slovakia",
                     "be": "Belgium", "pt": "Portugal", "lv": "Latvia", "ro": "Romania", "bg": "Bulgaria",
                     "dk": "Denmark", "hr": "Croatia", "se": "Sweden"}
LNG_COUNTRIES = {"fr": "France", "be": "Belgium", "nl": "Netherlands", "es": "Spain", "it": "Italy",
                 "de": "Germany", "pl": "Poland", "lt": "Lithuania", "pt": "Portugal", "gr": "Greece",
                 "hr": "Croatia", "fi": "Finland"}


def log(*a):
    print(*a, flush=True)


def num(x):
    try:
        v = float(x)
        return v if v == v else None
    except (TypeError, ValueError):
        return None


def today():
    return dt.datetime.now(dt.timezone.utc).date()


def doy(d):
    """Day of year on a 365-day calendar, 0-based; 29 Feb has no slot."""
    if d.month == 2 and d.day == 29:
        return None
    return (dt.date(2001, d.month, d.day) - dt.date(2001, 1, 1)).days


# ---------------------------------------------------------------- GIE AGSI+ / ALSI
def gie(base, params, max_pages=20):
    rows, page = [], 1
    while True:
        q = dict(params, page=page, size=300)
        r = None
        for attempt in range(5):
            r = requests.get(base, params=q, headers={**UA, "x-key": KEY}, timeout=90)
            if r.status_code == 200:
                break
            if r.status_code in (429, 500, 502, 503, 504):
                time.sleep(5 * (attempt + 1))
                continue
            r.raise_for_status()
        r.raise_for_status()
        j = r.json()
        rows += j.get("data", []) or []
        last = int(j.get("last_page") or 1)
        if page >= last or page >= max_pages:
            break
        page += 1
        time.sleep(1.0)
    return rows


def storage():
    t = today()
    rows = gie("https://agsi.gie.eu/api", {"type": "eu", "from": f"{t.year - 6}-01-01", "to": t.isoformat()})
    recs = []
    for r in rows:
        try:
            d = dt.date.fromisoformat(r["gasDayStart"])
        except (KeyError, ValueError):
            continue
        f = num(r.get("full"))
        if f is None:
            continue
        recs.append((d, f, num(r.get("gasInStorage")), num(r.get("workingGasVolume")),
                     num(r.get("injection")) or 0.0, num(r.get("withdrawal")) or 0.0))
    if not recs:
        raise RuntimeError("AGSI returned no EU rows")
    recs.sort(key=lambda x: x[0])
    d0, f0, g0, w0, _, _ = recs[-1]
    by = {}
    for d, f, *_ in recs:
        k = doy(d)
        if k is not None:
            by.setdefault(d.year, {})[k] = f
    Y = d0.year
    hist = [y for y in range(Y - 5, Y) if y in by]
    avg, lo, hi = [], [], []
    for k in range(365):
        vals = [by[y][k] for y in hist if k in by[y]]
        if len(vals) >= 3:
            avg.append([k, round(sum(vals) / len(vals), 2)])
            lo.append([k, round(min(vals), 2)])
            hi.append([k, round(max(vals), 2)])
    last7 = [x for x in recs if (d0 - x[0]).days < 7]
    wd7 = round(sum((x[5] - x[4]) / 1000 for x in last7) / len(last7), 2) if last7 else None
    a0 = dict(avg).get(doy(d0) if doy(d0) is not None else 58)
    out = {
        "asof": d0.isoformat(), "full": round(f0, 2), "twh": round(g0, 1) if g0 else None,
        "wgv": round(w0, 1) if w0 else None, "wd7": wd7, "wd7_label": "last 7 days",
        "vs5y": round(f0 - a0, 1) if a0 is not None else None, "year": Y,
        "years5": [hist[0], hist[-1]] if hist else None,
        "cur": sorted([[k, round(v, 2)] for k, v in by.get(Y, {}).items()]),
        "ly": sorted([[k, round(v, 2)] for k, v in by.get(Y - 1, {}).items()]),
        "avg": avg, "min": lo, "max": hi,
    }
    rows_c = []
    for code, name in STORAGE_COUNTRIES.items():
        try:
            rr = gie("https://agsi.gie.eu/api", {"country": code, "from": (t - dt.timedelta(days=10)).isoformat(),
                                                 "to": t.isoformat()}, max_pages=1)
            rr = [x for x in rr if num(x.get("full")) is not None]
            if rr:
                b = max(rr, key=lambda x: x["gasDayStart"])
                rows_c.append([name, round(num(b["full"]), 2), round(num(b.get("workingGasVolume")) or 0, 1),
                               b["gasDayStart"]])
        except Exception as e:  # keep going country by country
            log("  storage country", code, "failed:", e)
        time.sleep(1.0)
    if rows_c:
        rows_c.sort(key=lambda r: r[1])
        out["countries"] = {"asof": max(r[3] for r in rows_c), "eu": out["full"], "rows": [r[:3] for r in rows_c]}
        de = next((r for r in rows_c if r[0] == "Germany"), None)
        if de:
            out["de"] = {"asof": de[3], "v": de[1]}
    return out


def terminals():
    t = today()
    eu = gie("https://alsi.gie.eu/api", {"type": "eu", "from": (t - dt.timedelta(days=75)).isoformat(),
                                         "to": t.isoformat()}, max_pages=2)
    series = sorted([[x["gasDayStart"], round(num(x.get("sendOut")), 1)] for x in eu
                     if x.get("gasDayStart") and num(x.get("sendOut")) is not None])
    rows = []
    for code, name in LNG_COUNTRIES.items():
        try:
            rr = gie("https://alsi.gie.eu/api", {"country": code, "from": (t - dt.timedelta(days=14)).isoformat(),
                                                 "to": t.isoformat()}, max_pages=1)
            rr = sorted([x for x in rr if num(x.get("sendOut")) is not None], key=lambda x: x["gasDayStart"])
            if not rr:
                continue
            last = rr[-1]
            inv, mx = last.get("inventory") or {}, last.get("dtmi") or {}
            ig = num(inv.get("gwh")) if isinstance(inv, dict) else None
            mg = num(mx.get("gwh")) if isinstance(mx, dict) else None
            so = num(last["sendOut"])
            dtrs = num(last.get("dtrs"))
            s7 = [num(x["sendOut"]) for x in rr[-7:]]
            rows.append([name, round(so, 1), round(sum(s7) / len(s7), 1),
                         round(100 * ig / mg, 1) if ig is not None and mg else None,
                         round(100 * so / dtrs, 1) if dtrs else None, last["gasDayStart"]])
        except Exception as e:
            log("  terminal country", code, "failed:", e)
        time.sleep(1.0)
    if not rows and not series:
        raise RuntimeError("ALSI returned no data")
    rows.sort(key=lambda r: -r[2])
    dates = [r[5] for r in rows] + ([series[-1][0]] if series else [])
    return {"asof": max(dates), "rows": [r[:5] for r in rows], "eu": series[-60:]}


# ---------------------------------------------------------------- market prices
def closes(sym, **kw):
    import yfinance as yf
    h = yf.Ticker(sym).history(auto_adjust=False, **kw)
    if h is None or h.empty:
        raise RuntimeError(f"no data for {sym}")
    return h["Close"].dropna()


def quote(sym, digits=3):
    s = closes(sym, period="10d")
    return {"asof": s.index[-1].strftime("%Y-%m-%d"), "v": round(float(s.iloc[-1]), digits)}


def ttf():
    s = closes("TTF=F", start="2022-01-01", interval="1d")
    if len(s) < 100:
        raise RuntimeError("TTF history too short")
    hist = [[i.strftime("%Y-%m-%d"), round(float(v), 3)] for i, v in s.items()]
    return {"asof": hist[-1][0], "front": hist[-1][1], "prev": hist[-2][1], "kind": "daily", "history": hist}


def curve():
    t = today()
    got = []
    for i in range(0, 28):
        m = (t.month - 1 + i) % 12 + 1
        y = t.year + (t.month - 1 + i) // 12
        sym = f"TTF{MCODES[m - 1]}{y % 100:02d}.NYM"
        try:
            s = closes(sym, period="10d")
            got.append([f"{y}-{m:02d}", round(float(s.iloc[-1]), 3), "l", s.index[-1].strftime("%Y-%m-%d")])
        except Exception as e:
            log("  curve", sym, "skipped:", e)
        time.sleep(0.3)
    if not got:
        raise RuntimeError("no curve months")
    newest = max(g[3] for g in got)
    # drop expired contracts whose last close is stale compared with the rest of the curve
    got = [g for g in got if (dt.date.fromisoformat(newest) - dt.date.fromisoformat(g[3])).days <= 4]
    if len(got) < 12:
        raise RuntimeError(f"only {len(got)} live curve months")
    return {"asof": newest, "months": [g[:3] for g in got]}


def diesel():
    url = ("https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/"
           "prix-des-carburants-en-france-flux-instantane-v2/records")
    tries = [("gazole_prix > 1 and gazole_prix < 4 and gazole_maj >= now(days=-3)", 1),
             ("gazole_prix > 1 and gazole_prix < 4", 1),
             ("gazole_prix > 1000 and gazole_prix < 4000", 1000)]
    for where, scale in tries:
        try:
            r = requests.get(url, params={"select": "avg(gazole_prix) as v, count(gazole_prix) as n",
                                          "where": where, "limit": 1}, headers=UA, timeout=60)
            r.raise_for_status()
            res = (r.json().get("results") or [{}])[0]
            if res.get("v") and (res.get("n") or 0) > 1000:
                return {"asof": today().isoformat(), "v": round(float(res["v"]) / scale, 3), "n": int(res["n"])}
        except Exception as e:
            log("  diesel query failed:", e)
    raise RuntimeError("diesel query failed")


# ---------------------------------------------------------------- main
SOURCES = {
    "storage": "GIE AGSI+",
    "terminals": "GIE ALSI",
    "ttf": "NYMEX Dutch TTF front month (TTF=F) via Yahoo Finance",
    "curve": "NYMEX Dutch TTF monthly futures via Yahoo Finance",
    "hh": "NYMEX Henry Hub front month (NG=F) via Yahoo Finance",
    "jkm": "NYMEX JKM LNG front month (JKM=F) via Yahoo Finance",
    "fx": "EUR/USD (EURUSD=X) via Yahoo Finance",
    "diesel": "French station prices, data.economie.gouv.fr (national average)",
}


def main():
    prev = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    data, status = dict(prev), {}
    data.setdefault("src", {})
    jobs = [("ttf", ttf), ("curve", curve), ("hh", lambda: quote("NG=F")), ("jkm", lambda: quote("JKM=F")),
            ("fx", lambda: quote("EURUSD=X", 4)), ("diesel", diesel)]
    if KEY:
        jobs = [("storage", storage), ("terminals", terminals)] + jobs
    else:
        status["storage"] = status["terminals"] = "skipped: add the AGSI_API_KEY secret"
    for name, fn in jobs:
        log(f"- {name}")
        try:
            new = fn()
            if name == "storage":  # keep the last country table if this run could not refresh it
                for k in ("countries", "de"):
                    if k not in new and k in (prev.get("storage") or {}):
                        new[k] = prev["storage"][k]
            data[name] = new
            data["src"][name] = SOURCES[name]
            status[name] = "ok " + dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        except Exception as e:
            status[name] = f"kept previous ({type(e).__name__}: {e})"[:180]
            log("  FAILED:", e)
    if any(v.startswith("ok") for v in status.values()):
        data["mode"] = "live"
        data["generated_at"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    data["status"] = status
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(json.dumps(status, indent=1))


if __name__ == "__main__":
    main()
