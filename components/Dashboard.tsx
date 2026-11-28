 "use client";
import {useEffect,useMemo,useState} from "react";
import Chart from "./Chart";
type Ticker={lastPrice:string,priceChangePercent:string,highPrice:string,lowPrice:string,quoteVolume:string};
const fmt=(n:number)=>Number.isFinite(n)?n.toLocaleString("en-US",{maximumFractionDigits:2}):"—";
export default function Dashboard(){
 const [asset,setAsset]=useState<"BTC"|"ETH">("BTC");
 const [interval,setIntervalVal]=useState("1h");
 const [market,setMarket]=useState<{btc:Ticker;eth:Ticker}|null>(null);
 const [marketError,setMarketError]=useState("");
 const [entry,setEntry]=useState("65000"),[stop,setStop]=useState("63500"),[target,setTarget]=useState("68000"),[balance,setBalance]=useState("10000"),[risk,setRisk]=useState("0.5"),[lev,setLev]=useState("3");
 const [equity,setEquity]=useState("10000"),[cycle,setCycle]=useState("5000");
 useEffect(()=>{let active=true;const get=()=>fetch("/api/market",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d?.error||`行情接口错误 (${r.status})`);if(d.btc&&d.eth&&active){setMarket(d);setMarketError("")}}).catch(e=>{if(active&&!market)setMarketError(e instanceof Error?e.message:"行情加载失败")});get();const t=setInterval(get,15000);return()=>{active=false;clearInterval(t)}},[]);
 const tick=market?.[asset.toLowerCase() as "btc"|"eth"];
 const price=Number(tick?.lastPrice||entry);
 const entryN=Number(entry),stopN=Number(stop),targetN=Number(target),bal=Number(balance),riskPct=Number(risk)/100;
const validEntry = entryN > 0;
const validStop = stopN > 0 && validEntry && stopN !== entryN;
const validTarget = targetN > 0 && validEntry;

const riskAmount = bal * riskPct;
const stopPct = validStop ? Math.abs(entryN - stopN) / entryN : 0;
const notional = stopPct > 0 ? riskAmount / stopPct : 0;
const qty = entryN > 0 ? notional / entryN : 0;
const margin = notional / Math.max(Number(lev), 1);
const rr = validStop && validTarget
  ? Math.abs(targetN - entryN) / Math.abs(entryN - stopN)
  : 0;
