import React from "react";
import { formatNumber } from "@/lib/formatters";

interface ShapImpactChartProps {
  values: Record<string, number>;
  maxItems?: number;
}

export function ShapImpactChart({ values, maxItems = 6 }: ShapImpactChartProps) {
  const entries = Object.entries(values)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, maxItems);

  if (entries.length === 0) return null;

  const maxAbs = Math.max(...entries.map(([, v]) => Math.abs(v)), 1);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span className="font-semibold text-slate-800">Principaux facteurs SHAP</span>
        <span className="text-[11px] text-slate-500">
          Contribution au rendement (kg/ha)
        </span>
      </div>
      <div className="space-y-1.5">
        {entries.map(([feature, val]) => {
          const widthPct = Math.max(2, (Math.abs(val) / maxAbs) * 50);
          const positive = val >= 0;
          return (
            <div key={feature} className="grid grid-cols-[140px_1fr_72px] items-center gap-2 text-xs">
              <span className="truncate font-mono text-[11px] text-slate-700" title={feature}>
                {feature}
              </span>
              <div className="relative h-4 bg-slate-100 rounded overflow-hidden">
                {/* Ligne centrale 0 */}
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300" />
                <div
                  className={`absolute top-1 bottom-1 rounded-sm ${
                    positive ? "bg-emerald-600" : "bg-red-500"
                  }`}
                  style={
                    positive
                      ? { left: "50%", width: `${widthPct}%` }
                      : { right: "50%", width: `${widthPct}%` }
                  }
                />
              </div>
              <span
                className={`text-right font-mono tabular-nums text-[11px] font-medium ${
                  positive ? "text-emerald-800" : "text-red-700"
                }`}
              >
                {positive ? `+${formatNumber(val, 1)}` : formatNumber(val, 1)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
