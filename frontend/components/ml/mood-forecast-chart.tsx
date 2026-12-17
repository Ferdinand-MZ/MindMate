"use client";

import React from "react";
import type { FullMoodAnalytics } from "@/lib/api/features";

interface MoodForecastChartProps {
  dailySeries: FullMoodAnalytics["dailySeries"];
  forecast3Days: FullMoodAnalytics["forecast3Days"];
}

/**
 * Clean, responsive SVG area & trendline chart (Airbnb-inspired calming green palette):
 * - Soft sage fill under actual daily mood scores
 * - Deep forest emerald smooth EMA-7 rolling trendline
 * - Dashed 3-day ML forecast extension with confidence band
 * - Soft amber ring on detected mood drop anomalies
 */
export function MoodForecastChart({
  dailySeries,
  forecast3Days,
}: MoodForecastChartProps) {
  if (!dailySeries || dailySeries.length === 0) {
    return (
      <div className="h-56 rounded-2xl border border-dashed border-border bg-background/60 flex flex-col items-center justify-center text-center px-6">
        <p className="text-sm font-medium text-foreground">
          Grafik tren mood akan muncul di sini
        </p>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm">
          Mulai catat suasana hatimu hari ini agar MindMate bisa menggambar rata-rata bergerak 7 hari dan prediksi 3 hari ke depan.
        </p>
      </div>
    );
  }

  const width = 720;
  const height = 240;
  const pad = { top: 20, right: 24, bottom: 36, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const totalPoints = dailySeries.length + forecast3Days.length;
  const xStep = totalPoints > 1 ? plotW / (totalPoints - 1) : 0;

  const xAt = (idx: number) => pad.left + idx * xStep;
  const yAt = (val: number) =>
    pad.top + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  const actualPts = dailySeries.map((pt, i) => ({
    ...pt,
    x: xAt(i),
    y: yAt(pt.score),
    yEma: yAt(pt.ema7),
  }));

  const forecastPts = forecast3Days.map((fp, i) => {
    const idx = dailySeries.length + i;
    return {
      ...fp,
      x: xAt(idx),
      y: yAt(fp.predictedScore),
      yLow: yAt(fp.low),
      yHigh: yAt(fp.high),
    };
  });

  const linePath = actualPts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    actualPts.length > 1
      ? `${linePath} L ${actualPts[actualPts.length - 1].x.toFixed(1)} ${(
          pad.top + plotH
        ).toFixed(1)} L ${actualPts[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(
          1
        )} Z`
      : "";

  const emaPath = actualPts
    .map(
      (p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.yEma.toFixed(1)}`
    )
    .join(" ");

  const lastActual = actualPts[actualPts.length - 1];
  const forecastLinePath =
    forecastPts.length > 0 && lastActual
      ? [
          `M ${lastActual.x.toFixed(1)} ${lastActual.yEma.toFixed(1)}`,
          ...forecastPts.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
        ].join(" ")
      : "";

  const forecastBandPath =
    forecastPts.length > 0 && lastActual
      ? [
          `M ${lastActual.x.toFixed(1)} ${lastActual.yEma.toFixed(1)}`,
          ...forecastPts.map((p) => `L ${p.x.toFixed(1)} ${p.yHigh.toFixed(1)}`),
          ...[...forecastPts]
            .reverse()
            .map((p) => `L ${p.x.toFixed(1)} ${p.yLow.toFixed(1)}`),
          "Z",
        ].join(" ")
      : "";

  const yTicks = [0, 25, 50, 75, 100];

  // Choose readable sparse X-axis labels
  const allLabels = [
    ...actualPts.map((p) => ({ x: p.x, label: p.label, isForecast: false })),
    ...forecastPts.map((p) => ({
      x: p.x,
      label: p.label.split(",")[0],
      isForecast: true,
    })),
  ];
  const labelInterval = Math.max(1, Math.ceil(allLabels.length / 7));

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[480px] h-auto"
          role="img"
          aria-label="Grafik tren mood, rata-rata bergerak 7 hari, dan prediksi 3 hari"
        >
          <defs>
            <linearGradient id="mindmateMoodFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#74C69D" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#D8F3DC" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal hairline gridlines */}
          {yTicks.map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="currentColor"
                  className="text-border"
                  strokeWidth="1"
                  strokeDasharray={tick === 50 ? "4 4" : undefined}
                />
                <text
                  x={pad.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-muted-foreground text-[10px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Forecast confidence band */}
          {forecastBandPath && (
            <path d={forecastBandPath} fill="#74C69D" fillOpacity="0.16" />
          )}

          {/* Soft sage area under actual mood */}
          {areaPath && <path d={areaPath} fill="url(#mindmateMoodFill)" />}

          {/* Actual mood line */}
          {actualPts.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#74C69D"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* 7-day EMA smooth trendline */}
          {actualPts.length > 1 && (
            <path
              d={emaPath}
              fill="none"
              stroke="#1B4332"
              className="dark:stroke-[#74C69D]"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* 3-day ML forecast dashed line */}
          {forecastLinePath && (
            <path
              d={forecastLinePath}
              fill="none"
              stroke="#2D6A4F"
              className="dark:stroke-[#95D5B2]"
              strokeWidth="2.2"
              strokeDasharray="6 5"
              strokeLinecap="round"
            />
          )}

          {/* Actual points + anomaly rings */}
          {actualPts.map((p) => (
            <g key={p.date}>
              {p.isAnomaly && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="8"
                  fill="#F59E0B"
                  fillOpacity="0.22"
                />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={p.isAnomaly ? "4.5" : "3.5"}
                fill={p.isAnomaly ? "#D97706" : "#FFFFFF"}
                stroke={p.isAnomaly ? "#B45309" : "#2D6A4F"}
                strokeWidth="2"
              >
                <title>{`${p.label}: Mood ${p.score}/100 (EMA7: ${p.ema7})`}</title>
              </circle>
            </g>
          ))}

          {/* Forecast points */}
          {forecastPts.map((p) => (
            <circle
              key={p.date}
              cx={p.x}
              cy={p.y}
              r="3.8"
              fill="#E9F5EC"
              stroke="#2D6A4F"
              strokeWidth="2"
            >
              <title>{`Prediksi ${p.label}: ${p.predictedScore} (rentang ${p.low}–${p.high})`}</title>
            </circle>
          ))}

          {/* X-axis labels */}
          {allLabels.map((lbl, idx) => {
            if (idx % labelInterval !== 0 && idx !== allLabels.length - 1) {
              return null;
            }
            return (
              <text
                key={`${lbl.label}-${idx}`}
                x={lbl.x}
                y={height - 10}
                textAnchor="middle"
                className={
                  lbl.isForecast
                    ? "fill-primary text-[10px] font-medium"
                    : "fill-muted-foreground text-[10px]"
                }
              >
                {lbl.label}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-[#1B4332] dark:bg-[#74C69D] rounded-full" />
          Tren 7 hari (EMA)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-[#74C69D] rounded-full" />
          Mood harian
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t-2 border-dashed border-[#2D6A4F]" />
          Prediksi 3 hari
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
          Penurunan mendadak
        </span>
      </div>
    </div>
  );
}
