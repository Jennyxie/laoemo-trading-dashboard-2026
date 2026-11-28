      
"use client";
import {useEffect,useMemo,useState} from "react";
import Chart from "./Chart";

type Ticker={
 lastPrice:string;
 priceChangePercent:string;
 highPrice:string;
 lowPrice:string;
 quoteVolume:string;
};

type Direction="LONG"|"SHORT";

const fmt=(n:number)=>Number.isFinite(n)
 ? n.toLocaleString("en-US",{maximumFractionDigits:2})
 : "—";


type Candle={time:number;open:number;high:number;low:number;close:number;volume:number};
type ScanCheck={label:string;passed:boolean};
type ScanItem={name:string;direction:Direction|"NEUTRAL";score:number;status:string;checks:ScanCheck[];description:string};
type ScanState={items:ScanItem[];updatedAt:number;loading:boolean;error:string};

const avg=(values:number[])=>values.length?values.reduce((a,b)=>a+b,0)/values.length:0;
const sma=(candles:Candle[],n:number)=>avg(candles.slice(-n).map(c=>c.close));
function trendOf(c:Candle[]):Direction|"NEUTRAL"{
 if(c.length<55)return "NEUTRAL";
 const a=c.slice(-20),b=c.slice(-40,-20);
 const hh=Math.max(...a.map(x=>x.high))>Math.max(...b.map(x=>x.high));
 const hl=Math.min(...a.map(x=>x.low))>Math.min(...b.map(x=>x.low));
 const lh=Math.max(...a.map(x=>x.high))<Math.max(...b.map(x=>x.high));
 const ll=Math.min(...a.map(x=>x.low))<Math.min(...b.map(x=>x.low));
 const fast=sma(c,20),slow=sma(c,50),last=c[c.length-1].close;
 if(hh&&hl&&fast>slow&&last>fast)return "LONG";
 if(lh&&ll&&fast<slow&&last<fast)return "SHORT";
 return "NEUTRAL";
}
function scanStrategies(d1raw:Candle[],h4raw:Candle[],h1raw:Candle[]):ScanItem[]{
 // API returns the current candle too; exclude it so only closed candles confirm rules.
 const d1=d1raw.slice(0,-1),h4=h4raw.slice(0,-1),h1=h1raw.slice(0,-1);
 if(d1.length<55||h4.length<30||h1.length<30)return [];
 const trend=trendOf(d1),last4=h4[h4.length-1],last1=h1[h1.length-1],prev1=h1[h1.length-2];
 const prior4=h4.slice(-21,-1),res=Math.max(...prior4.map(c=>c.high)),sup=Math.min(...prior4.map(c=>c.low));
 const volAvg=avg(h4.slice(-21,-1).map(c=>c.volume));
 const volOK=volAvg>0&&last4.volume>=volAvg*1.3;
 const breakoutLong=trend==="LONG"&&last4.close>res&&volOK;
 const breakoutShort=trend==="SHORT"&&last4.close<sup&&volOK;
 const h1Long=last1.close>prev1.high,h1Short=last1.close<prev1.low;
 const ma20=sma(h4,20),nearMA=ma20>0&&Math.abs(last4.close-ma20)/ma20<=0.015;
 const pullLong=trend==="LONG"&&nearMA&&last4.close>=ma20;
 const pullShort=trend==="SHORT"&&nearMA&&last4.close<=ma20;
 const sweepLow=last4.low<sup&&last4.close>sup;
 const sweepHigh=last4.high>res&&last4.close<res;
 const reversalLong=sweepLow&&last1.close>last1.open&&h1Long;
 const reversalShort=sweepHigh&&last1.close<last1.open&&h1Short;
 const item=(name:string,direction:Direction|"NEUTRAL",checks:ScanCheck[],description:string):ScanItem=>{
  const score=Math.round(checks.filter(x=>x.passed).length/checks.length*100);
  const status=score===100?"条件满足":score>=60?"等待确认":score>=30?"观察机会":"条件不足";
  return {name,direction,score,status,checks,description};
 };
 return [
  item("A · 趋势突破",trend,[
   {label:"D1 趋势方向明确",passed:trend!=="NEUTRAL"},
   {label:"4H 收盘突破近 20 根结构高 / 低点",passed:breakoutLong||breakoutShort},
   {label:"4H 成交量达到均量 1.3 倍",passed:volOK},
   {label:"1H 收盘突破前一根高 / 低点",passed:trend==="LONG"?h1Long:trend==="SHORT"?h1Short:false}
  ],"日线过滤方向，4H 收盘突破并放量，1H 再确认。当前版本将回踩作为后续人工确认项。"),
  item("B · 趋势回调",trend,[
   {label:"D1 趋势方向明确",passed:trend!=="NEUTRAL"},
   {label:"4H 回到 EMA/SMA20 附近 1.5% 区域",passed:nearMA},
   {label:"4H 收盘仍保持趋势方向",passed:pullLong||pullShort},
   {label:"1H 结构重新转强 / 转弱",passed:trend==="LONG"?h1Long&&last1.close>last1.open:trend==="SHORT"?h1Short&&last1.close<last1.open:false}
  ],"等待日线趋势中的 4H 回调，并由 1H 结构恢复确认；均线区域仅作近似观察区。"),
  item("C · 极端行情反转",reversalLong?"LONG":reversalShort?"SHORT":"NEUTRAL",[
   {label:"4H 刺破近 20 根高 / 低点后收回",passed:sweepLow||sweepHigh},
   {label:"4H 收盘方向与收回方向一致",passed:sweepLow?last4.close>last4.open:sweepHigh?last4.close<last4.open:false},
   {label:"1H 出现反向结构确认",passed:reversalLong||reversalShort},
   {label:"反转方向明确",passed:reversalLong||reversalShort}
  ],"仅将结构假突破收回列为候选；关键周线 / 日线区域仍需人工确认，不能仅凭单一指标抄底摸顶。")
 ];
}

