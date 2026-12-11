{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const nf=(v,d=1)=>Math.abs(v).toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d});
const sg=v=>v<0?'−⁠':'';
const eur=(v,d=2)=>sg(v)+'€'+nf(v,d);
const peur=(v,d=2)=>(v>0?'+':v<0?'−⁠':'')+'€'+nf(v,d);
const pnum=(v,d=1)=>(v>0?'+':v<0?'−⁠':'')+nf(v,d);
const keur=v=>sg(v)+'€'+nf(v/1000,0)+'k';
const pk=v=>(v>0?'+':'')+keur(v);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const val=id=>{const v=parseFloat(document.getElementById(id).value);return isFinite(v)?v:0};
const setDef=(id,v)=>{const el=document.getElementById(id);el.defaultValue=v;el.value=v};
const pd=iso=>{const[y,m,d]=iso.split('-').map(Number);return{y,m,d:d||1}};
const fmtD=iso=>{if(!iso)return '–';const{y,m,d}=pd(iso);return iso.length>7?`${d} ${MON[m-1]} ${y}`:`${MON[m-1]} ${y}`};
const fmtM=ym=>{const{y,m}=pd(ym);return`${MON[m-1]}-${String(y%100).padStart(2,'0')}`};
const MDOY=[0,31,59,90,120,151,181,212,243,273,304,334];
const doyOf=iso=>{const{m,d}=pd(iso);return MDOY[m-1]+d-1};
const mdOf=k=>{let m=11;while(MDOY[m]>k)m--;return[m,k-MDOY[m]+1]};
const utc=iso=>{const{y,m,d}=pd(iso);return Date.UTC(y,m-1,d)};
const ageDays=(a,b)=>Math.round((utc(b)-utc(a))/864e5);
const dim=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();

function ticks(a,b,n){const raw=(b-a)/n,p=Math.pow(10,Math.floor(Math.log10(raw))),e=raw/p,st=p*(e>=7.5?10:e>=3.5?5:e>=1.5?2:1),o=[];for(let v=Math.ceil(a/st)*st;v<=b+1e-9;v+=st)o.push(+v.toFixed(8));return o}
function yAxis(W,H,m,y0,y1,yt,yf){const y=v=>H-m.b-(v-y0)/(y1-y0)*(H-m.t-m.b);let s='';for(const t of yt){s+=`<line class="gl" x1="${m.l}" x2="${W-m.r}" y1="${y(t)}" y2="${y(t)}"/><text class="tk" x="${m.l-6}" y="${y(t)+4}" text-anchor="end">${yf(t)}</text>`}return{y,s}}
const CH=[];
function mkChart(id,render,mode0){
  const fig=document.getElementById(id),svg=fig.querySelector('svg'),tip=fig.querySelector('.tip');let hits=[],W=0,H=0,mode=mode0;
  const hide=()=>{tip.hidden=true;const h=svg.querySelector('.hov');if(h)h.innerHTML=''};
  const draw=()=>{W=svg.clientWidth;H=svg.clientHeight;if(!W||!H)return;try{const r=render(W,H);svg.innerHTML=r.svg+'<g class="hov"></g>';hits=r.hits||[];mode=r.mode||mode0}catch(err){console.error(id,err)}};
  const ro=new ResizeObserver(draw);ro.observe(svg);CH.push(draw);
  const move=e=>{if(!hits.length)return;const b=svg.getBoundingClientRect(),px=e.clientX-b.left,py=e.clientY-b.top;let best=null,bd=Infinity;
    for(const h of hits){const d=mode==='x'?Math.abs(h.x-px):Math.hypot(h.x-px,h.y-py);if(d<bd){bd=d;best=h}}
    if(!best||bd>(mode==='x'?50:42)){hide();return}
    svg.querySelector('.hov').innerHTML=(mode==='x'?`<line class="cross" x1="${best.x}" x2="${best.x}" y1="10" y2="${H-26}"/>`:'')+`<circle class="hdot" cx="${best.x}" cy="${best.y}" r="5.5"/>`;
    tip.innerHTML=best.html;tip.hidden=false;const tw=tip.offsetWidth,th=tip.offsetHeight;let lx=best.x+14;if(lx+tw>W)lx=best.x-14-tw;if(lx<0)lx=Math.max(0,Math.min(W-tw,best.x-tw/2));let ty=best.y-th-12;if(ty<0)ty=best.y+16;tip.style.left=lx+'px';tip.style.top=ty+'px'};
  svg.addEventListener('pointermove',move);svg.addEventListener('pointerdown',move);svg.addEventListener('pointerleave',hide);
  return{draw};
}
const kpi=(lab,v,sub)=>`<div class="kpi"><span class="lab">${lab}</span><b class="num">${v}</b><span>${sub}</span></div>`;
const path=pts=>pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join('');

let D=JSON.parse($('#snap').textContent), C=null;
const at=(arr,k,tol=6)=>{if(!arr||!arr.length)return null;let b=null,bd=1e9;for(const p of arr){const d=Math.abs(p[0]-k);if(d<bd){bd=d;b=p}}return bd<=tol?b[1]:null};

/* ---------- derived market view ---------- */
function derive(){
  const L=D.curve.months.map(([ym,v,k])=>({ym,...pd(ym),v,k}));const f=L[0];
  const avg=a=>a.reduce((s,x)=>s+x.v,0)/a.length;
  const q=L.slice(0,3);const iA=L.findIndex(x=>x.m===4);const Sy=iA>=0?L[iA].y:f.y+1;
  const sm=L.filter(x=>x.y===Sy&&x.m>=4&&x.m<=9),wm=L.filter(x=>(x.y===Sy&&x.m>=10)||(x.y===Sy+1&&x.m<=3));
  const cy=f.y+1,cm=L.filter(x=>x.y===cy);
  const yy=y=>String(y%100).padStart(2,'0');
  C={L,front3:avg(q),q3lab:`${fmtM(q[0].ym)} to ${fmtM(q[q.length-1].ym)}`,Sy,S:sm.length?avg(sm):null,Slab:`Summer-${yy(Sy)}`,W:wm.length?avg(wm):null,Wlab:`Winter-${yy(Sy)}/${yy(Sy+1)}`,apr:iA>=0?L[iA].v:null,aprLab:iA>=0?fmtM(L[iA].ym):'',
     sIdx:[L.indexOf(sm[0]),L.indexOf(sm[sm.length-1])],wIdx:[L.indexOf(wm[0]),L.indexOf(wm[wm.length-1])],
     cal:cm.length===12?avg(cm):(D.curve.cal_next??null),calLab:`Cal-${yy(cy)}`};
  C.spread=C.S!=null&&C.W!=null?C.S-C.W:null;
  const s=D.storage;s.lyNow=at(s.ly,doyOf(s.asof),7);s.wgv=s.wgv||1131;s.twh=s.twh||s.full/100*s.wgv;
  if(s.vs5y==null){const a=at(s.avg,doyOf(s.asof),3);s.vs5y=a!=null?s.full-a:null}
  D.fxv=D.fx?.v||1.1;D.ttfUsd=D.ttf.front*D.fxv/3.412;
}

