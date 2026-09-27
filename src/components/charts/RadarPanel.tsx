"use client";

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { CATEGORIES } from "@/lib/scoring";
import { CHART } from "@/lib/chartTheme";

interface RadarPanelProps {
  normal: Record<string, number | null>;
  veggie: Record<string, number | null>;
  hasNormal: boolean;
  hasVeggie: boolean;
}

export default function RadarPanel({
  normal,
  veggie,
  hasNormal,
  hasVeggie,
}: RadarPanelProps) {
  const data = CATEGORIES.map((c) => ({
    category: c.label,
    normal: normal[c.key] ?? 0,
    veggie: veggie[c.key] ?? 0,
  }));

  return (
    <div className="rounded-xl border border-doener-border bg-doener-card p-4">
      <h3 className="mb-2 font-semibold text-doener-cream">Kategorien</h3>
      <ResponsiveContainer width="100%" height={300}>
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke={CHART.grid} />
          <PolarAngleAxis
            dataKey="category"
            tick={{ fill: CHART.muted, fontSize: 12 }}
          />
          <PolarRadiusAxis
            domain={[0, 5]}
            tick={{ fill: CHART.muted, fontSize: 10 }}
            axisLine={false}
          />
          {hasNormal && (
            <Radar
              name="Normal 🥩"
              dataKey="normal"
              stroke={CHART.normal}
              fill={CHART.normal}
              fillOpacity={0.25}
            />
          )}
          {hasVeggie && (
            <Radar
              name="Veggie 🥬"
              dataKey="veggie"
              stroke={CHART.veggie}
              fill={CHART.veggie}
              fillOpacity={0.25}
            />
          )}
          <Legend wrapperStyle={{ fontSize: 12, color: CHART.ink }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