export default function Dashboard(){
 const [asset,setAsset]=useState<"BTC"|"ETH">("BTC");
 const [interval,setIntervalVal]=useState("1h");
 const [market,setMarket]=useState<{btc:Ticker;eth:Ticker}|null>(null);
 const [marketError,setMarketError]=useState("");

 const [direction,setDirection]=useState<Direction>("LONG");

 const [entry,setEntry]=useState("65000");
 const [stop,setStop]=useState("63500");
 const [target,setTarget]=useState("68000");
 const [balance,setBalance]=useState("10000");
 const [risk,setRisk]=useState("0.5");
 const [lev,setLev]=useState("3");
 const [targetR,setTargetR]=useState("2");
 const [entryFee,setEntryFee]=useState("0.05");
 const [exitFee,setExitFee]=useState("0.05");
 const [entrySlippage,setEntrySlippage]=useState("0.02");
 const [exitSlippage,setExitSlippage]=useState("0.02");

 const [equity,setEquity]=useState("10000");
 const [cycle,setCycle]=useState("5000");
 const [scanResult,setScanResult]=useState<ScanState>({items:[],updatedAt:0,loading:true,error:""});

 useEffect(()=>{
  let active=true;
  let busy=false;
  const runScan=async()=>{
   if(busy)return;
   busy=true;
   try{
    const symbol=`${asset}USDT`;
    const intervals=["1d","4h","1h"];
    const responses=await Promise.all(intervals.map(async tf=>{
     const response=await fetch(`/api/klines?symbol=${symbol}&interval=${tf}&limit=100`,{cache:"no-store"});
     const data=await response.json();
     if(!response.ok)throw new Error(data?.error||`${tf} K线加载失败`);
     if(!Array.isArray(data))throw new Error(`${tf} K线格式不正确`);
     return data as Candle[];
    }));
    if(!active)return;
    const items=scanStrategies(responses[0],responses[1],responses[2]);
    setScanResult({items,updatedAt:Date.now(),loading:false,error:items.length?"":"K线数量不足，无法完成多周期扫描"});
   }catch(e){if(active)setScanResult(prev=>({...prev,loading:false,error:e instanceof Error?e.message:"策略扫描失败"}));}
   finally{busy=false;}
  };
  setScanResult(prev=>({...prev,loading:true,error:""}));
  runScan();
  const timer=setInterval(runScan,30000);
  return ()=>{active=false;clearInterval(timer);};
 },[asset]);

 useEffect(()=>{
  let active=true;

  const get=()=>fetch("/api/market",{cache:"no-store"})
   .then(async r=>{
    const d=await r.json();
    if(!r.ok) throw new Error(d?.error||`行情接口错误 (${r.status})`);
    if(d.btc&&d.eth&&active){
     setMarket(d);
     setMarketError("");
    }
   })
   .catch(e=>{
    if(active&&!market){
     setMarketError(e instanceof Error?e.message:"行情加载失败");
    }
   });

  get();
  const t=setInterval(get,15000);

  return ()=>{
   active=false;
   clearInterval(t);
  };
 },[]);

 const tick=market?.[asset.toLowerCase() as "btc"|"eth"];
 const price=Number(tick?.lastPrice||entry);

 // 风险计算器 V1.3：风险预算包含止损损失及预估往返交易成本
 const entryN=Number(entry);
 const stopN=Number(stop);
 const targetN=Number(target);
 const bal=Number(balance);
 const riskPct=Number(risk)/100;
 const leverage=Number(lev);
 const targetRN=Number(targetR);
 const entryFeeN=Number(entryFee);
 const exitFeeN=Number(exitFee);
 const entrySlipN=Number(entrySlippage);
 const exitSlipN=Number(exitSlippage);

 const validEntry=Number.isFinite(entryN)&&entryN>0;
 const validStop=Number.isFinite(stopN)&&stopN>0;
 const validTarget=Number.isFinite(targetN)&&targetN>0;
 const validBalance=Number.isFinite(bal)&&bal>0;
 const validRisk=Number.isFinite(riskPct)&&riskPct>0&&riskPct<=1;
 const validLeverage=Number.isFinite(leverage)&&leverage>0;
 const validCosts=[entryFeeN,exitFeeN,entrySlipN,exitSlipN].every(v=>Number.isFinite(v)&&v>=0&&v<=5);
 const validTargetR=Number.isFinite(targetRN)&&targetRN>0&&targetRN<=20;

 const stopCorrect=direction==="LONG" ? stopN<entryN : stopN>entryN;
 const targetCorrect=direction==="LONG" ? targetN>entryN : targetN<entryN;
 const stopDirectionValid=validEntry&&validStop&&stopCorrect;
 const targetDirectionValid=validEntry&&validTarget&&targetCorrect;
 const directionValid=stopDirectionValid&&targetDirectionValid;
 const riskInputsValid=validBalance&&validRisk&&validLeverage&&validCosts;
 const riskAmount=riskInputsValid?bal*riskPct:0;
 const stopPct=stopDirectionValid?Math.abs(entryN-stopN)/entryN:0;
 const costPct=(entryFeeN+exitFeeN+entrySlipN+exitSlipN)/100;
 const totalStopRiskPct=stopPct+costPct;
 const notional=stopDirectionValid&&riskInputsValid&&totalStopRiskPct>0?riskAmount/totalStopRiskPct:0;
 const qty=stopDirectionValid&&riskInputsValid?notional/entryN:0;
 const margin=stopDirectionValid&&riskInputsValid?notional/leverage:0;
 const rewardPct=directionValid?Math.abs(targetN-entryN)/entryN:0;
 const grossProfit=directionValid?notional*rewardPct:0;
 const estimatedCosts=stopDirectionValid&&riskInputsValid?notional*costPct:0;
 const netProfit=directionValid&&riskInputsValid?grossProfit-estimatedCosts:0;
 const rr=directionValid&&riskInputsValid&&riskAmount>0?netProfit/riskAmount:0;
 const calculatorValid=directionValid&&riskInputsValid&&validTargetR&&stopPct>0;
 const autoTargetPrice=validEntry&&stopDirectionValid&&validCosts&&validTargetR
  ? direction==="LONG"
    ? entryN*(1+targetRN*totalStopRiskPct+costPct)
    : entryN*(1-targetRN*totalStopRiskPct-costPct)
  : 0;

 let directionMessage="";
 if(!validEntry) directionMessage="请输入有效的入场价格。";
 else if(!validStop) directionMessage="请输入有效的止损价格。";
 else if(!stopCorrect) directionMessage=direction==="LONG"?"做多方向错误：止损必须低于入场价格。":"做空方向错误：止损必须高于入场价格。";
 else if(!validTarget) directionMessage="请输入有效的目标价格。";
 else if(!targetCorrect) directionMessage=direction==="LONG"?"做多方向错误：目标价格必须高于入场价格。":"做空方向错误：目标价格必须低于入场价格。";
 else if(!validBalance) directionMessage="账户余额必须大于 0。";
 else if(!validRisk) directionMessage="单笔风险必须大于 0 且不超过 100%。";
 else if(!validLeverage) directionMessage="杠杆倍数必须大于 0。";
 else if(!validCosts) directionMessage="手续费和滑点必须在 0% 至 5% 之间。";
 else if(!validTargetR) directionMessage="目标 R 倍数必须大于 0 且不超过 20。";

 const change=Number(tick?.priceChangePercent||0);


 const marketBias=change>1.5
  ?"短线偏强"
  :change< -1.5
   ?"短线偏弱"
   :"震荡观察";

 return <main className="dashboard">

  <header className="topbar">
   <div className="brand">
    <div className="logo">LE</div>
    <div>
     <h1>老恶魔交易系统</h1>
     <p>BTC / ETH TRADING TERMINAL · V1.4</p>
    </div>
   </div>
   <div className="status">
    <i className="dot"/> 公共行情连接 · {market?"LIVE":marketError?"连接失败":"连接中"}
   </div>
  </header>

  <section className="hero">
   {(["BTC","ETH"] as const).map(sym=>
    <div className="market-card" key={sym}>
     <div className="market-head">
      <div className="coin">
       <span className={`coin-icon ${sym==="ETH"?"eth":""}`}>
        {sym==="BTC"?"₿":"◆"}
       </span>
       {sym}/USDT
      </div>
      <span>24H</span>
     </div>

     <div className="price">
      {market
       ?`$${fmt(Number(market[sym.toLowerCase() as "btc"|"eth"].lastPrice))}`
       :marketError?"行情加载失败":"加载行情…"}
     </div>

     <div className={`change ${Number(market?.[sym.toLowerCase() as "btc"|"eth"].priceChangePercent||0)>=0?"up":"down"}`}>
      {market
       ?`${Number(market[sym.toLowerCase() as "btc"|"eth"].priceChangePercent).toFixed(2)}%`
       :marketError?"检查数据连接":"—"}
      <span className="muted">24小时变化</span>
     </div>

     <div className="mini-stats">
      <div>24H HIGH
       <strong>${fmt(Number(market?.[sym.toLowerCase() as "btc"|"eth"].highPrice))}</strong>
      </div>
      <div>24H LOW
       <strong>${fmt(Number(market?.[sym.toLowerCase() as "btc"|"eth"].lowPrice))}</strong>
      </div>
      <div>24H VOL
       <strong>${fmt(Number(market?.[sym.toLowerCase() as "btc"|"eth"].quoteVolume)/1e6)}M</strong>
      </div>
     </div>
    </div>
   )}
  </section>

  <div className="grid-main">
   <section>

    <div className="panel chart-panel">
     <div className="panel-title">
      <h2>市场结构 · {asset}/USDT</h2>
      <div className="chart-tools">
       {["15m","1h","4h","1d"].map(t=>
        <button
         key={t}
         className={interval===t?"active":""}
         onClick={()=>setIntervalVal(t)}
        >
         {t}
        </button>
       )}
      </div>
     </div>

     <div style={{display:"flex",gap:8,marginBottom:12}}>
      {(["BTC","ETH"] as const).map(a=>
       <button
        key={a}
        onClick={()=>{
         if(asset===a)return;

         setAsset(a);

         const currentPrice=
          market?.[a.toLowerCase() as "btc"|"eth"]?.lastPrice;

         if(currentPrice){
          setEntry(String(currentPrice));
         }

         setStop("");
         setTarget("");
        }}
        className={`chart-tools ${asset===a?"active":""}`}
        style={{
         border:"1px solid #263542",
         background:asset===a?"#15372f":"#101821",
         color:asset===a?"#24d5a2":"#8798a8",
         padding:"6px 12px",
         borderRadius:7,
         fontSize:11
        }}
       >
        {a}
       </button>
      )}
     </div>

     <Chart symbol={`${asset}USDT`} interval={interval}/>
    </div>

    <div className="panel">
     <div className="panel-title">
      <h2>三大策略实时扫描器 · {asset}/USDT</h2>
      <span className="eyebrow">MULTI-TIMEFRAME · 30S</span>
     </div>
     <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap",fontSize:11,color:"#8292a2",marginBottom:12}}>
      <span>D1 定方向 → 4H 找结构 → 1H 确认</span>
      <span>{scanResult.loading?"正在扫描…":scanResult.updatedAt?`更新于 ${new Date(scanResult.updatedAt).toLocaleTimeString()}`:"等待数据"}</span>
     </div>
     {scanResult.error?<div className="warning">⚠️ {scanResult.error}</div>:<div className="section-row">
      {scanResult.items.map(item=>{
       const color=item.status==="条件满足"?"#24d5a2":item.status==="等待确认"?"#e6b65c":item.status==="观察机会"?"#65a9df":"#ef626c";
       return <div className="signal" key={item.name}>
        <div className="signal-head"><strong>{item.name}</strong><span className="pill" style={{color,borderColor:color}}>{item.status}</span></div>
        <div style={{display:"flex",justifyContent:"space-between",margin:"10px 0",fontSize:11}}><span className="muted">规则条件完成度</span><strong style={{color}}>{item.score}%</strong></div>
        <div className="scorebar"><span style={{width:`${item.score}%`,background:color}}/></div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:12,fontSize:11}}><span className="muted">扫描方向</span><strong style={{color:item.direction==="LONG"?"#24d5a2":item.direction==="SHORT"?"#ef626c":"#8292a2"}}>{item.direction==="LONG"?"做多方向":item.direction==="SHORT"?"做空方向":"方向不明确"}</strong></div>
        <div style={{display:"grid",gap:7,marginTop:12}}>{item.checks.map(check=><div key={check.label} style={{display:"flex",gap:8,fontSize:11,color:check.passed?"#b8c7d3":"#778797"}}><span style={{color:check.passed?"#24d5a2":"#ef626c"}}>{check.passed?"✓":"○"}</span>{check.label}</div>)}</div>
        <p>{item.description}</p>
       </div>;
      })}
     </div>}
     <div className="warning">扫描只筛选已收盘 K 线的规则条件，不代表交易胜率或自动下单信号。策略 C 仍需人工确认更大周期关键区域；突破后的回踩也需人工检查。</div>
    </div>

    <div className="panel">
     <div className="panel-title">
      <h2>交易执行检查清单</h2>
      <span className="eyebrow">BEFORE ENTRY</span>
     </div>

     <div className="section-row">
      <div className="checklist">
       {[
        "大周期方向已确认（D1）",
        "4H 结构与交易方向一致",
        "入场触发条件已出现",
        "结构止损已确定"
       ].map(x=>
        <label className="check" key={x}>
         <input type="checkbox"/>{x}
        </label>
       )}
      </div>

      <div className="checklist">
       {[
        "仓位按风险金额计算",
        "预期盈亏比 ≥ 1.5R",
        "无追单 / 无亏损加仓",
        "已记录交易计划与理由"
       ].map(x=>
        <label className="check" key={x}>
         <input type="checkbox"/>{x}
        </label>
       )}
      </div>
     </div>
    </div>

   </section>

   <aside>

    <div className="panel">
     <div className="panel-title">
      <h2>仓位与风险计算器</h2>
      <span className="eyebrow">POSITION SIZING · V1.3</span>
     </div>

     {/* LONG / SHORT 模式选择 */}
     <div style={{
      display:"grid",
      gridTemplateColumns:"1fr 1fr",
      gap:9,
      marginBottom:16
     }}>
      <button
       type="button"
       onClick={()=>setDirection("LONG")}
       style={{
        padding:"12px",
        borderRadius:8,
        border:direction==="LONG"?"1px solid #24d5a2":"1px solid #263542",
        background:direction==="LONG"?"#15372f":"#101821",
        color:direction==="LONG"?"#24d5a2":"#8798a8",
        fontWeight:700,
        cursor:"pointer"
       }}
      >
       LONG · 做多
      </button>

      <button
       type="button"
       onClick={()=>setDirection("SHORT")}
       style={{
        padding:"12px",
        borderRadius:8,
        border:direction==="SHORT"?"1px solid #ef626c":"1px solid #263542",
        background:direction==="SHORT"?"#3a2025":"#101821",
        color:direction==="SHORT"?"#ff7b83":"#8798a8",
        fontWeight:700,
        cursor:"pointer"
       }}
      >
       SHORT · 做空
      </button>
     </div>

     <div className="risk-form">
      {[
       ["账户余额 USDT",balance,setBalance],
       ["单笔风险 %",risk,setRisk],
       ["入场价格",entry,setEntry],
       ["止损价格",stop,setStop],
       ["目标价格",target,setTarget],
       ["杠杆倍数",lev,setLev]
      ].map(([label,value,set]:any)=>
       <div className="field" key={label}>
        <label>{label}</label>
        <input
         type="number"
         min="0"
         value={value}
         onChange={e=>set(e.target.value)}
        />
       </div>
      )}
     </div>

     <div style={{marginTop:12,padding:12,border:"1px solid #263542",borderRadius:9,background:"#0c141c"}}>
      <div style={{fontSize:12,fontWeight:700,color:"#d8e5ef",marginBottom:10}}>目标 R 倍数与自动止盈</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:8,alignItems:"end"}}>
       <div className="field">
        <label>目标净盈亏比 R</label>
        <input type="number" min="0.1" max="20" step="0.1" value={targetR} onChange={e=>setTargetR(e.target.value)}/>
       </div>
       <button type="button" disabled={!validEntry||!stopDirectionValid||!validCosts||!validTargetR||autoTargetPrice<=0} onClick={()=>setTarget(String(Number(autoTargetPrice.toFixed(2))))} style={{padding:"10px 12px",borderRadius:7,border:"1px solid #24664e",background:"#15372f",color:"#4adea5",fontWeight:700,cursor:"pointer",opacity:!validEntry||!stopDirectionValid||!validCosts||!validTargetR||autoTargetPrice<=0?0.45:1}}>自动设置止盈</button>
      </div>
      <div style={{fontSize:11,color:"#8292a2",lineHeight:1.6,marginTop:6}}>自动止盈按目标净 R 计算，已把下方手续费与滑点估算纳入模型。</div>
      <div style={{fontSize:12,fontWeight:700,color:"#d8e5ef",marginTop:14,marginBottom:9}}>交易成本设置（百分比）</div>
      <div className="risk-form">
       {[["开仓手续费 %",entryFee,setEntryFee],["平仓手续费 %",exitFee,setExitFee],["开仓滑点 %",entrySlippage,setEntrySlippage],["平仓滑点 %",exitSlippage,setExitSlippage]].map(([label,value,set]:any)=><div className="field" key={label}><label>{label}</label><input type="number" min="0" max="5" step="0.01" value={value} onChange={e=>set(e.target.value)}/></div>)}
      </div>
     </div>

     {/* 方向与参数验证提示 */}
     {calculatorValid?(
      <div style={{
       marginTop:14,
       marginBottom:12,
       padding:12,
       borderRadius:8,
       border:"1px solid #24664e",
       background:"#102c24",
       color:"#4adea5",
       fontSize:12,
       lineHeight:1.7
      }}>
       ✓ 交易方向合理 · {direction==="LONG"?"做多":"做空"}参数验证通过
      </div>
     ):(
      <div style={{
       marginTop:14,
       marginBottom:12,
       padding:12,
       borderRadius:8,
       border:"1px solid #87434a",
       background:"#351e23",
       color:"#ff858c",
       fontSize:12,
       lineHeight:1.7
      }}>
       <strong>⚠️ {directionMessage||"参数无效，暂时无法计算仓位。"}</strong>
       <div style={{marginTop:5}}>
        {direction==="LONG"
         ?"做多规则：止损低于入场价，目标高于入场价。"
         :"做空规则：止损高于入场价，目标低于入场价。"}
       </div>
       <div>方向或参数错误时，仓位、保证金和盈亏比将被锁定。</div>
      </div>
     )}

     <div className="risk-results">
      <div className="result">
       <span>风险金额</span>
       <strong>{riskInputsValid?"$"+fmt(riskAmount):"--"}</strong>
      </div>

      <div className="result">
       <span>止损距离</span>
       <strong>{calculatorValid?(stopPct*100).toFixed(2)+"%":"--"}</strong>
      </div>

      <div className="result">
       <span>建议名义仓位</span>
       <strong>{calculatorValid?"$"+fmt(notional):"--"}</strong>
      </div>

      <div className="result">
       <span>预估保证金</span>
       <strong>{calculatorValid?"$"+fmt(margin):"--"}</strong>
      </div>

      <div className="result">
       <span>数量</span>
       <strong>{calculatorValid?qty.toFixed(5)+" "+asset:"--"}</strong>
      </div>

      <div className="result">
       <span>预估往返成本</span>
       <strong>{calculatorValid?"$"+fmt(estimatedCosts):"--"}</strong>
      </div>

      <div className="result">
       <span>目标净盈利 / 净盈亏比</span>
       <strong>{calculatorValid?"$"+fmt(netProfit)+" · "+rr.toFixed(2)+"R":"--"}</strong>
      </div>
     </div>

     {calculatorValid&&rr<1.5?(
      <div style={{marginTop:12,padding:12,borderRadius:8,border:"1px solid #875d2b",background:"#2a2115",color:"#f2bd70",fontSize:12,lineHeight:1.7}}>
       ⚠️ 净盈亏比低于 1.5R，未达到系统建议的最低标准。建议重新评估目标价或放弃该笔交易。
      </div>
     ):calculatorValid&&rr>=2?(
      <div style={{marginTop:12,padding:12,borderRadius:8,border:"1px solid #24664e",background:"#102c24",color:"#4adea5",fontSize:12,lineHeight:1.7}}>✓ 净盈亏比达到 2R 或以上。仍需确认市场结构和入场条件。</div>
     ):calculatorValid?(
      <div style={{marginTop:12,padding:12,borderRadius:8,border:"1px solid #5d6330",background:"#252716",color:"#d6d889",fontSize:12,lineHeight:1.7}}>净盈亏比已达到 1.5R，但尚未达到 2R。</div>
     ):null}

     <div className="warning">
      仓位按“止损损失 + 预估开平仓手续费 + 预估开平仓滑点”共同占用风险预算计算。杠杆只改变保证金需求，不改变风险预算。资金费率、流动性冲击、跳空及实际成交偏差未纳入；本工具仅为估算，不保证最大损失。
     </div>
    </div>

    <div className="panel">
     <div className="panel-title">
      <h2>阶梯式利润保护</h2>
      <span className="eyebrow">PROFIT WITHDRAWAL</span>
     </div>

     <div className="risk-form">
      <div className="field">
       <label>周期本金 USDT</label>
       <input
        type="number"
        value={cycle}
        onChange={e=>setCycle(e.target.value)}
       />
      </div>

      <div className="field">
       <label>当前权益 USDT</label>
       <input
        type="number"
        value={equity}
        onChange={e=>setEquity(e.target.value)}
       />
      </div>
     </div>

     <div className="staircase" style={{marginTop:12}}>
      {[{x:1.25,p:20},{x:1.5,p:25},{x:2,p:30},{x:3,p:40},{x:5,p:50}].map(s=>{
       const hit=Number(equity)>=Number(cycle)*s.x;
       const profit=Number(equity)-Number(cycle);

       return (
        <div className={`step ${hit?"active":""}`} key={s.x}>
         <span>
          {s.x}× 权益目标
          <small className="muted"> · 提取利润 {s.p}%</small>
         </span>
         <strong>
          {hit
           ?`建议提取 $${fmt(Math.max(profit,0)*s.p/100)}`
           :`$${fmt(Number(cycle)*s.x)}`}
         </strong>
        </div>
       );
      })}
     </div>

     <div className="warning">
      达到目标阶梯后，建议将部分盈利转出交易账户；提现比例按盈利计算，不动周期本金。
     </div>
    </div>

    <div className="panel">
     <div className="panel-title">
      <h2>市场状态过滤器</h2>
      <span className="eyebrow">REGIME FILTER</span>
     </div>

     <div className="result" style={{marginBottom:9}}>
      <span>BTC 24H 状态参考</span>
      <strong className={change>=0?"up":"down"}>{marketBias}</strong>
     </div>

     <p style={{
      fontSize:11,
      color:"#8292a2",
      lineHeight:1.7,
      margin:0
     }}>
      仅使用 24H 变化作为简易提示。正式判断需结合 D1 趋势、4H 结构、波动率、成交量及 OI，不能以此单独开仓。
     </p>
    </div>

   </aside>
  </div>

  <footer className="footer">
   <span>LAOEMO SYSTEM · V1.4 · STRATEGY SCANNER · PUBLIC MARKET DATA</span>
   <span>仅供研究与教育用途 · 不构成投资建议</span>
  </footer>

 </main>;
}
