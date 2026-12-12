"use client";

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from "recharts";
import { CHART, tooltipStyle } from "@/lib/chartTheme";

export interface RadarSeries {
  key: string;
  name: string;
  color: string;
  values: Record<string, number | null>;
}

/** Category radar for one or more series (kinds or raters, at most one per palette slot). */
export default function RadarPanel({
  categories,
  series,
  height = 280,
}: {
  categories: Array<{ key: string; short: string }>;
  series: RadarSeries[];
  height?: number;
}) {
  const data = categories.map((c) => {
    const row: Record<string, string | number> = { category: c.short };
    for (const s of series) row[s.key] = s.values[c.key] ?? 0;
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke={CHART.grid} />
        <PolarAngleAxis dataKey="category" tick={{ fill: CHART.muted, fontSize: 12 }} />
        <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={false} axisLine={false} />
        {series.map((s) => (
          <Radar
            key={s.key}
            name={s.name}
            dataKey={s.key}
            stroke={s.color}
            strokeWidth={2}
            fill={s.color}
            fillOpacity={0.18}
            dot={{ r: 3, fill: s.color, stroke: CHART.surface, strokeWidth: 2 }}
          />
        ))}
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => v.toFixed(2).replace(".", ",")} />
        {series.length > 1 && (
          <Legend wrapperStyle={{ fontSize: 12, color: CHART.ink }} iconType="circle" />
        )}
      </RadarChart>
    </ResponsiveContainer>
  );
}
