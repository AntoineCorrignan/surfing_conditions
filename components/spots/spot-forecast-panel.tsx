"use client";

import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { ConditionBadge } from "@/components/condition-badge";
import { SummaryButton } from "@/components/spots/summary-button";
import { ForecastCharts } from "@/components/spots/forecast-charts";
import type { SpotCondition } from "@/types/domain";

type Props = {
  spotId: string;
  conditions: SpotCondition[];
};

export function SpotForecastPanel({ spotId, conditions }: Props) {
  const orderedConditions = useMemo(
    () => [...conditions].sort((a, b) => new Date(a.forecast_time).getTime() - new Date(b.forecast_time).getTime()),
    [conditions]
  );
  const now = useMemo(() => new Date(), []);
  const futureConditions = useMemo(() => {
    const start = startOfToday(now).getTime();
    const end = addDays(startOfToday(now), 6).getTime();
    return orderedConditions.filter((condition) => {
      const time = new Date(condition.forecast_time).getTime();
      return time >= start && time < end;
    });
  }, [now, orderedConditions]);
  const defaultCondition = useMemo(() => getClosestCondition(futureConditions), [futureConditions]);
  const slotOffset = useMemo(() => new Date(defaultCondition?.forecast_time ?? now).getHours() % 3, [defaultCondition, now]);
  const [selectedDay, setSelectedDay] = useState(() => dayKey(defaultCondition?.forecast_time ?? futureConditions[0]?.forecast_time));
  const [selectedSlot, setSelectedSlot] = useState(() => slotKey(defaultCondition?.forecast_time ?? futureConditions[0]?.forecast_time));

  const days = useMemo(() => unique(futureConditions.map((condition) => dayKey(condition.forecast_time))).slice(0, 6), [futureConditions]);
  const dayConditions = useMemo(
    () => futureConditions.filter((condition) => dayKey(condition.forecast_time) === selectedDay),
    [futureConditions, selectedDay]
  );
  const slots = useMemo(
    () =>
      unique(
        dayConditions
          .filter((condition) => new Date(condition.forecast_time).getHours() % 3 === slotOffset)
          .map((condition) => slotKey(condition.forecast_time))
      ),
    [dayConditions, slotOffset]
  );
  const selectedCondition = useMemo(
    () => dayConditions.find((condition) => slotKey(condition.forecast_time) === selectedSlot) ?? dayConditions[0] ?? defaultCondition ?? null,
    [dayConditions, defaultCondition, selectedSlot]
  );

  function selectDay(day: string) {
    setSelectedDay(day);
    const firstSlot = futureConditions.find(
      (condition) => dayKey(condition.forecast_time) === day && new Date(condition.forecast_time).getHours() % 3 === slotOffset
    );
    setSelectedSlot(slotKey(firstSlot?.forecast_time));
  }

  if (!orderedConditions.length) {
    return (
      <section className="mt-8 rounded-lg border border-ocean-100 bg-white/90 p-5">
        <h2 className="text-xl font-black">Prévisions</h2>
        <p className="mt-2 text-sm text-ocean-900/70">Aucune donnée météo-marine n’est disponible pour ce spot.</p>
      </section>
    );
  }

  return (
    <>
      <section className="mt-8 rounded-lg border border-ocean-100 bg-white/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black">
              <CalendarDays className="h-5 w-5 text-ocean-700" />
              Prévisions par créneau
            </h2>
            <p className="mt-1 text-sm text-ocean-900/65">Choisis une journée parmi les 5 prochains jours, puis un créneau de 3h.</p>
          </div>
          {selectedCondition && <ConditionBadge label={selectedCondition.condition_label ?? "unknown"} />}
        </div>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
          {days.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => selectDay(day)}
              className={`min-w-28 rounded-md border px-3 py-2 text-sm font-bold transition ${
                selectedDay === day ? "border-ocean-700 bg-ocean-700 text-white" : "border-ocean-100 bg-white hover:bg-ocean-50"
              }`}
            >
              {formatDay(day)}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-sm font-bold text-ocean-900">
          Créneau horaire
          <select
            value={selectedSlot}
            onChange={(event) => setSelectedSlot(event.target.value)}
            className="mt-2 h-10 w-full rounded-md border border-ocean-100 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-ocean-500 md:max-w-xs"
          >
            {slots.map((slot) => (
              <option key={slot} value={slot}>
                {formatSlot(slot)}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-6 grid gap-4 md:grid-cols-5">
          <Metric label="Score" value={selectedCondition?.condition_score == null ? "n/a" : `${selectedCondition.condition_score}/100`} />
          <Metric label="Houle" value={formatMetric(selectedCondition?.swell_wave_height_m ?? selectedCondition?.wave_height_m, "m")} />
          <Metric label="Période" value={formatMetric(selectedCondition?.swell_wave_period_s ?? selectedCondition?.wave_period_s, "s")} />
          <Metric label="Vent" value={formatMetric(selectedCondition?.wind_speed_kmh, "km/h")} />
          <Metric label="Marée" value={formatMetric(selectedCondition?.tide_height_m, "m")} />
        </div>
      </section>

      <section className="mt-8 rounded-lg border border-ocean-100 bg-white/90 p-5">
        <h2 className="text-xl font-black">Résumé IA</h2>
        <p className="mt-2 text-sm text-ocean-900/65">
          Résumé généré pour le créneau sélectionné : {selectedCondition ? formatDateTime(selectedCondition.forecast_time) : "n/a"}.
        </p>
        <div className="mt-4">
          <SummaryButton spotId={spotId} forecastTime={selectedCondition?.forecast_time ?? null} />
        </div>
      </section>

      <section className="mt-8">
        <ForecastCharts conditions={dayConditions} />
      </section>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-bold text-ocean-700">{label}</p>
      <p className="mt-1 text-2xl font-black">{value}</p>
    </div>
  );
}

function getClosestCondition(conditions: SpotCondition[]) {
  const now = Date.now();
  return conditions.reduce<SpotCondition | null>((closest, condition) => {
    if (!closest) return condition;
    const currentDistance = Math.abs(new Date(condition.forecast_time).getTime() - now);
    const closestDistance = Math.abs(new Date(closest.forecast_time).getTime() - now);
    return currentDistance < closestDistance ? condition : closest;
  }, null);
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function dayKey(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function slotKey(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const hour = Math.floor(date.getHours() / 3) * 3;
  return `${dayKey(value)}T${String(hour).padStart(2, "0")}:00`;
}

function formatDay(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" });
}

function formatSlot(slot: string) {
  const hour = Number(slot.slice(11, 13));
  const endHour = (hour + 3) % 24;
  return `${String(hour).padStart(2, "0")}h-${String(endHour).padStart(2, "0")}h`;
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("fr-FR", { weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" });
}

function formatMetric(value: number | null | undefined, unit: string) {
  return value == null ? "n/a" : `${Number(value).toFixed(unit === "km/h" ? 0 : 1)} ${unit}`;
}

function startOfToday(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