/* ---------- header & overview ---------- */
function header(){
  const s=D.storage,g=s.vs5y;let h;
  if(g!=null&&g<=-8)h=`Europe's gas cushion is thin: storage is ${nf(s.full,0)}% full, ${nf(-g,0)} pts below the five-year average`;
  else if(g!=null&&g>=5)h=`Europe's storage is comfortable at ${nf(s.full,0)}%, ${nf(g,0)} pts above the five-year average`;
  else h=`EU gas storage stands at ${nf(s.full,0)}%, close to the five-year average`;
  if(C.spread!=null)h+=C.spread>0?`, and the curve prices the squeeze into summer ${C.Sy}`:`, and the curve pays to store gas for winter ${C.Sy}/${String((C.Sy+1)%100).padStart(2,'0')}`;
  $('#headline').textContent=h;
  const live=D.mode==='live';$('#live').textContent=live?'Live':'Snapshot';$('#live').classList.toggle('on',live);
  const gd=new Date(D.generated_at);$('#upd').textContent=live?`Updated ${gd.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})} ${gd.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}`:`Data as of ${fmtD(D.ttf.asof)}`;
}
function overview(){
  const t=D.ttf,s=D.storage,dd=t.prev!=null?t.front-t.prev:null;
  const j=D.jkm,sp=j?D.ttfUsd-j.v:null;
  $('#k-ov').innerHTML=[
    kpi(`TTF front month · ${fmtD(t.asof)}`,'€'+nf(t.front,2),`per MWh${dd!=null?`; ${peur(dd)} on the previous close`:''}`),
    kpi(`EU storage · ${fmtD(s.asof)}`,(s.approx?'≈':'')+nf(s.full,s.approx?0:1)+'%',s.vs5y!=null?`${pnum(s.vs5y,0)} pts vs the 5-year average`:'of working gas volume'),
    C.spread!=null?kpi(`${C.Slab} over ${C.Wlab}`,peur(C.spread),C.spread>0?'inverted: storing gas locks in a loss':'positive carry for storage'):'',
    C.S!=null?kpi(`Next 3 months over ${C.Slab}`,peur(C.front3-C.S),C.front3>C.S?'backwardation: scarcity priced now':'contango: market expects tighter later'):'',
    j?kpi(`TTF over JKM · ${fmtD(j.asof)}`,(sp>=0?'+':'−⁠')+'$'+nf(sp,2),`per MMBtu: ${sp>=0?'Europe outbids Asia':'Asia outbids Europe'}`):'',
    D.hh?kpi(`Henry Hub · ${fmtD(D.hh.asof)}`,'$'+nf(D.hh.v,2),'per MMBtu: US feedgas cost'):''].join('');
  $('#ttf-title').textContent=t.kind==='daily'?'TTF front-month price since 2022':'TTF month-ahead index, 2022–2026';
  $('#ttf-sub').textContent=t.kind==='daily'?'€/MWh, daily close of the NYMEX TTF front month.':'€/MWh by delivery month (EEX monthly index), with the latest settlement in the strip above.';
  $('#ttf-src').textContent=`Source: ${D.src?.ttf||'see Sources'}. Hover or tap the line for values.`;
  arbDefaults();
}
function desk(){
  const s=D.storage,t=D.ttf,out=[];
  out.push(`<b>Storage.</b> EU stocks ${s.approx?'≈':''}${nf(s.full,1)}% on ${fmtD(s.asof)} (≈${nf(s.twh,0)} TWh)${s.vs5y!=null?`, ${pnum(s.vs5y,0)} pts against the 5-year average`:''}${s.lyNow!=null?` and ${pnum(s.full-s.lyNow,0)} pts against a year ago`:''}.${s.wd7!=null?` Net ${s.wd7>0?'withdrawals':'injections'} ${nf(Math.abs(s.wd7),1)} TWh/day (${esc(s.wd7_label||'last 7 days')}).`:''}`);
  if(C.S!=null)out.push(`<b>Curve.</b> Next three months average €${nf(C.front3,2)} against ${C.Slab} at €${nf(C.S,2)}: ${C.front3>C.S?`backwardation of €${nf(C.front3-C.S,2)}, the market pays for molecules now`:`contango of €${nf(C.S-C.front3,2)}`}.`);
  if(C.spread!=null)out.push(`<b>Storage economics.</b> ${C.Slab} trades ${C.spread>0?`€${nf(C.spread,2)} above`:`€${nf(-C.spread,2)} below`} ${C.Wlab}: ${C.spread>0?'the classic buy-summer, sell-winter trade loses money before costs, so refill depends on mandates or state backstops.':C.spread<-2.5?'the seasonal spread covers typical storage costs of €2–3/MWh.':'the spread is too thin to cover typical storage costs of €2–3/MWh.'}`);
  if(D.jkm){const sp=D.ttfUsd-D.jkm.v,st=ageDays(D.jkm.asof,t.asof)>10;out.push(`<b>LNG.</b> TTF at $${nf(D.ttfUsd,2)}/MMBtu against JKM at $${nf(D.jkm.v,2)}${st?` (JKM as of ${fmtD(D.jkm.asof)})`:''}: ${sp>=0?'Europe outbids Asia, which pulls flexible US cargoes in.':'Asia outbids Europe, so fewer flexible cargoes head to Europe.'}${D.hh?` Henry Hub $${nf(D.hh.v,2)}.`:''}`)}
  const p=tkp(),be=breakeven(p);out.push(`<b>LNG vs diesel.</b> With diesel at €${nf(D.diesel.v,2)}/L, fossil LNG beats diesel below TTF ≈€${nf(be,1)}/MWh; the front month is €${nf(t.front,2)}, so ${t.front<be?`a fleet saves about €${nf(TK.cD*dNet(p)-TK.cL*lngKg(t.front,p),2)} per 100 km`:`diesel is cheaper by about €${nf(TK.cL*lngKg(t.front,p)-TK.cD*dNet(p),2)} per 100 km`} at spot prices.`);
  const te=D.terminals;if(te&&te.eu&&te.eu.length>=30){const a7=te.eu.slice(-7).reduce((s,x)=>s+x[1],0)/7,a30=te.eu.slice(-30).reduce((s,x)=>s+x[1],0)/30;out.push(`<b>Terminals.</b> EU LNG send-out averaged ${nf(a7,0)} GWh/day over the last week, ${pnum((a7/a30-1)*100,0)}% against its 30-day average.`)}
  $('#desk').innerHTML=out.map(x=>`<li>${x}</li>`).join('');
}
mkChart('f-ttf',(W,H)=>{const t=D.ttf,h=t.history,daily=t.kind==='daily',n=h.length,m={t:18,r:14,b:28,l:40};
  const tx=daily?h.map(p=>utc(p[0])):h.map((p,i)=>i);const x0=tx[0],x1=tx[n-1],x=v=>m.l+(v-x0)/(x1-x0)*(W-m.l-m.r);
  const mx=Math.max(...h.map(p=>p[1]));const ymax=Math.ceil(mx*1.08/50)*50;const{y,s}=yAxis(W,H,m,0,ymax,ticks(0,ymax,5),v=>v);let g=s;
  const y0=pd(h[0][0]).y,yN=pd(h[n-1][0]).y;for(let yr=y0;yr<=yN;yr++){const xv=daily?Date.UTC(yr,0,1):(yr-y0)*12;if(xv<x0||xv>x1)continue;g+=`<line class="bl" x1="${x(xv)}" x2="${x(xv)}" y1="${H-m.b}" y2="${H-m.b+4}"/><text class="tk" x="${x(xv)+3}" y="${H-9}">${yr}</text>`}
  g+=`<line class="bl" x1="${m.l}" x2="${W-m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  const war=daily?Date.UTC(2026,1,28):(2026-y0)*12+2;if(war>x0&&war<x1)g+=`<line x1="${x(war)}" x2="${x(war)}" y1="${m.t}" y2="${H-m.b}" style="stroke:var(--red);stroke-dasharray:4 3"/><text class="lab2" x="${x(war)-6}" y="${m.t+10}" text-anchor="end">${W<520?'Iran war':'Iran war, Hormuz shut'}</text>`;
  g+=`<path class="ln" style="stroke:var(--s1);stroke-width:${daily?1.6:2}" d="${path(h.map((p,i)=>[x(tx[i]),y(p[1])]))}"/>`;
  const im=h.findIndex(p=>p[1]===mx);g+=`<text class="lab" x="${x(tx[im])+8}" y="${y(mx)+4}">€${nf(mx,1)}, ${fmtD(h[im][0])}</text>`;
  g+=`<circle cx="${x(x1)}" cy="${y(h[n-1][1])}" r="4.5" style="fill:var(--s1);stroke:var(--bg);stroke-width:2"/><text class="lab" x="${x(x1)-8}" y="${y(h[n-1][1])-10}" text-anchor="end">€${nf(h[n-1][1],1)}</text>`;
  const step=Math.max(1,Math.floor(n/300));const hits=[];for(let i=0;i<n;i+=step)hits.push({x:x(tx[i]),y:y(h[i][1]),html:`<b>${fmtD(h[i][0])}${daily?'':' delivery'}</b><br>€${nf(h[i][1],2)}/MWh`});hits.push({x:x(x1),y:y(h[n-1][1]),html:`<b>${fmtD(h[n-1][0])}</b><br>€${nf(h[n-1][1],2)}/MWh`});
  return{svg:g,hits}},'x');

function arbDefaults(){setDef('a-ttf',+D.ttfUsd.toFixed(2));setDef('a-jkm',D.jkm?D.jkm.v:+(D.ttfUsd-1).toFixed(2));setDef('a-hh',D.hh?D.hh.v:3.5);
  $('#arb-sub').textContent=`Netback comparison for a US Gulf cargo in $/MMBtu. TTF ${fmtD(D.ttf.asof)} at EUR/USD ${nf(D.fxv,3)}${D.jkm?`, JKM ${fmtD(D.jkm.asof)}`:''}${D.hh?`, Henry Hub ${fmtD(D.hh.asof)}`:''}; costs are editable assumptions.`}
function arb(){const t=val('a-ttf'),j=val('a-jkm'),hh=val('a-hh'),lq=val('a-liq'),se=val('a-se'),sa=val('a-sa'),rg=val('a-rg'),cg=val('a-cg');
  const cost=1.15*hh+lq,nE=t-se-rg,nA=j-sa,eu=nE>=nA,best=Math.max(nE,nA),mg=best-cost;
  $('#a-dest').textContent=eu?'North-west Europe':'North-east Asia';
  $('#a-txt').textContent=`Netback $${nf(nE,2)} in Europe vs $${nf(nA,2)} in Asia: ${eu?'Europe':'Asia'} pays $${nf(Math.abs(nE-nA),2)}/MMBtu more. Margin over the US cost of $${nf(cost,2)} is ${mg<0?'−':''}$${nf(mg,2)}/MMBtu, about ${mg<0?'−':''}$${nf(mg*cg,0)}M per cargo.`;
  const mx=Math.max(nE,nA,cost,1);const row=(l,v,c)=>`<div class="brow"><span>${l}</span><div class="stk"><span style="width:${Math.max(0,v)/mx*100}%;background:${c};border-radius:3px"></span></div><span class="num r">$${nf(v,2)}</span></div>`;
  $('#a-bars').innerHTML=row('Europe',nE,'var(--s1)')+row('Asia',nA,'var(--s2)')+row('US cost',cost,'var(--neu)')}

/* ---------- storage ---------- */
function storageView(){const s=D.storage,de=s.de;
  $('#k-st').innerHTML=[kpi(`EU fill · ${fmtD(s.asof)}`,(s.approx?'≈':'')+nf(s.full,s.approx?0:1)+'%',`≈${nf(s.twh,0)} TWh of ${nf(s.wgv,0)} TWh`),
    de?kpi(`Germany · ${fmtD(de.asof)}`,(s.approx?'≈':'')+nf(de.v,s.approx?0:1)+'%','largest capacity in the EU'):'',
    s.wd7!=null?kpi(`Net ${s.wd7>=0?'withdrawal':'injection'} · ${esc(s.wd7_label||'7 days')}`,nf(Math.abs(s.wd7),1)+' TWh/d',`≈${nf(Math.abs(s.wd7)/s.wgv*100,2)} pt of capacity a day`):'',
    s.lyNow!=null?kpi('Same date last year',nf(s.lyNow,0)+'%',`${pnum(s.full-s.lyNow,0)} pts this year`):''].join('');
  const band=s.min&&s.min.length>30,yrs=s.years5?`${s.years5[0]}–${s.years5[1]}`:'5-year';
  $('#sto-leg').innerHTML=`<span><i style="background:var(--s1)"></i>${s.year}</span><span><i style="background:var(--s2)"></i>${s.year-1}</span><span><i class="dash"></i>${yrs} average</span>${band?`<span><i class="blk" style="background:var(--neu);opacity:.3"></i>${yrs} range</span>`:''}`;
  $('#sto-sub').textContent=band?'% of working gas volume by gas day.':'% of working gas volume on dates reported by GIE AGSI+. Points are the published prints; lines join them.';
  $('#sto-src').textContent=band?'Source: GIE AGSI+. Hover or tap for daily values.':'Hover or tap a point for its date and source. The 5-year average points are derived from each source\'s stated gap.';
  const cc=s.countries||{asof:s.asof,eu:s.full,rows:[]};$('#cty-title').textContent=`By country, ${fmtD(cc.asof)}`;$('#cty-sub').textContent=`% full. The black tick marks the EU average, ${nf(cc.eu,1)}%.`;
  $('#ctry').innerHTML=cc.rows.map(([c,v])=>`<div class="crow"><span>${esc(c)}</span><div class="ctrack"><div class="cbar" style="width:${Math.min(100,v)}%"></div><div class="cref" style="left:${cc.eu}%"></div></div><span class="num" style="text-align:right">${nf(v,1)}%</span></div>`).join('');
  projSetup();
}
mkChart('f-sto',(W,H)=>{const s=D.storage,m={t:16,r:46,b:28,l:40},x=k=>m.l+k/364*(W-m.l-m.r);const{y,s:ax}=yAxis(W,H,m,0,100,[0,25,50,75,100],v=>v+'%');let g=ax;
  for(let k=0;k<12;k++){if(W<520&&k%2)continue;g+=`<line class="bl" x1="${x(MDOY[k])}" x2="${x(MDOY[k])}" y1="${H-m.b}" y2="${H-m.b+4}"/><text class="tk" x="${x(MDOY[k])+3}" y="${H-9}">${MON[k]}</text>`}
  g+=`<line class="bl" x1="${m.l}" x2="${W-m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  if(s.year<=2027)g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(90)}" y2="${y(90)}" style="stroke:var(--ink2);stroke-dasharray:2 4"/><text class="lab2" x="${m.l+4}" y="${y(90)-6}">90% EU filling target (80% with flexibility)</text>`;
  const band=s.min&&s.min.length>30,dense=s.cur.length>60||s.ly.length>60;
  if(band)g+=`<polygon points="${s.max.map(p=>x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(' ')} ${s.min.slice().reverse().map(p=>x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(' ')}" style="fill:var(--neu);opacity:.22"/>`;
  const hits=[];const ser=(arr,col,name,w,dash)=>{if(!arr.length)return'';const pts=arr.map(p=>[x(p[0]),y(p[1]),p]);let o=`<path class="ln" style="stroke:${col};stroke-width:${w}${dash?';stroke-dasharray:5 4':''}" d="${path(pts)}"/>`;
    if(!dense)for(const p of pts){o+=`<circle cx="${p[0]}" cy="${p[1]}" r="${dash?3.5:4}" style="fill:${col};stroke:var(--bg);stroke-width:2"/>`;const[mm,dd]=mdOf(p[2][0]),yr=name===String(s.year-1)?s.year-1:s.year;hits.push({x:p[0],y:p[1],html:`<b>${dd} ${MON[mm]}${dash?'':' '+yr}</b><br>${name}: ${nf(p[2][1],p[2][1]%1?2:0)}%${p[2][2]?`<br><span class="ts">${esc(p[2][2])}</span>`:''}`})}return o};
  g+=ser(s.avg,'var(--neu)','5-year average',1.5,1)+ser(s.ly,'var(--s2)',String(s.year-1),2,0)+ser(s.cur,'var(--s1)',String(s.year),2.5,0);
  const l=s.cur[s.cur.length-1];if(l){g+=`<circle cx="${x(l[0])}" cy="${y(l[1])}" r="4.5" style="fill:var(--s1);stroke:var(--bg);stroke-width:2"/><text class="lab" x="${x(l[0])+8}" y="${y(l[1])+4}">${s.approx?'≈':''}${nf(l[1],s.approx?0:1)}%</text>`}
  if(dense){for(let k=0;k<365;k+=2){const c=at(s.cur,k,1),p=at(s.ly,k,1),a=at(s.avg,k,1),lo=at(s.min,k,1),hi=at(s.max,k,1);if(c==null&&p==null)continue;const[mm,dd]=mdOf(k);hits.push({x:x(k),y:y(c??p),html:`<b>${dd} ${MON[mm]}</b>${c!=null?`<br>${s.year}: ${nf(c,1)}%`:''}${p!=null?`<br>${s.year-1}: ${nf(p,1)}%`:''}${a!=null?`<br>5-yr avg: ${nf(a,1)}%`:''}${lo!=null?`<br><span class="ts">5-yr range ${nf(lo,0)}–${nf(hi,0)}%</span>`:''}`})}return{svg:g,hits,mode:'x'}}
  return{svg:g,hits,mode:'xy'}},'xy');

let P={},tgt=90;
function projSetup(){const s=D.storage,a=pd(s.asof),wd=a.m>=10||a.m<=3;
  const end=wd?`${a.m>=10?a.y+1:a.y}-04-01`:`${a.y}-11-01`;const days=Math.max(1,ageDays(s.asof,end));
  const recent=s.wd7!=null&&((wd&&s.wd7>0)||(!wd&&s.wd7<0))?Math.abs(s.wd7):null;
  P={wd,end,days,twh0:s.twh,wgv:s.wgv,band:wd?[3,5]:[2,4],pre:wd?[[3,'Mild'],[4,'Central'],[5,'Cold']]:[[2,'Slow'],[3,'Central'],[4,'Fast']],recent};
  const refY=wd?(a.m>=10?a.y:a.y-1):a.y-1,ser=refY===s.year?s.cur:refY===s.year-1?s.ly:null;
  P.refApr=ser?at(ser,90,8):null;P.refNov=ser?at(ser,304,8):null;P.refY=refY;
  $('#p-title').textContent=wd?'Where does winter end?':'Where does the refill end?';
  $('#p-intro').textContent=wd?`A linear projection from ${fmtD(s.asof)} to ${fmtD(end)}. Choose an average net withdrawal rate${recent!=null?`; the last week ran at ${nf(recent,1)} TWh/day`:''}.`:`A linear projection from ${fmtD(s.asof)} to ${fmtD(end)}. Choose an average net injection rate${recent!=null?`; the last week ran at ${nf(recent,1)} TWh/day`:''}.`;
  $('#p-rlab').textContent=wd?'Net withdrawal, TWh/day':'Net injection, TWh/day';$('#p-endlab').textContent=wd?`On ${fmtD(end)}`:`On ${fmtD(end)}`;
  $('#p-bandlab').textContent=wd?'Mild to cold range (3–5 TWh/d)':'Slow to fast range (2–4 TWh/d)';
  const opts=[...P.pre];if(recent!=null)opts.unshift([+recent.toFixed(1),'Last week']);
  $('#p-pre').innerHTML=opts.map(([r,l])=>`<button class="chip" data-r="${r}">${l} · ${nf(r,1)}</button>`).join('');
  $$('#p-pre .chip').forEach(b=>b.addEventListener('click',()=>{$('#p-rate').value=b.dataset.r;proj()}));
  setDef('p-rate',wd?4:3);proj();
}
const lvl=(r,t)=>Math.min(P.wgv,Math.max(0,P.twh0+(P.wd?-1:1)*r*t))/P.wgv*100;
const projChart=mkChart('f-proj',(W,H)=>{if(!P.days)return{svg:''};const m={t:16,r:52,b:28,l:40},x=d=>m.l+d/P.days*(W-m.l-m.r);const{y,s}=yAxis(W,H,m,0,100,[0,25,50,75,100],v=>v+'%');let g=s;const r=val('p-rate');
  const st=utc(D.storage.asof),tk=[[0,fmtD(D.storage.asof).replace(/ \d{4}$/,'')]];for(let d=1;d<=P.days;d++){const dt=new Date(st+d*864e5);if(dt.getUTCDate()===1)tk.push([d,`1 ${MON[dt.getUTCMonth()]}`])}
  tk.forEach(([d,t],i)=>{if(W<420&&i%2&&i!==tk.length-1)return;g+=`<line class="bl" x1="${x(d)}" x2="${x(d)}" y1="${H-m.b}" y2="${H-m.b+4}"/><text class="tk" x="${x(d)}" y="${H-9}" text-anchor="${i===0?'start':i===tk.length-1?'end':'middle'}">${t}</text>`});
  g+=`<line class="bl" x1="${m.l}" x2="${W-m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  const up=[],dn=[];for(let d=0;d<=P.days;d+=Math.max(1,Math.floor(P.days/80))){up.push(x(d).toFixed(1)+','+y(lvl(P.band[0],d)).toFixed(1));dn.unshift(x(d).toFixed(1)+','+y(lvl(P.band[1],d)).toFixed(1))}
  up.push(x(P.days).toFixed(1)+','+y(lvl(P.band[0],P.days)).toFixed(1));dn.unshift(x(P.days).toFixed(1)+','+y(lvl(P.band[1],P.days)).toFixed(1));
  g+=`<polygon points="${up.join(' ')} ${dn.join(' ')}" style="fill:var(--s1);opacity:.16"/>`;
  const ref=P.wd?P.refApr:null;if(ref!=null)g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(ref)}" y2="${y(ref)}" style="stroke:var(--ink2);stroke-dasharray:2 4"/><text class="lab2" x="${m.l+4}" y="${y(ref)-6}">1 Apr ${P.refY}: ${nf(ref,0)}%</text>`;
  if(!P.wd)g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(tgt)}" y2="${y(tgt)}" style="stroke:var(--ink2);stroke-dasharray:2 4"/><text class="lab2" x="${m.l+4}" y="${y(tgt)-6}">${tgt}% target</text>`;
  const pts=[];for(let d=0;d<=P.days;d++)pts.push([x(d),y(lvl(r,d)),d]);g+=`<path class="ln" style="stroke:var(--s1);stroke-width:2.5" d="${path(pts)}"/>`;
  const e=lvl(r,P.days);g+=`<circle cx="${x(P.days)}" cy="${y(e)}" r="4.5" style="fill:var(--s1);stroke:var(--bg);stroke-width:2"/><text class="lab" x="${x(P.days)+8}" y="${y(e)+4}">${nf(e,1)}%</text>`;
  const hits=pts.filter(p=>p[2]%7===0||p[2]===P.days).map(p=>{const dt=new Date(st+p[2]*864e5);return{x:p[0],y:p[1],html:`<b>${dt.getUTCDate()} ${MON[dt.getUTCMonth()]} ${dt.getUTCFullYear()}</b><br>${nf(lvl(r,p[2]),1)}% · ${nf(lvl(r,p[2])*P.wgv/100,0)} TWh<br><span class="ts">Range ${nf(lvl(P.band[1],p[2]),1)}–${nf(lvl(P.band[0],p[2]),1)}%</span>`}});
  return{svg:g,hits}},'x');
