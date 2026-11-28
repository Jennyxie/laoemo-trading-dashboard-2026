import { NextResponse } from "next/server";
export async function GET(req:Request){
 const {searchParams}=new URL(req.url);
 const symbol=searchParams.get("symbol")||"BTCUSDT";
 const interval=searchParams.get("interval")||"1h";
 const limit=Math.min(Number(searchParams.get("limit")||300),500);
 if(!["BTCUSDT","ETHUSDT"].includes(symbol)||!["15m","1h","4h","1d"].includes(interval)) return NextResponse.json({error:"Invalid query"},{status:400});
 try{
  const r=await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,{cache:"no-store"});
  if(!r.ok) return NextResponse.json({error:"Upstream market feed error"},{status:502});
  const raw=await r.json();
  return NextResponse.json(raw.map((k:any)=>({time:k[0]/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]})),{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Market feed unavailable"},{status:502});}
}