const profit = validTarget ? qty * Math.abs(targetN - entryN) : 0;
 const change=Number(tick?.priceChangePercent||0);
 const signals=useMemo(()=>[
  {name:"趋势突破",badge:"等待确认",score:52,desc:"日线方向 + 4H 结构突破 + 成交量确认 + 1H 收盘确认。缺少任一条件，不追单。"},
  {name:"趋势回调",badge:"观察机会",score:68,desc:"趋势成立后，等待回踩前突破位、结构支撑或均线区域，寻找低风险入场。"},
  {name:"极端反转",badge:"辅助策略",score:28,desc:"仅在大周期关键位置出现加速、假突破收回及低周期结构转变时启用。"}
 ],[]);
 const marketBias=change>1.5?"短线偏强":change< -1.5?"短线偏弱":"震荡观察";
 return <main className="dashboard">
  <header className="topbar"><div className="brand"><div className="logo">LE</div><div><h1>老恶魔交易系统</h1><p>BTC / ETH TRADING TERMINAL · V1.1</p></div></div><div className="status"><i className="dot"/> 公共行情连接 · {market?"LIVE":marketError?"连接失败":"连接中"}</div></header>
  <section className="hero">
   {(["BTC","ETH"] as const).map(sym=><div className="market-card" key={sym}><div className="market-head"><div className="coin"><span className={`coin-icon ${sym==="ETH"?"eth":""}`}>{sym==="BTC"?"₿":"◆"}</span>{sym}/USDT</div><span>24H</span></div><div className="price">{market?`$${fmt(Number(market[sym.toLowerCase() as "btc"|"eth"].lastPrice))}`:marketError?"行情加载失败":"加载行情…"}</div><div className={`change ${Number(market?.[sym.toLowerCase() as "btc"|"eth"].priceChangePercent||0)>=0?"up":"down"}`}>{market?`${Number(market[sym.toLowerCase() as "btc"|"eth"].priceChangePercent).toFixed(2)}%`:marketError?"检查数据连接":"—"} <span className="muted">24小时变化</span></div><div className="mini-stats"><div>24H HIGH<strong>${fmt(Number(market?.[sym.toLowerCase() as "btc"|"eth"].highPrice))}</strong></div><div>24H LOW<strong>${fmt(Number(market?.[sym.toLowerCase() as "btc"|"eth"].lowPrice))}</strong></div><div>24H VOL<strong>${fmt(Number(market?.[sym.toLowerCase() as "btc"|"eth"].quoteVolume)/1e6)}M</strong></div></div></div>)}
  </section>
  <div className="grid-main"><section>
   <div className="panel chart-panel"><div className="panel-title"><h2>市场结构 · {asset}/USDT</h2><div className="chart-tools">{["15m","1h","4h","1d"].map(t=><button key={t} className={interval===t?"active":""} onClick={()=>setIntervalVal(t)}>{t}</button>)}</div></div><div style={{display:"flex",gap:8,marginBottom:12}}>{(["BTC","ETH"] as const).map(a=><button key={a} onClick={() => {
  if (asset === a) return;

  setAsset(a);

  const currentPrice = market?.[a.toLowerCase() as "btc" | "eth"]?.lastPrice;

  if (currentPrice) {
    setEntry(String(currentPrice));
  }

  // 切换币种后清空旧币种的止损和目标价格
  setStop("");
  setTarget("");
}} className={`chart-tools ${asset===a?"active":""}`} style={{border:"1px solid #263542",background:asset===a?"#15372f":"#101821",color:asset===a?"#24d5a2":"#8798a8",padding:"6px 12px",borderRadius:7,fontSize:11}}>{a}</button>)}</div><Chart symbol={`${asset}USDT`} interval={interval}/></div>
   <div className="panel"><div className="panel-title"><h2>策略扫描器</h2><span className="eyebrow">RULE-BASED · NOT A SIGNAL SERVICE</span></div><div className="section-row">{signals.map(s=><div className="signal" key={s.name}><div className="signal-head"><strong>{s.name}</strong><span className={`pill ${s.score<40?"short":s.score<60?"wait":""}`}>{s.badge}</span></div><div className="scorebar"><span style={{width:`${s.score}%`}}/></div><p>{s.desc}</p></div>)}</div></div>
   <div className="panel"><div className="panel-title"><h2>交易执行检查清单</h2><span className="eyebrow">BEFORE ENTRY</span></div><div className="section-row"><div className="checklist">{["大周期方向已确认（D1）","4H 结构与交易方向一致","入场触发条件已出现","结构止损已确定"].map(x=><label className="check" key={x}><input type="checkbox"/>{x}</label>)}</div><div className="checklist">{["仓位按风险金额计算","预期盈亏比 ≥ 1.5R","无追单 / 无亏损加仓","已记录交易计划与理由"].map(x=><label className="check" key={x}><input type="checkbox"/>{x}</label>)}</div></div></div>
  </section><aside>
   <div className="panel"><div className="panel-title"><h2>仓位与风险计算器</h2><span className="eyebrow">POSITION SIZING</span></div><div className="risk-form">
   {[["账户余额 USDT",balance,setBalance],["单笔风险 %",risk,setRisk],["入场价格",entry,setEntry],["止损价格",stop,setStop],["目标价格",target,setTarget],["杠杆倍数",lev,setLev]].map(([label,value,set]:any)=><div className="field" key={label}><label>{label}</label><input type="number" value={value} onChange={e=>set(e.target.value)} /></div>)}
   </div><div className="risk-results"><div className="result"><span>风险金额</span><strong>${fmt(riskAmount)}</strong></div><div className="result"><span>止损距离</span><strong>{validStop ? (stopPct * 100).toFixed(2) + "%" : "--"}</strong></div><div className="result"><span>建议名义仓位</span><strong>{validStop ? "$" + fmt(notional) : "--"}</strong></div><div className="result"><span>预估保证金</span><strong>{validStop ? "$" + fmt(margin) : "--"}</strong></div><div className="result"><span>数量</span><strong>{validStop ? qty.toFixed(5) + " " + asset : "--"}</strong></div><div className="result"><span>盈亏比 / 目标盈利</span><strong>{validStop && validTarget ? rr.toFixed(2) + "R · $" + fmt(profit) : "--"}</strong></div></div><div className="warning">杠杆改变保证金需求，不改变你设定的风险金额。实际仓位还需考虑手续费、滑点与资金费率。</div></div>
   <div className="panel"><div className="panel-title"><h2>阶梯式利润保护</h2><span className="eyebrow">PROFIT WITHDRAWAL</span></div><div className="risk-form"><div className="field"><label>周期本金 USDT</label><input type="number" value={cycle} onChange={e=>setCycle(e.target.value)}/></div><div className="field"><label>当前权益 USDT</label><input type="number" value={equity} onChange={e=>setEquity(e.target.value)}/></div></div><div className="staircase" style={{marginTop:12}}>{[{x:1.25,p:20},{x:1.5,p:25},{x:2,p:30},{x:3,p:40},{x:5,p:50}].map(s=>{const hit=Number(equity)>=Number(cycle)*s.x;const profit=Number(equity)-Number(cycle);return <div className={`step ${hit?"active":""}`} key={s.x}><span>{s.x}× 权益目标 <small className="muted">· 提取利润 {s.p}%</small></span><strong>{hit?`建议提取 $${fmt(Math.max(profit,0)*s.p/100)}`:`$${fmt(Number(cycle)*s.x)}`}</strong></div>})}</div><div className="warning">达到目标阶梯后，建议将部分盈利转出交易账户；提现比例按盈利计算，不动周期本金。</div></div>
   <div className="panel"><div className="panel-title"><h2>市场状态过滤器</h2><span className="eyebrow">REGIME FILTER</span></div><div className="result" style={{marginBottom:9}}><span>BTC 24H 状态参考</span><strong className={change>=0?"up":"down"}>{marketBias}</strong></div><p style={{fontSize:11,color:"#8292a2",lineHeight:1.7,margin:0}}>仅使用 24H 变化作为简易提示。正式判断需结合 D1 趋势、4H 结构、波动率、成交量及 OI，不能以此单独开仓。</p></div>
  </aside></div>
  <footer className="footer"><span>LAOEMO SYSTEM · V1.1 · PUBLIC MARKET DATA</span><span>仅供研究与教育用途 · 不构成投资建议</span></footer>
 </main>
}