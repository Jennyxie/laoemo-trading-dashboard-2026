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

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol") || "BTCUSDT";
  const interval = searchParams.get("interval") || "1h";
  const requestedLimit = Number(searchParams.get("limit") || 300);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(Math.floor(requestedLimit), 1000))
    : 300;

  if (
    !["BTCUSDT", "ETHUSDT"].includes(symbol) ||
    !["15m", "1h", "4h", "1d"].includes(interval)
  ) {
    return NextResponse.json({ error: "Invalid symbol or interval" }, { status: 400 });
  }

  try {
    const raw = await fetchBinance(
      `/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
    );
    if (!Array.isArray(raw)) {
      throw new Error("Unexpected Binance kline response");
    }

    const candles = raw.map((k: unknown[]) => ({
      time: Number(k[0]) / 1000,
      open: Number(k[1]),
      high: Number(k[2]),
      low: Number(k[3]),
      close: Number(k[4]),
      volume: Number(k[5]),
    }));

    return NextResponse.json(candles, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Klines API error:", error);
    return NextResponse.json(
      { error: "Kline feed unavailable. All Binance public endpoints failed." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