function proj(){const r=val('p-rate');$('#p-rate-o').textContent=nf(r,1);$$('#p-pre .chip').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(+b.dataset.r-r)<0.05)));
  const pct=lvl(r,P.days),twh=pct*P.wgv/100;$('#p-end').textContent=`${nf(pct,1)}% · ${nf(twh,0)} TWh`;
  if(P.wd){$('#p-txt').textContent=P.refApr!=null?(pct<P.refApr?`That ends ${nf(P.refApr-pct,1)} pts below the ${nf(P.refApr,0)}% of 1 Apr ${P.refY}.`:`That ends ${nf(pct-P.refApr,1)} pts above the ${nf(P.refApr,0)}% of 1 Apr ${P.refY}.`):'';
    const need=Math.max(0,tgt/100*P.wgv-twh),inj=P.refApr!=null&&P.refNov!=null?P.refNov-P.refApr:null;
    $('#p-refill').textContent=`Reaching ${tgt}% by 1 Nov needs ≈${nf(need,0)} TWh (≈${nf(need/(P.wgv/104),0)} bcm) of net injection.${inj!=null?` In ${P.refY} Europe added about ${nf(inj,0)} pts (≈${nf(inj/100*P.wgv,0)} TWh), from ${nf(P.refApr,0)}% to ${nf(P.refNov,0)}%.`:''}`}
  else{$('#p-txt').textContent=pct>=tgt?`That meets the ${tgt}% target.`:`That misses the ${tgt}% target by ${nf(tgt-pct,1)} pts.`;const need=Math.max(0,(tgt/100*P.wgv-P.twh0)/P.days);$('#p-refill').textContent=`Hitting ${tgt}% needs an average net injection of ${nf(need,2)} TWh/day from here.`}
  projChart.draw()}

