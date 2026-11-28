import { NextResponse } from "next/server";
export async function GET(){
  try{
    const [btc,eth] = await Promise.all(["BTCUSDT","ETHUSDT"].map(async s=>{
      const r=await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${s}`,{cache:"no-store"});
      if(!r.ok) throw new Error("Binance response");
      return r.json();
    }));
    return NextResponse.json({btc,eth},{headers:{"Cache-Control":"no-store"}});
  }catch(e){return NextResponse.json({error:"Market feed unavailable"},{status:502});}
}