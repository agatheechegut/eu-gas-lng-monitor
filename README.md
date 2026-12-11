# EU gas & LNG desk monitor

A one-page monitor for the European gas market and small-scale LNG. A GitHub Actions job refreshes it twice a day.

**Live page:** https://agatheechegut.github.io/eu-gas-lng-monitor/

| Tab | What it answers |
|---|---|
| Overview | TTF front month since 2022, key spreads, a desk note the page writes from the latest data, and a US-cargo netback calculator (Europe vs Asia) |
| Storage | EU storage against last year and the 5-year range, fill by country, and a projection to the end of winter or the end of the refill |
| Curve & storage value | TTF forward curve, summer/winter strips, and a storage slot priced on intrinsic spread plus option value (Kirk) |
| LNG vs diesel | Cost per 100 km for a 44 t LNG tractor vs diesel in France, the breakeven TTF, and fleet savings on the forward curve |
| Book & hedge | A hypothetical book of fixed-price fleet contracts hedged with TTF futures: lots, delta, VaR and price shocks |
| Operations | LNG terminal send-out and tank inventory, a truck nomination planner with terminal slots, and load reconciliation (BL → CMR → invoice) with an ISCC bioLNG mass balance |

## Data

| Series | Source | Refresh |
|---|---|---|
| EU and country storage | GIE AGSI+ API | twice daily |
| LNG terminals | GIE ALSI API | twice daily |
| TTF front month and monthly futures, Henry Hub, JKM, EUR/USD | NYMEX contracts via Yahoo Finance (`yfinance`) | twice daily |
| French diesel price | Station prices, data.economie.gouv.fr | twice daily |

`scripts/update_data.py` writes `data/market.json`. Each source is fetched separately: if one fails, the last good value is kept and the page shows its date. The page also carries a snapshot of 11 Dec 2026 as a fallback.

Storage and LNG terminal data: **GIE AGSI+ / ALSI**.

## Setup (one time)

1. **GIE API key (free).** Register at https://agsi.gie.eu/account. The same key works for AGSI+ and ALSI.
2. **Store it as a secret.** Repository *Settings → Secrets and variables → Actions → New repository secret*. Name it `AGSI_API_KEY`.
3. **Turn on GitHub Pages.** *Settings → Pages → Build and deployment → Deploy from a branch*, then choose `main` and `/ (root)`.
4. **Run the first update.** *Actions → Update market data → Run workflow*. After that, the job runs every day at about 06:17 and 19:47 Paris time.

## Run locally

```bash
pip install -r requirements.txt
AGSI_API_KEY=your_key python scripts/update_data.py
python -m http.server 8000   # then open http://localhost:8000
```

## Method notes

- LNG pump price = TTF × 14.72 kWh/kg + excise (€5.23/MWh) + a supply-chain adder (€0.45/kg, calibrated on CNR's 2025 LNG fuel prices). Truck consumptions come from CNR (27.0 kg LNG vs 29.8 L diesel per 100 km).
- The storage projection assumes a constant net flow; real deliverability falls as sites empty.
- The book, the planner stations and the reconciliation loads are sample data, and the page labels them as such.

For education and interview discussion. Not investment advice.