/* ---------- curve ---------- */
function curveView(){const cv=D.curve;
  $('#k-cv').innerHTML=[kpi(`Next 3 months`,'€'+nf(C.front3,2),C.q3lab),C.apr!=null?kpi(C.aprLab,'€'+nf(C.apr,2),'first injection month'):'',C.S!=null?kpi(C.Slab,'€'+nf(C.S,2),'Apr–Sep strip'):'',C.W!=null?kpi(C.Wlab,'€'+nf(C.W,2),'Oct–Mar strip'):'',C.cal!=null?kpi(C.calLab,'€'+nf(C.cal,2),'per MWh'):''].join('');
  $('#cv-title').textContent=`TTF forward curve, ${fmtD(cv.asof)}`;$('#cv-src').textContent=`Source: ${D.src?.curve||'see Sources'}.`;
  const der=C.L.some(x=>x.k==='d');$('#cv-leg').innerHTML=`<span><i class="blk" style="background:var(--s1)"></i>${D.mode==='live'?'Daily close':'Settled month'}</span>${der?'<span><i class="blk" style="background:var(--s1);opacity:.38"></i>Strip average, spread evenly</span>':''}`;
  if(C.spread!=null&&cv.asof>'2026-12-10'){const id='spr-live';$('#'+id)?.remove();$('#spr').insertAdjacentHTML('beforeend',`<tr id="${id}"><td>${fmtD(cv.asof)}</td><td>${C.Slab} vs ${C.Wlab}</td><td class="r">${pnum(C.spread,2)}</td></tr>`)}
  $('#sv-buy-l').textContent=`Buy: ${C.Slab} (€/MWh)`;$('#sv-sell-l').textContent=`Sell: ${C.Wlab} (€/MWh)`;
  setDef('sv-buy',+(C.S??C.front3).toFixed(2));setDef('sv-sell',+(C.W??C.front3).toFixed(2));
}
mkChart('f-curve',(W,H)=>{const L=C.L.slice(0,18),m={t:40,r:10,b:30,l:40},n=L.length,bw=(W-m.l-m.r)/n,x=i=>m.l+i*bw;const ymax=Math.ceil(Math.max(...L.map(c=>c.v))*1.15/20)*20;const{y,s}=yAxis(W,H,m,0,ymax,ticks(0,ymax,4),v=>v);let g=s;const hits=[];
  L.forEach((c,i)=>{const w=bw*0.68,x0=x(i)+(bw-w)/2,solid=c.k!=='d';g+=`<rect x="${x0}" y="${y(c.v)}" width="${w}" height="${y(0)-y(c.v)}" rx="2" style="fill:var(--s1);opacity:${solid?1:.38}"/>`;
    if(solid&&bw>34&&(i<4||c.m===4||c.m===10))g+=`<text class="lab" x="${x0+w/2}" y="${y(c.v)-6}" text-anchor="middle">${nf(c.v,1)}</text>`;
    if(W>=560||i%3===0)g+=`<text class="tk" x="${x0+w/2}" y="${H-14}" text-anchor="middle">${MON[c.m-1]}</text>`;
    if(c.m===1||i===0)g+=`<text class="tk" x="${x0+w/2}" y="${H-1}" text-anchor="middle">${c.y}</text>`;
    hits.push({x:x0+w/2,y:y(c.v),html:`<b>${fmtM(c.ym)}</b><br>€${nf(c.v,2)}/MWh<br><span class="ts">${c.k==='d'?'Spread from the strip average':c.k==='s'?'Settlement':'Close'}, ${fmtD(D.curve.asof)}</span>`})});
  g+=`<line class="bl" x1="${m.l}" x2="${W-m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  const br=(a,b,v,t)=>{if(a<0||b<0||a>=n)return'';b=Math.min(b,n-1);const yy=y(v);return`<path d="M${x(a)+4},${yy+6}V${yy}H${x(b+1)-4}V${yy+6}" style="fill:none;stroke:var(--ink2)"/><text class="lab2" x="${(x(a)+x(b+1))/2}" y="${yy-5}" text-anchor="middle">${t}</text>`};
  const top=(a,b)=>Math.max(...L.slice(a,Math.min(b,n-1)+1).map(c=>c.v))+ymax*0.07;
  if(C.S!=null)g+=br(C.sIdx[0],C.sIdx[1],top(...C.sIdx),W<560?`${C.Slab.replace('Summer','Sum')} €${nf(C.S,1)}`:`${C.Slab} strip €${nf(C.S,2)}`);
  if(C.W!=null)g+=br(C.wIdx[0],C.wIdx[1],top(...C.wIdx),W<560?`${C.Wlab.replace('Winter','Win')} €${nf(C.W,1)}`:`${C.Wlab} strip €${nf(C.W,2)}`);
  return{svg:g,hits}},'x');

function N(z){const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p}
function kirk(F1,F2,K,s1,s2,rho,T,r){const a=F2+K;if(a<=0||T<=0)return Math.max(F1-a,0);const b=F2/a,s=Math.sqrt(Math.max(s1*s1-2*rho*s1*s2*b+s2*s2*b*b,1e-8)),q=s*Math.sqrt(T),d1=(Math.log(F1/a)+0.5*s*s*T)/q;return Math.exp(-r*T)*(F1*N(d1)-a*N(d1-q))}
function sv(){const B=val('sv-buy'),S=val('sv-sell'),Cc=val('sv-cyc'),r=val('sv-r')/100,F=val('sv-fee'),V=val('sv-vol')*1000,v1=val('sv-v1')/100,v2=val('sv-v2')/100,rho=Math.max(-1,Math.min(1,val('sv-rho'))),T=val('sv-t');
  const fin=B*r*0.5,K=Cc+fin+F,net=S-B-K,opt=kirk(S,B,K,v1,v2,rho,T,r),ext=Math.max(0,opt-Math.max(net,0));
  $('#sv-net').textContent=peur(net)+'/MWh';$('#sv-net').className='big num '+(net<0?'neg':'pos');
  const rows=[['Sell winter',S],['Buy summer',-B],['Inj. + wdl.',-Cc],['Financing',-fin],['Capacity fee',-F],['Net',net]],mx=Math.max(...rows.map(r=>Math.abs(r[1])),1);
  $('#sv-wf').innerHTML=rows.map(([l,v],i)=>`<div class="wrow"><span${i===5?' style="font-weight:600"':''}>${l}</span><div class="wtrack"><div class="wzero" style="left:50%"></div><div class="wbar" style="${v>=0?'left:50%':'right:50%'};width:${Math.abs(v)/mx*50}%;background:${i===5?(v<0?'var(--dn)':'var(--up)'):(v>=0?'var(--s1)':'var(--s2)')}"></div></div><span class="num" style="text-align:right">${peur(v)}</span></div>`).join('');
  $('#sv-txt').textContent=net<0?`Locking the spread today loses ${eur(-net*V,0)} on ${nf(V/1000,0)} GWh. The slot is only worth its optionality: ≈${eur(opt)}/MWh (${eur(opt*V,0)}) if summer and winter prices move apart, which is why traders value storage on volatility, not on today's spread.`:`Locking the spread today earns ${eur(net*V,0)} on ${nf(V/1000,0)} GWh (intrinsic). Optionality adds ≈${eur(ext)}/MWh on top, for a total of ≈${eur(opt*V,0)}.`}

/* ---------- trucks ---------- */
const TK={conv:0.01472,exc:5.23,cL:27.0,cD:29.8,ref:0.6094-0.4519,prem:125000-118803,co2L:3.27,co2B:0.61,co2D:3.16};
const tkp=()=>({add:val('tk-add'),bio:val('tk-bio')/100,bp:val('tk-bp'),dsl:val('tk-dsl'),km:val('tk-km')});
const lngKg=(t,p)=>t*TK.conv+TK.exc*TK.conv+p.add+p.bio*p.bp;
const dNet=p=>p.dsl/1.2-TK.ref;
const breakeven=p=>(TK.cD*dNet(p)/TK.cL-TK.exc*TK.conv-p.add-p.bio*p.bp)/TK.conv;
function truckSetup(){const f=+D.ttf.front.toFixed(2);const r=$('#tk-ttf');r.max=Math.max(150,Math.ceil(f*1.6/10)*10);setDef('tk-ttf',f);setDef('tk-dsl',+D.diesel.v.toFixed(3));
  const pre=[[f,'Front month'],[C.front3,'Next 3 months'],[C.S,C.Slab],[C.W,C.Wlab]].filter(p=>p[0]!=null);
  $('#tk-pre').innerHTML=pre.map(([v,l])=>`<button class="chip" data-p="${(+v).toFixed(2)}">${l}</button>`).join('');
  $$('#tk-pre .chip').forEach(b=>b.addEventListener('click',()=>{$('#tk-ttf').value=b.dataset.p;trucks()}));
  $('#tk-fixed').textContent=`Fixed inputs (CNR, Dec 2025): 27.0 kg LNG vs 29.8 L diesel per 100 km; gas excise €5.23/MWh; professional diesel refund €0.1575/L. Diesel default is the French average of ${fmtD(D.diesel.asof)} (${D.src?.diesel||'see Sources'}). Supply-chain adder and bio premium are assumptions.`}
const truckChart=mkChart('f-truck',(W,H)=>{const p=tkp(),t=val('tk-ttf'),m={t:16,r:14,b:30,l:44},X0=10,X1=+$('#tk-ttf').max,x=v=>m.l+(v-X0)/(X1-X0)*(W-m.l-m.r);const cD=TK.cD*dNet(p),ymax=Math.ceil(Math.max(TK.cL*lngKg(X1,p),cD)*1.08/10)*10;const{y,s}=yAxis(W,H,m,0,ymax,ticks(0,ymax,4),v=>'€'+v);let g=s;
  for(const v of ticks(X0,X1,W<480?3:5)){g+=`<line class="bl" x1="${x(v)}" x2="${x(v)}" y1="${H-m.b}" y2="${H-m.b+4}"/><text class="tk" x="${x(v)}" y="${H-12}" text-anchor="middle">€${v}</text>`}
  g+=`<line class="bl" x1="${m.l}" x2="${W-m.r}" y1="${y(0)}" y2="${y(0)}"/><line class="ln" x1="${x(X0)}" x2="${x(X1)}" y1="${y(cD)}" y2="${y(cD)}" style="stroke:var(--s2)"/>`;
  g+=`<path class="ln" style="stroke:var(--s1)" d="M${x(X0)},${y(TK.cL*lngKg(X0,p))}L${x(X1)},${y(TK.cL*lngKg(X1,p))}"/>`;
  const be=breakeven(p),mid=(X0+X1)*0.7;
  if(be>X0&&be<X1)g+=`<circle cx="${x(be)}" cy="${y(cD)}" r="5" style="fill:var(--bg);stroke:var(--ink);stroke-width:2"/><text class="lab" x="${x(be)+(be>mid?-8:8)}" y="${y(cD)+(be>mid?-10:20)}" text-anchor="${be>mid?'end':'start'}">Breakeven €${nf(be,1)}</text>`;
  g+=`<line x1="${x(t)}" x2="${x(t)}" y1="${m.t}" y2="${H-m.b}" style="stroke:var(--ink2);stroke-dasharray:3 3"/><circle cx="${x(t)}" cy="${y(TK.cL*lngKg(t,p))}" r="4.5" style="fill:var(--s1);stroke:var(--bg);stroke-width:2"/><text class="lab2" x="${x(t)+(t>mid?-6:6)}" y="${m.t+10}" text-anchor="${t>mid?'end':'start'}">TTF €${nf(t,2)}</text>`;
  const hits=[];for(let v=X0;v<=X1;v+=5){const c=TK.cL*lngKg(v,p);hits.push({x:x(v),y:y(c),html:`<b>TTF €${v}/MWh</b><br>LNG €${nf(c,2)} · diesel €${nf(cD,2)} per 100 km<br><span class="ts">${c<cD?'LNG cheaper by €'+nf(cD-c,2):'Diesel cheaper by €'+nf(c-cD,2)}</span>`})}
  return{svg:g,hits}},'x');
function trucks(){const p=tkp(),t=val('tk-ttf');$('#tk-ttf-o').textContent=nf(t,2);$('#tk-bio-o').textContent=Math.round(p.bio*100)+'%';
  $$('#tk-pre .chip').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(+b.dataset.p-t)<0.005)));
  const kg=lngKg(t,p),cL=TK.cL*kg,cD=TK.cD*dNet(p),s=cD-cL,yr=s*p.km/100,be=breakeven(p);
  $('#tk-head').textContent=`LNG ${eur(cL)} · diesel ${eur(cD)}`;
  $('#tk-txt').textContent=s>=0?`LNG saves ${eur(s)} per 100 km at TTF €${nf(t,2)} (pump price ≈${eur(kg)}/kg ex VAT).`:`Diesel is cheaper by ${eur(-s)} per 100 km at TTF €${nf(t,2)} (LNG pump price ≈${eur(kg)}/kg ex VAT).`;
  const parts=[[t*TK.conv*TK.cL,'var(--s1)'],[p.add*TK.cL,'var(--s2)'],[TK.exc*TK.conv*TK.cL,'var(--s3)'],[p.bio*p.bp*TK.cL,'var(--s4)']],mx=Math.max(cL,cD);
  $('#tk-stk').innerHTML=parts.filter(q=>q[0]>0.01).map(q=>`<span style="width:${q[0]/mx*100}%;background:${q[1]}"></span>`).join('');
  $('#tk-dbar').style.width=cD/mx*100+'%';$('#tk-l').textContent=eur(cL);$('#tk-d').textContent=eur(cD);
  $('#tk-be').textContent=be>0?`€${nf(be,1)}/MWh`:'never';$('#tk-yr').textContent=eur(yr,0);$('#tk-yr').className='num '+(yr<0?'neg':'');
  $('#tk-pb').textContent=yr>0?(TK.prem/yr*12<120?nf(TK.prem/yr*12,0)+' months':'over 10 years'):'no payback';
  $('#tk-co2').textContent=nf((TK.cD*TK.co2D-TK.cL*((1-p.bio)*TK.co2L+p.bio*TK.co2B))*p.km/100/1000,1)+' t';
  const M=C.L.slice(0,12),ms=M.map(c=>(TK.cD*dNet(p)-TK.cL*lngKg(c.v,p))*p.km/12/100),mm=Math.max(...ms.map(Math.abs),1),ap=ms.every(v=>v>=0),z=ap?0:50,sc=ap?100:50;
  $('#tk-months').innerHTML=ms.map((v,i)=>`<div class="mrow"><span>${fmtM(M[i].ym)}</span><div class="mtrack"><div class="mzero" style="left:${z}%"></div><div class="mbar" style="${v>=0?`left:${z}%`:`right:${100-z}%`};width:${Math.abs(v)/mm*sc}%;background:${v>=0?'var(--s1)':'var(--s2)'}"></div></div><span class="num" style="text-align:right">${eur(v,0)}</span></div>`).join('');
  const tot=ms.reduce((a,b)=>a+b,0);$('#tk-cal').textContent=`Over these 12 months that is ${eur(tot,0)} per truck${tot>0?`, so the €${nf(TK.prem,0)} LNG truck premium pays back in about ${nf(TK.prem/tot*12,0)} months`:''}.`;
  truckChart.draw()}

