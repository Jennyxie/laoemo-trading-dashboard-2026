 "use client";
import {useEffect,useRef} from "react";
import {createChart,ColorType,CandlestickSeries,HistogramSeries} from "lightweight-charts";
type Candle={time:number;open:number;high:number;low:number;close:number;volume:number};
export default function Chart({symbol,interval}:{symbol:string;interval:string}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!ref.current)return;
  const chart=createChart(ref.current,{height:350,layout:{background:{type:ColorType.Solid,color:"#0c1219"},textColor:"#8092a4"},grid:{vertLines:{color:"#17222c"},horzLines:{color:"#17222c"}},rightPriceScale:{borderColor:"#25313c"},timeScale:{borderColor:"#25313c",timeVisible:true},crosshair:{vertLine:{color:"#314454"},horzLine:{color:"#314454"}}});
  const candles=chart.addSeries(CandlestickSeries,{upColor:"#19c99a",downColor:"#ff637a",borderUpColor:"#19c99a",borderDownColor:"#ff637a",wickUpColor:"#19c99a",wickDownColor:"#ff637a"});
  const vol=chart.addSeries(HistogramSeries,{priceFormat:{type:"volume"},priceScaleId:"volume"});
  chart.priceScale("volume").applyOptions({scaleMargins:{top:.82,bottom:0}});
  let alive=true;
  fetch(`/api/klines?symbol=${symbol}&interval=${interval}`).then(r=>r.json()).then((d:Candle[])=>{
   if(!alive||!Array.isArray(d))return;
   candles.setData(d.map(x=>({time:x.time as any,open:x.open,high:x.high,low:x.low,close:x.close})));
   vol.setData(d.map(x=>({time:x.time as any,value:x.volume,color:x.close>=x.open?"#19c99a30":"#ff637a30"})));
   chart.timeScale().fitContent();
  }).catch(()=>{});
  const resize=()=>{if(ref.current)chart.applyOptions({width:ref.current.clientWidth})};
  resize();window.addEventListener("resize",resize);
  return()=>{alive=false;window.removeEventListener("resize",resize);chart.remove()};
 },[symbol,interval]);
 return <div ref={ref} className="chart-box"/>;
}