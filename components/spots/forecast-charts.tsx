"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SpotCondition } from "@/types/domain";

export function ForecastCharts({ conditions }: { conditions: SpotCondition[] }) {
  const data = conditions.map((condition) => ({
    time: new Date(condition.forecast_time).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit" }),
    wave: condition.swell_wave_height_m ?? condition.wave_height_m,
    period: condition.swell_wave_period_s ?? condition.wave_period_s,
    wind: condition.wind_speed_kmh,
    tide: condition.tide_height_m
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Chart title="Hauteur de houle" dataKey="wave" data={data} color="#18aeba" unit="m" />
      <Chart title="Période de houle" dataKey="period" data={data} color="#0b6f78" unit="s" />
      <Chart title="Vitesse du vent" dataKey="wind" data={data} color="#ef6f61" unit="km/h" />
      <Chart title="Marée / niveau d’eau" dataKey="tide" data={data} color="#64748b" unit="m" />
    </div>
  );
}

function Chart({ title, data, dataKey, color, unit }: { title: string; data: unknown[]; dataKey: string; color: string; unit: string }) {
  return (
    <section className="rounded-lg border border-ocean-100 bg-white/90 p-4">
      <h3 className="mb-3 font-bold">{title}</h3>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={22} />
            <YAxis tick={{ fontSize: 11 }} width={38} />
            <Tooltip formatter={(value) => [`${value ?? "n/a"} ${unit}`, title]} />
            <Line dot={false} type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