/* ---------- book ---------- */
let BK=null;
function bookSetup(){const M=C.L.slice(0,12),a=M.reduce((s,c)=>s+c.v,0)/M.length,b=M.slice(0,3).reduce((s,c)=>s+c.v,0)/3;
  setDef('bk-ap',Math.round((a+1.5)*2)/2);setDef('bk-bp',Math.round((b+2)*2)/2);
  $('#bk-al').textContent=`Fleet A: 12-month fixed price, ${fmtM(M[0].ym)} to ${fmtM(M[M.length-1].ym)}`;$('#bk-bl').textContent=`Fleet B: 3-month fixed price, ${fmtM(M[0].ym)} to ${fmtM(M[2].ym)}`}
const bookChart=mkChart('f-book',(W,H)=>{if(!BK)return{svg:''};const m={t:14,r:10,b:26,l:48},n=BK.M.length,bw=(W-m.l-m.r)/n,x=i=>m.l+i*bw;const mx=Math.ceil(Math.max(...BK.exp,...BK.hed,1)*1.12/500)*500;const{y,s}=yAxis(W,H,m,-mx,mx,ticks(-mx,mx,4),v=>v===0?'0':(v<0?'−':'')+nf(Math.abs(v)/1000,1)+'k');let g=s;const hits=[];
  for(let i=0;i<n;i++){const w=bw*0.56,x0=x(i)+(bw-w)/2,h=BK.hed[i],e=BK.exp[i],nt=BK.net[i];
    g+=`<rect x="${x0}" y="${y(h)}" width="${w}" height="${Math.max(0,y(0)-y(h)-1)}" rx="2" style="fill:var(--s1)"/><rect x="${x0}" y="${y(0)+1}" width="${w}" height="${Math.max(0,y(-e)-y(0)-1)}" rx="2" style="fill:var(--s2)"/><circle cx="${x0+w/2}" cy="${y(nt)}" r="4" style="fill:var(--ink);stroke:var(--bg);stroke-width:2"/>`;
    if(W>=480||i%2===0)g+=`<text class="tk" x="${x0+w/2}" y="${H-8}" text-anchor="middle">${MON[BK.M[i].m-1]}</text>`;
    hits.push({x:x0+w/2,y:y(nt),html:`<b>${fmtM(BK.M[i].ym)}</b> · fwd €${nf(BK.M[i].v,2)}<br>Sales fixed: ${nf(e,0)} MWh<br>Hedges: ${BK.lots[i]} lots = ${nf(h,0)} MWh<br>Net open: ${pnum(nt,0)} MWh`})}
  g+=`<line class="bl" x1="${m.l}" x2="${W-m.r}" y1="${y(0)}" y2="${y(0)}"/><text class="tk" x="${m.l-6}" y="${m.t-2}" text-anchor="end">MWh</text>`;
  return{svg:g,hits}},'x');
