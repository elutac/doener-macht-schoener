"use client";

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ScatterChart,
  Scatter,
  ZAxis,
  LineChart,
  Line,
  Cell,
} from "recharts";
import { CHART } from "@/lib/chartTheme";
import { scoreColor } from "@/lib/scoring";

const USER_COLORS = [CHART.elias, CHART.johanna, CHART.gold];

const tooltipStyle = {
  background: CHART.surface,
  border: `1px solid ${CHART.axis}`,
  borderRadius: 8,
  color: CHART.ink,
  fontSize: 12,
};

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-doener-border bg-doener-card p-4">
      <h3 className="mb-3 font-semibold text-doener-cream">{title}</h3>
      {children}
    </div>
  );
}

export default function DashboardCharts({
  radarAll,
  userRadar,
  userNames,
  ranking,
  scatter,
  timeline,
}: {
  radarAll: Array<{ category: string; normal: number; veggie: number }>;
  userRadar: Array<Record<string, number | string>>;
  userNames: string[];
  ranking: Array<{ name: string; overall: number }>;
  scatter: Array<{ name: string; price: number; overall: number }>;
  timeline: Array<{ date: string; overall: number }>;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Radar: normal vs veggie per category */}
      <Panel title="Kategorien: Normal vs Veggie">
        <ResponsiveContainer width="100%" height={300}>
          <RadarChart data={radarAll} outerRadius="70%">
            <PolarGrid stroke={CHART.grid} />
            <PolarAngleAxis dataKey="category" tick={{ fill: CHART.muted, fontSize: 12 }} />
            <PolarRadiusAxis domain={[0, 5]} tick={{ fill: CHART.muted, fontSize: 10 }} axisLine={false} />
            <Radar name="Normal 🥩" dataKey="normal" stroke={CHART.normal} fill={CHART.normal} fillOpacity={0.25} />
            <Radar name="Veggie 🥬" dataKey="veggie" stroke={CHART.veggie} fill={CHART.veggie} fillOpacity={0.25} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Tooltip contentStyle={tooltipStyle} />
          </RadarChart>
        </ResponsiveContainer>
      </Panel>

      {/* Radar: Elias vs Johanna per category */}
      <Panel title="Bewerter im Vergleich">
        <ResponsiveContainer width="100%" height={300}>
          <RadarChart data={userRadar} outerRadius="70%">
            <PolarGrid stroke={CHART.grid} />
            <PolarAngleAxis dataKey="category" tick={{ fill: CHART.muted, fontSize: 12 }} />
            <PolarRadiusAxis domain={[0, 5]} tick={{ fill: CHART.muted, fontSize: 10 }} axisLine={false} />
            {userNames.map((name, i) => (
              <Radar
                key={name}
                name={name}
                dataKey={name}
                stroke={USER_COLORS[i % USER_COLORS.length]}
                fill={USER_COLORS[i % USER_COLORS.length]}
                fillOpacity={0.2}
              />
            ))}
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Tooltip contentStyle={tooltipStyle} />
          </RadarChart>
        </ResponsiveContainer>
      </Panel>

      {/* Bar: ranking by overall (color encodes score, direct labels via axis) */}
      <Panel title="Rangliste (Gesamt)">
        <ResponsiveContainer width="100%" height={Math.max(200, ranking.length * 34)}>
          <BarChart data={ranking} layout="vertical" margin={{ left: 8, right: 24 }}>
            <CartesianGrid horizontal={false} stroke={CHART.grid} />
            <XAxis type="number" domain={[0, 5]} tick={{ fill: CHART.muted, fontSize: 11 }} />
            <YAxis
              type="category"
              dataKey="name"
              width={110}
              tick={{ fill: CHART.ink, fontSize: 12 }}
            />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#ffffff08" }} />
            <Bar dataKey="overall" radius={[0, 4, 4, 0]} label={{ position: "right", fill: CHART.ink, fontSize: 11 }}>
              {ranking.map((r) => (
                <Cell key={r.name} fill={scoreColor(r.overall)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      {/* Scatter: price vs overall (value-for-money quadrant) */}
      <Panel title="Preis vs. Bewertung">
        <ResponsiveContainer width="100%" height={300}>
          <ScatterChart margin={{ left: 4, bottom: 12 }}>
            <CartesianGrid stroke={CHART.grid} />
            <XAxis
              type="number"
              dataKey="price"
              name="Preis"
              unit=" €"
              tick={{ fill: CHART.muted, fontSize: 11 }}
              label={{ value: "Preis (€)", position: "bottom", fill: CHART.muted, fontSize: 11 }}
            />
            <YAxis
              type="number"
              dataKey="overall"
              name="Gesamt"
              domain={[0, 5]}
              tick={{ fill: CHART.muted, fontSize: 11 }}
            />
            <ZAxis range={[80, 80]} />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ strokeDasharray: "3 3", stroke: CHART.axis }}
              formatter={(v: number, n: string) => [n === "Preis" ? `${v} €` : v, n]}
            />
            <Scatter data={scatter} fill={CHART.gold} />
          </ScatterChart>
        </ResponsiveContainer>
      </Panel>

      {/* Timeline: ratings over time */}
      <Panel title="Bewertungen über Zeit">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={timeline} margin={{ left: 4, right: 12 }}>
            <CartesianGrid stroke={CHART.grid} />
            <XAxis dataKey="date" tick={{ fill: CHART.muted, fontSize: 11 }} />
            <YAxis domain={[0, 5]} tick={{ fill: CHART.muted, fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} />
            <Line
              type="monotone"
              dataKey="overall"
              name="Gesamt"
              stroke={CHART.gold}
              strokeWidth={2}
              dot={{ r: 4, fill: CHART.gold }}
            />
          </LineChart>
        </ResponsiveContainer>
      </Panel>
    </div>
  );
}
