"use client";

import { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  CandlestickSeries,
  HistogramSeries,
  type UTCTimestamp,
} from "lightweight-charts";

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

type ChartProps = { symbol: string; interval: string };

export default function Chart({ symbol, interval }: ChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let alive = true;
    let chart: ReturnType<typeof createChart> | null = null;

    const load = async () => {
      setError("");
      try {
        const response = await fetch(
          `/api/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=300`,
          { cache: "no-store" },
        );
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || `K线接口错误 (${response.status})`);
        }
        if (!Array.isArray(payload) || payload.length === 0) {
          throw new Error("接口没有返回 K 线数据");
        }
        if (!alive || !container) return;

        chart = createChart(container, {
          width: Math.max(container.clientWidth, 320),
          height: 350,
          layout: {
            background: { type: ColorType.Solid, color: "#0c1219" },
            textColor: "#8092a4",
          },
          grid: {
            vertLines: { color: "#17222c" },
            horzLines: { color: "#17222c" },
          },
          rightPriceScale: { borderColor: "#25313c" },
          timeScale: {
            borderColor: "#25313c",
            timeVisible: true,
            secondsVisible: false,
          },
          crosshair: {
            vertLine: { color: "#314454" },
            horzLine: { color: "#314454" },
          },
        });

        const candles = chart.addSeries(CandlestickSeries, {
          upColor: "#19c99a",
          downColor: "#ff637a",
          borderUpColor: "#19c99a",
          borderDownColor: "#ff637a",
          wickUpColor: "#19c99a",
          wickDownColor: "#ff637a",
        });
        const volume = chart.addSeries(HistogramSeries, {
          priceFormat: { type: "volume" },
          priceScaleId: "volume",
        });
        chart.priceScale("volume").applyOptions({
          scaleMargins: { top: 0.82, bottom: 0 },
        });

        const rows = payload as Candle[];
        candles.setData(
          rows.map((item) => ({
            time: item.time as UTCTimestamp,
            open: item.open,
            high: item.high,
            low: item.low,
            close: item.close,
          })),
        );
        volume.setData(
          rows.map((item) => ({
            time: item.time as UTCTimestamp,
            value: item.volume,
            color: item.close >= item.open ? "#19c99a55" : "#ff637a55",
          })),
        );
        chart.timeScale().fitContent();
      } catch (cause) {
        if (alive) {
          setError(cause instanceof Error ? cause.message : "K线加载失败");
        }
      }
    };

    void load();

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (chart && width && width > 0) chart.applyOptions({ width });
    });
    observer.observe(container);

    return () => {
      alive = false;
      observer.disconnect();
      chart?.remove();
    };
  }, [symbol, interval]);

  return (
    <div className="chart-wrap">
      <div ref={containerRef} className="chart-box" />
      {error ? <div className="chart-error">K线加载失败：{error}</div> : null}
    </div>
  );
}