function book(){const av=val('bk-av'),ap=val('bk-ap'),bv=val('bk-bv'),bp=val('bk-bp'),cv=val('bk-cv'),hr=val('bk-hr')/100,sh=val('bk-sh')/100,vol=val('bk-vol')/100,M=C.L.slice(0,12);
  $('#bk-hr-o').textContent=Math.round(hr*100)+'%';$('#bk-sh-o').textContent=(sh>0?'+':sh<0?'−':'')+Math.abs(Math.round(sh*100))+'%';
  const exp=[],hed=[],lots=[],net=[],mg=[];M.forEach((c,i)=>{const e=av+(i<3?bv:0),hrs=dim(c.y,c.m)*24,l=Math.max(0,Math.round(hr*e/hrs));exp.push(e);lots.push(l);hed.push(l*hrs);net.push(l*hrs-e);mg.push(av*(ap-c.v)+(i<3?bv*(bp-c.v):0))});
  BK={M,exp,hed,lots,net};const margin=mg.reduce((a,b)=>a+b,0),delta=net.reduce((a,b)=>a+b,0),nv=net.reduce((a,v,i)=>a+v*M[i].v,0),ev=exp.reduce((a,v,i)=>a+v*M[i].v,0),sd=1.645*vol/Math.sqrt(252);
  $('#bk-m').textContent=keur(margin);$('#bk-m').className='num '+(margin<0?'neg':'');$('#bk-d').textContent=peur(delta,0);
  $('#bk-vh').textContent=keur(sd*Math.abs(nv));$('#bk-vu').textContent=keur(sd*ev);
  $('#bk-txt').textContent=`A ${sh>=0?'+':'−'}${Math.abs(Math.round(sh*100))}% move in TTF changes the book by ${pk(-ev*sh)} unhedged and ${pk(nv*sh)} at a ${Math.round(hr*100)}% hedge ratio (${lots.reduce((a,b)=>a+b,0)} lots). Net delta is the P&L for each €1/MWh parallel move. Fleet C (${nf(cv*12,0)} MWh a year) passes TTF through and adds no price risk.`;
  $('#bk-tbl').innerHTML=`<thead><tr><th>Month</th><th class="r">Fwd €/MWh</th><th class="r">Sales MWh</th><th class="r">Lots</th><th class="r">Net MWh</th><th class="r">Margin</th></tr></thead><tbody>${exp.map((e,i)=>`<tr><td>${fmtM(M[i].ym)}</td><td class="r">${nf(M[i].v,2)}</td><td class="r">${nf(e,0)}</td><td class="r">${lots[i]}</td><td class="r">${pnum(net[i],0)}</td><td class="r ${mg[i]<0?'neg':''}">${keur(mg[i])}</td></tr>`).join('')}<tr><td><b>Total</b></td><td></td><td class="r"><b>${nf(exp.reduce((a,b)=>a+b,0),0)}</b></td><td class="r"><b>${lots.reduce((a,b)=>a+b,0)}</b></td><td class="r"><b>${pnum(delta,0)}</b></td><td class="r ${margin<0?'neg':''}"><b>${keur(margin)}</b></td></tr></tbody>`;
  const SH=[-40,-20,20,50,100],vals=SH.map(k=>[-ev*k/100,nv*k/100]),mm=Math.max(...vals.flat().map(Math.abs),1);
  const bar=(v,c)=>`<div><div class="szero"></div><span style="${v>=0?'left:50%':'right:50%'};width:${Math.abs(v)/mm*50}%;background:${c}"></span></div>`;
  $('#bk-scn').innerHTML=SH.map((k,i)=>`<div class="srow"><span class="num">${k>0?'+':'−'}${Math.abs(k)}%</span><div class="strack">${bar(vals[i][0],'var(--s2)')}${bar(vals[i][1],'var(--s1)')}</div><span class="num" style="text-align:right;font-size:12.5px;line-height:1.25">${pk(vals[i][0])}<br>${pk(vals[i][1])}</span></div>`).join('');
  bookChart.draw()}

