"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
  LabelList,
} from "recharts";
import { CHART, tooltipStyle } from "@/lib/chartTheme";
import RadarPanel, { type RadarSeries } from "@/components/charts/RadarPanel";

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="font-display font-semibold">{title}</h3>
      {hint && <p className="mb-3 text-xs text-ink/45">{hint}</p>}
      {!hint && <div className="mb-3" />}
      {children}
    </div>
  );
}

const axisTick = { fill: CHART.muted, fontSize: 11 };
const fmt = (v: number) => v.toFixed(2).replace(".", ",");

export default function DashboardCharts({
  categories,
  kindSeries,
  userSeries,
  userSeriesLimited = false,
  cityBars,
  scatter,
  monthly,
}: {
  categories: Array<{ key: string; short: string }>;
  kindSeries: RadarSeries[];
  userSeries: RadarSeries[];
  userSeriesLimited?: boolean;
  cityBars: Array<{ name: string; score: number; shops: number }>;
  scatter: Array<{ name: string; price: number; overall: number }>;
  monthly: Array<{ month: string; count: number }>;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {kindSeries.length > 0 && (
        <Panel title="Fleisch vs. Veggie" hint="Ø pro Kategorie">
          <RadarPanel categories={categories} series={kindSeries} />
        </Panel>
      )}
      {userSeries.length > 0 && (
        <Panel title="Bewerter im Vergleich" hint={userSeriesLimited ? `Wer ist strenger? · die ${userSeries.length} aktivsten` : "Wer ist strenger?"}>
          <RadarPanel categories={categories} series={userSeries} />
        </Panel>
      )}

      {cityBars.length > 1 && (
        <Panel title="Städte im Vergleich" hint="Ø Score der bewerteten Läden">
          <ResponsiveContainer width="100%" height={Math.max(160, cityBars.length * 40)}>
            <BarChart data={cityBars} layout="vertical" margin={{ left: 0, right: 40 }} barCategoryGap={8}>
              <CartesianGrid horizontal={false} stroke={CHART.grid} />
              <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={100} tick={{ fill: CHART.ink, fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "#ffffff08" }}
                formatter={(v: number, _n, p) => [`${fmt(v)} (${p.payload.shops} Läden)`, "Ø Score"]}
              />
              <Bar dataKey="score" fill={CHART.gold} radius={[0, 4, 4, 0]} maxBarSize={22}>
                <LabelList dataKey="score" position="right" formatter={(v: number) => fmt(v)} fill={CHART.ink} fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      )}

      {scatter.length > 1 && (
        <Panel title="Preis vs. Bewertung" hint="Oben links = Geheimtipp: günstig und gut">
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart margin={{ left: -10, right: 10, bottom: 10 }}>
              <CartesianGrid stroke={CHART.grid} />
              <XAxis
                type="number"
                dataKey="price"
                name="Preis"
                tick={axisTick}
                domain={[Math.floor(Math.min(...scatter.map((d) => d.price))), Math.ceil(Math.max(...scatter.map((d) => d.price)))]}
                allowDecimals={false}
                tickFormatter={(v: number) => `${v} €`}
              />
              <YAxis type="number" dataKey="overall" name="Score" domain={[1, 5]} tick={axisTick} />
              <ZAxis range={[90, 90]} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ strokeDasharray: "3 3", stroke: CHART.axis }}
                content={({ payload }) => {
                  const d = payload?.[0]?.payload as { name: string; price: number; overall: number } | undefined;
                  if (!d) return null;
                  return (
                    <div style={tooltipStyle} className="px-3 py-2">
                      <div className="font-semibold">{d.name}</div>
                      <div className="text-ink/60">{fmt(d.price)} € · {fmt(d.overall)} ⭐</div>
                    </div>
                  );
                }}
              />
              <Scatter data={scatter} fill={CHART.gold} stroke={CHART.surface} strokeWidth={2} />
            </ScatterChart>
          </ResponsiveContainer>
        </Panel>
      )}

      {monthly.length > 0 && (
        <Panel title="Döner pro Monat" hint="Anzahl Bewertungen nach Besuchsdatum">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={monthly} margin={{ left: -20, right: 8 }}>
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="month" tick={axisTick} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#ffffff08" }} formatter={(v: number) => [v, "Bewertungen"]} />
              <Bar dataKey="count" fill={CHART.gold} radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      )}
    </div>
  );
}
