import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BASE_URLS = [
  "https://data-api.binance.vision",
  "https://api.binance.com",
  "https://api-gcp.binance.com",
];

async function fetchBinance(path: string) {
  let lastError: unknown;
  for (const base of BASE_URLS) {
    try {
      const response = await fetch(`${base}${path}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(9000),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        lastError = new Error(`${base} returned HTTP ${response.status}`);
        continue;
      }
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("All Binance market-data endpoints failed");
}

export async function GET() {
  try {
    const [btc, eth] = await Promise.all(
      ["BTCUSDT", "ETHUSDT"].map((symbol) =>
        fetchBinance(`/api/v3/ticker/24hr?symbol=${symbol}`),
      ),
    );

    return NextResponse.json(
      { btc, eth, source: "Binance public market data", updatedAt: Date.now() },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("Market API error:", error);
    return NextResponse.json(
      { error: "Market feed unavailable. All Binance public endpoints failed." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