/* ---------- operations: terminals ---------- */
function terminalsView(){const te=D.terminals;
  if(!te||!te.rows||!te.rows.length){$('#ter').innerHTML=`<p class="empty">Terminal data appears after the first daily update with a GIE API key (stored as the <code>AGSI_API_KEY</code> secret of the GitHub repository). The same free key works for AGSI+ and ALSI.</p>`;return}
  $('#ter-sub').textContent=`By country, gas day ${fmtD(te.asof)}. Send-out in GWh/day, use of declared reference send-out, and LNG in tanks as % of declared maximum inventory.`;
  $('#ter').innerHTML=`<div class="trow h"><span>Country</span><span>LNG in tanks (% of max)</span><span class="r">Send-out</span><span class="r">Use</span></div>`+te.rows.map(([c,so,so7,inv,use])=>`<div class="trow"><span>${esc(c)}</span><div class="ctrack">${inv!=null?`<div class="cbar" style="width:${Math.min(100,inv)}%"></div>`:''}</div><span class="num" style="text-align:right">${nf(so,0)}</span><span class="num" style="text-align:right">${use!=null?nf(use,0)+'%':'–'}</span></div>`).join('')+`<p class="src">Tank % shown as bars; send-out is the latest day, use = send-out ÷ declared reference send-out.</p>`}
mkChart('f-ter',(W,H)=>{const e=D.terminals?.eu||[];if(e.length<2)return{svg:`<text class="lab2" x="8" y="24">Waiting for the first GIE ALSI update.</text>`};const m={t:14,r:12,b:28,l:46},n=e.length,x=i=>m.l+i/(n-1)*(W-m.l-m.r);const mx=Math.ceil(Math.max(...e.map(p=>p[1]))*1.1/500)*500;const{y,s}=yAxis(W,H,m,0,mx,ticks(0,mx,4),v=>nf(v,0));let g=s;
  [0,Math.floor(n/2),n-1].forEach((i,j)=>{g+=`<text class="tk" x="${x(i)}" y="${H-9}" text-anchor="${j===0?'start':j===2?'end':'middle'}">${fmtD(e[i][0]).replace(/ \d{4}$/,'')}</text>`});
  g+=`<line class="bl" x1="${m.l}" x2="${W-m.r}" y1="${y(0)}" y2="${y(0)}"/><path class="ln" style="stroke:var(--s1)" d="${path(e.map((p,i)=>[x(i),y(p[1])]))}"/>`;
  return{svg:g,hits:e.map((p,i)=>({x:x(i),y:y(p[1]),html:`<b>${fmtD(p[0])}</b><br>${nf(p[1],0)} GWh/day`}))}},'x');

/* ---------- operations: nomination planner ---------- */
const TERMS=['Dunkerque','Zeebrugge','Montoir','Fos','Rotterdam Gate','Klaipeda'];
const STA0=[['Station A, Hauts-de-France','Dunkerque',26000,14000,4200],['Station B, Île-de-France','Zeebrugge',26000,9000,3100],['Station C, Rhône','Fos',40000,30000,5500],['Station D, Loire-Atlantique','Montoir',26000,20500,2400],['Station E, Bouches-du-Rhône','Fos',26000,7800,3600]];
let STA=STA0.map(r=>[...r]);
function stationsTable(){$('#pl-st').innerHTML=`<thead><tr><th>Station</th><th>Terminal</th><th>Tank (kg)</th><th>Level (kg)</th><th>Sales/day (kg)</th><th></th></tr></thead><tbody>${STA.map((r,i)=>`<tr data-i="${i}"><td><input type="text" data-c="0" value="${esc(r[0])}" aria-label="Station name"></td><td><select data-c="1" aria-label="Terminal">${TERMS.map(t=>`<option${t===r[1]?' selected':''}>${t}</option>`).join('')}</select></td><td><input type="number" data-c="2" value="${r[2]}" step="1000" aria-label="Tank capacity"></td><td><input type="number" data-c="3" value="${r[3]}" step="500" aria-label="Current level"></td><td><input type="number" data-c="4" value="${r[4]}" step="100" aria-label="Daily sales"></td><td><button class="x" aria-label="Remove station">×</button></td></tr>`).join('')}</tbody>`}
function plan(){const pay=val('pl-pay'),tr=Math.max(0,Math.round(val('pl-tr'))),ss=val('pl-ss')/100,slots=Math.max(1,Math.round(val('pl-sl'))),HZ=14;
  const t0=new Date();t0.setHours(0,0,0,0);const dayL=d=>{const t=new Date(t0.getTime()+d*864e5);return`${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][t.getDay()]} ${t.getDate()} ${MON[t.getMonth()]}`};
  const res=STA.map(([nm,term,cap,lv,cons])=>{let L=lv;const cells=Array(HZ).fill(''),evs=[];const safe=cap*ss;
    for(let d=0;d<HZ;d++){if(L-cons<safe&&cap-L>=pay*0.8){const q=Math.min(pay,cap-L);L+=q;cells[d]='D';const ld=d-tr;evs.push({ld,ad:d,q,term,nm});if(ld>=0&&!cells[ld])cells[ld]='L'}
      L-=cons;if(L<safe&&cells[d]!=='D')cells[d]=cells[d]==='L'?'L':'X'}
    return{nm,term,cells,evs,aut:cons>0?Math.max(0,(lv-safe)/cons):99}});
  const all=res.flatMap(r=>r.evs).sort((a,b)=>a.ld-b.ld),cnt={};all.forEach(e=>{const k=e.term+'|'+Math.max(0,e.ld);cnt[k]=(cnt[k]||0)+1});
  let hd='<thead><tr><th style="text-align:left;padding-left:8px">Station</th>';for(let d=0;d<HZ;d++)hd+=`<th>${dayL(d).replace(' ','<br>')}</th>`;
  $('#pl-grid').innerHTML=hd+'</tr></thead><tbody>'+res.map(r=>`<tr><td class="nm">${esc(r.nm)}<br><span class="muted" style="font-weight:400;font-size:12px">${esc(r.term)} · ${nf(r.aut,1)} days above safety</span></td>${r.cells.map(c=>`<td class="${c}">${c==='X'?'!':c}</td>`).join('')}</tr>`).join('')+'</tbody>';
  const items=all.filter(e=>e.ld<7).map(e=>{const pay=val('pl-pay');const over=cnt[e.term+'|'+Math.max(0,e.ld)]>slots;return`<li><b>${e.ld<0?'Overdue, load today':dayL(e.ld)}</b> · ${esc(e.term)} · ${nf(e.q/1000,1)} t for ${esc(e.nm)}${e.q<pay-1?' (part load, rest multi-drop)':''}, arrives ${dayL(e.ad)}${over?` <span class="flag">${cnt[e.term+'|'+Math.max(0,e.ld)]} loads vs ${slots} slot${slots>1?'s':''}</span>`:''}${e.ld<0?' <span class="flag">late</span>':''}</li>`});
  $('#pl-nom').innerHTML=items.length?items.join(''):'<li class="muted">No loading needed in the next 7 days.</li>'}

