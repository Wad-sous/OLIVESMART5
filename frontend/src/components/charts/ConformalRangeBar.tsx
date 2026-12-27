import React from "react";
import { formatNumber } from "@/lib/formatters";

interface ConformalRangeBarProps {
  lower: number;
  predicted: number;
  upper: number;
  baselineY1?: number | null;
}

export function ConformalRangeBar({
  lower,
  predicted,
  upper,
  baselineY1,
}: ConformalRangeBarProps) {
  const candidates = [lower, predicted, upper];
  if (baselineY1 !== null && baselineY1 !== undefined) {
    candidates.push(baselineY1);
  }
  const rawMin = Math.min(...candidates);
  const rawMax = Math.max(...candidates);
  const padding = Math.max((rawMax - rawMin) * 0.15, 250);
  const min = Math.max(0, rawMin - padding);
  const max = rawMax + padding;
  const span = Math.max(max - min, 1);

  const toPct = (v: number) => Math.max(0, Math.min(100, ((v - min) / span) * 100));

  const lowPct = toPct(lower);
  const highPct = toPct(upper);
  const predPct = toPct(predicted);
  const basePct = baselineY1 !== null && baselineY1 !== undefined ? toPct(baselineY1) : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>Intervalle conforme à 90 % (kg/ha)</span>
        <span className="font-mono text-slate-500">
          [{formatNumber(lower, 0)} ; {formatNumber(upper, 0)}]
        </span>
      </div>

      <div className="relative h-8 flex items-center">
        {/* Axe de fond */}
        <div className="w-full h-2 rounded-full bg-slate-100 border border-slate-200" />

        {/* Bande conforme 90 % */}
        <div
          className="absolute h-3 rounded-full bg-emerald-200/90 border border-emerald-400"
          style={{
            left: `${lowPct}%`,
            width: `${Math.max(2, highPct - lowPct)}%`,
          }}
        />

        {/* Baseline y1 */}
        {basePct !== null && (
          <div
            className="absolute top-0 bottom-0 flex flex-col items-center justify-center -translate-x-1/2"
            style={{ left: `${basePct}%` }}
            title={`Baseline y1 : ${formatNumber(baselineY1, 1)} kg/ha`}
          >
            <div className="w-0.5 h-6 bg-slate-600" />
          </div>
        )}

        {/* Prévision XGBoost */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-emerald-700 border-2 border-white shadow"
          style={{ left: `${predPct}%` }}
          title={`Prévision XGBoost : ${formatNumber(predicted, 1)} kg/ha`}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-700 inline-block" />
          XGBoost : <strong className="tabular-nums">{formatNumber(predicted, 1)}</strong> kg/ha
        </span>
        {baselineY1 !== null && baselineY1 !== undefined && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-0.5 h-3 bg-slate-600 inline-block" />
            Baseline y1 : <strong className="tabular-nums">{formatNumber(baselineY1, 1)}</strong> kg/ha
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-sm bg-emerald-200 border border-emerald-400 inline-block" />
          Intervalle 90 %
        </span>
      </div>
    </div>
  );
}