/* ---------- operations: reconciliation ---------- */
const CSV0=`date,bl,terminal,station,loaded_kg,delivered_kg,invoiced_kg,bio_kg
2026-12-01,BL-2612-001,Dunkerque,Station A,19850,19790,19790,6000
2026-12-02,BL-2612-002,Zeebrugge,Station B,20010,19950,19950,0
2026-12-03,BL-2612-003,Fos,Station C,19920,19680,19680,8000
2026-12-04,BL-2612-004,Montoir,Station D,20050,19990,19990,10000
2026-12-05,BL-2612-005,Fos,Station E,19880,19830,20330,5000
2026-12-07,BL-2612-006,Dunkerque,Station A,19960,19905,19905,9000
2026-12-08,BL-2612-007,Zeebrugge,Station B,20020,,,0
2026-12-09,BL-2612-008,Fos,Station C,19900,19845,19845,8000`;
let ISSUES='';
function rec(){const tol=val('rc-tol')/100,pos=val('rc-pos'),txt=$('#rc-csv').value.trim(),lines=txt.split(/\r?\n/).filter(l=>l.trim());
  if(lines.length<2){$('#rc-msg').textContent='Paste a header line and at least one load.';return}
  const dl=[';','\t',','].sort((a,b)=>lines[0].split(b).length-lines[0].split(a).length)[0];const hd=lines[0].split(dl).map(h=>h.trim().toLowerCase());
  const need=['date','bl','terminal','station','loaded_kg','delivered_kg','invoiced_kg','bio_kg'],miss=need.filter(c=>!hd.includes(c));
  if(miss.length){$('#rc-msg').textContent=`Missing columns: ${miss.join(', ')}.`;return}
  const nm=v=>{if(v==null||v.trim()==='')return null;const x=parseFloat(v.replace(/\s/g,'').replace(',','.'));return isFinite(x)?x:null};
  const rows=lines.slice(1).map(l=>{const c=l.split(dl),g=k=>c[hd.indexOf(k)]??'';return{date:g('date').trim(),bl:g('bl').trim(),term:g('terminal').trim(),st:g('station').trim(),ld:nm(g('loaded_kg')),dv:nm(g('delivered_kg')),iv:nm(g('invoiced_kg')),bio:nm(g('bio_kg'))||0}});
  let tL=0,tD=0,tB=0,nf2=0;const out=[];ISSUES='';
  rows.forEach(r=>{const f=[];tB+=r.bio;if(r.ld&&r.dv!=null)tL+=r.ld;
    if(r.ld==null)f.push('No BL quantity');
    if(r.dv==null)f.push('Missing CMR');else{tD+=r.dv;const loss=r.ld?(r.ld-r.dv)/r.ld:0;if(loss>tol)f.push(`Loss ${nf(loss*100,2)}%`);if(loss<-0.001)f.push(`Gain ${nf(-loss*100,2)}%: check meter`)}
    if(r.dv!=null&&r.iv==null)f.push('Not invoiced');if(r.dv!=null&&r.iv!=null&&Math.abs(r.iv-r.dv)>Math.max(10,r.dv*0.001))f.push(`Invoiced ${pnum(r.iv-r.dv,0)} kg vs CMR`);
    if(r.bio>(r.dv??r.ld??0))f.push('Bio claim above load');
    if(f.length){nf2++;ISSUES+=`${r.date} ${r.bl} ${r.st}: ${f.join('; ')}\n`}
    out.push(`<tr><td>${esc(r.date)}</td><td>${esc(r.bl)}<br><span class="muted" style="font-size:12.5px">${esc(r.term)} → ${esc(r.st)}</span></td><td class="r">${r.ld!=null?nf(r.ld,0):'–'}</td><td class="r">${r.dv!=null?nf(r.dv,0):'–'}</td><td class="r">${r.iv!=null?nf(r.iv,0):'–'}</td><td>${f.length?f.map(x=>`<span class="flag">${esc(x)}</span>`).join(''):'<span class="ok">OK</span>'}</td></tr>`)});
  const bal=pos-tB;if(bal<0)ISSUES+=`bioLNG mass balance: ${nf(-bal,0)} kg sold as bio above PoS purchases\n`;
  const loss=tL&&tD?(tL-tD)/tL*100:null;
  $('#rc-k').innerHTML=`<div><span>Loads</span><b class="num">${rows.length}</b></div><div><span>Loads with issues</span><b class="num ${nf2?'neg':''}">${nf2}</b></div><div><span>Transit loss (delivered loads)</span><b class="num">${loss!=null?nf(loss,2)+'%':'–'}</b></div><div><span>bioLNG balance (PoS − sold)</span><b class="num ${bal<0?'neg':''}">${pnum(bal/1000,1)} t</b></div>`;
  $('#rc-tbl').innerHTML=`<thead><tr><th>Date</th><th>BL</th><th class="r">Loaded</th><th class="r">Delivered</th><th class="r">Invoiced</th><th>Checks</th></tr></thead><tbody>${out.join('')}</tbody>`;
  $('#rc-msg').textContent=bal<0?`Mass balance broken: ${nf(-bal,0)} kg of bioLNG were sold with sustainability claims beyond the ${nf(pos,0)} kg bought with a PoS. Reduce bio claims or source more certified volume.`:`Mass balance holds: ${nf(bal,0)} kg of certified bioLNG left to allocate. Loads in kg; ${nf((tD||0)*0.01472,0)} MWh delivered at 14.72 kWh/kg.`}

/* ---------- sources ---------- */
function sourcesView(){const st=D.status||{},rows=[['TTF front month',D.ttf.asof,D.src?.ttf,'ttf'],['TTF forward curve',D.curve.asof,D.src?.curve,'curve'],['EU storage and countries',D.storage.asof,D.src?.storage,'storage'],['LNG terminals',D.terminals?.asof,D.src?.terminals||'GIE ALSI (needs API key)','terminals'],['Henry Hub',D.hh?.asof,D.src?.hh,'hh'],['JKM',D.jkm?.asof,D.src?.jkm,'jkm'],['EUR/USD',D.fx?.asof,D.src?.fx,'fx'],['French diesel average',D.diesel?.asof,D.src?.diesel,'diesel']];
  $('#srcs-live').innerHTML=`<thead><tr><th>Series</th><th>As of</th><th>Source</th><th>Last run</th></tr></thead><tbody>${rows.map(([a,b,c,k])=>`<tr><td>${a}</td><td class="num">${fmtD(b)}</td><td>${esc(c||'–')}</td><td>${st[k]?esc(st[k]):(D.mode==='live'?'–':'snapshot')}</td></tr>`).join('')}</tbody>`}

/* ---------- wiring ---------- */
const groups={arb:['#arb',arb,()=>{}],proj:['.proj',proj,()=>{}],sv:['#sv',sv,()=>{}],tk:['#v-trucks',trucks,()=>{}],bk:['#v-book',book,()=>{}],plan:['#plan',plan,()=>{STA=STA0.map(r=>[...r]);stationsTable()}],rec:['#rec',rec,()=>{$('#rc-csv').value=CSV0}]};
for(const[k,[sel,fn]]of Object.entries(groups))$(sel).addEventListener('input',e=>{if(k==='plan'&&e.target.closest('#pl-st'))return;if(k==='rec'&&e.target.id==='rc-csv')return;if(e.target.matches('input,select'))fn()});
$$('[data-reset]').forEach(b=>b.addEventListener('click',()=>{const[sel,fn,pre]=groups[b.dataset.reset];pre();$(sel).querySelectorAll('input:not(#rc-csv)').forEach(i=>{if(!i.closest('#pl-st'))i.value=i.defaultValue});if(b.dataset.reset==='proj'){tgt=90;$$('#p-tgt .chip').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.t==='90')))}fn()}));
$$('#p-tgt .chip').forEach(b=>b.addEventListener('click',()=>{tgt=+b.dataset.t;$$('#p-tgt .chip').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));proj()}));
$('#pl-st').addEventListener('input',e=>{const tr=e.target.closest('tr[data-i]');if(!tr)return;const i=+tr.dataset.i,c=+e.target.dataset.c;STA[i][c]=c<2?e.target.value:(parseFloat(e.target.value)||0);plan()});
$('#pl-st').addEventListener('change',e=>{if(e.target.tagName==='SELECT'){const tr=e.target.closest('tr[data-i]');STA[+tr.dataset.i][1]=e.target.value;plan()}});
$('#pl-st').addEventListener('click',e=>{if(!e.target.classList.contains('x'))return;STA.splice(+e.target.closest('tr').dataset.i,1);stationsTable();plan()});
$('#pl-add').addEventListener('click',()=>{STA.push([`Station ${String.fromCharCode(65+STA.length)}`,'Dunkerque',26000,13000,3000]);stationsTable();plan()});
$('#rc-run').addEventListener('click',rec);
$('#rc-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(ISSUES||'No issues.');$('#rc-copy').textContent='Copied'}catch(e){$('#rc-copy').textContent='Copy blocked'}setTimeout(()=>$('#rc-copy').textContent='Copy issues',1800)});

function renderAll(){derive();header();overview();arb();storageView();curveView();sv();truckSetup();trucks();bookSetup();book();terminalsView();sourcesView();desk();
  CH.forEach(f=>f());}
const VIEWS=['overview','storage','curve','trucks','book','ops','sources'];
function route(){let h=location.hash.slice(1);if(!VIEWS.includes(h))h='overview';VIEWS.forEach(v=>{document.getElementById('v-'+v).hidden=v!==h});$$('.tabrow a').forEach(a=>{if(a.getAttribute('href')==='#'+h)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});const nav=$('.tabs');if(window.scrollY>nav.offsetTop)window.scrollTo(0,nav.offsetTop)}
addEventListener('hashchange',route);
$('#rc-csv').value=CSV0;stationsTable();plan();rec();
renderAll();route();
fetch('data/market.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.ttf&&j.storage&&j.curve&&j.generated_at>=D.generated_at){D=j;renderAll();route()}}).catch(()=>{});
}
