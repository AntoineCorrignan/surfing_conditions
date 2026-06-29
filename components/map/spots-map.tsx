"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import maplibregl from "maplibre-gl";
import { Sparkles } from "lucide-react";
import type { SpotWithLatestCondition } from "@/types/domain";
import { ConditionBadge } from "@/components/condition-badge";

type Props = {
  spots: SpotWithLatestCondition[];
  center?: [number, number];
  zoom?: number;
  compact?: boolean;
  showSidebar?: boolean;
};

const colors = {
  good: "#10b981",
  average: "#f59e0b",
  bad: "#f43f5e",
  unknown: "#94a3b8"
};

export function SpotsMap({ spots, center = [-1.65, 45.2], zoom = 5, compact = false, showSidebar = false }: Props) {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [summary, setSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://demotiles.maplibre.org/style.json",
      center,
      zoom
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [center, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markers = spots.map((spot) => {
      const label = spot.latest_condition?.condition_label ?? "unknown";
      const element = document.createElement("button");
      element.type = "button";
      element.title = spot.name;
      element.className = "h-5 w-5 rounded-full border-2 border-white shadow-lg";
      element.style.background = colors[label];

      const condition = spot.latest_condition;
      const popupNode = document.createElement("div");
      popupNode.className = "w-72 p-4 text-sm";
      popupNode.innerHTML = `
        <div class="mb-2 flex items-start justify-between gap-3">
          <div>
            <div class="font-bold text-ocean-900">${spot.name}</div>
            <div class="text-xs text-slate-500">${spot.region ?? ""} ${spot.country ?? ""}</div>
          </div>
          <div class="rounded-full px-2 py-1 text-xs font-bold text-white" style="background:${colors[label]}">${label}</div>
        </div>
        <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          <dt>Niveau</dt><dd class="font-semibold">${spot.recommended_level}</dd>
          <dt>Houle</dt><dd class="font-semibold">${format(condition?.swell_wave_height_m ?? condition?.wave_height_m, "m")}</dd>
          <dt>Période</dt><dd class="font-semibold">${format(condition?.swell_wave_period_s ?? condition?.wave_period_s, "s")}</dd>
          <dt>Direction</dt><dd class="font-semibold">${format(condition?.swell_wave_direction_deg ?? condition?.wave_direction_deg, "°")}</dd>
          <dt>Vent</dt><dd class="font-semibold">${format(condition?.wind_speed_kmh, "km/h")}</dd>
          <dt>Vent dir.</dt><dd class="font-semibold">${format(condition?.wind_direction_deg, "°")}</dd>
          <dt>Marée</dt><dd class="font-semibold">${format(condition?.tide_height_m, "m")}</dd>
          <dt>Temp.</dt><dd class="font-semibold">${format(condition?.air_temperature_c, "°C")}</dd>
          <dt>Score</dt><dd class="font-semibold">${condition?.condition_score ?? "n/a"}</dd>
        </dl>
        <div class="mt-3 flex gap-2">
          <a class="rounded-md bg-ocean-700 px-3 py-2 text-xs font-bold text-white" href="/spots/${spot.slug}">Voir le détail</a>
          ${showSidebar ? `<button class="summary-button rounded-md border border-ocean-100 px-3 py-2 text-xs font-bold" data-spot-id="${spot.id}">Résumé IA</button>` : ""}
        </div>
      `;

      popupNode.querySelector(".summary-button")?.addEventListener("click", async () => {
        setSummary("Génération en cours...");
        const response = await fetch("/api/ai-summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ spotId: spot.id })
        });
        const payload = await response.json();
        setSummary(payload.summary ?? "Impossible de générer le résumé.");
      });

      return new maplibregl.Marker({ element })
        .setLngLat([spot.longitude, spot.latitude])
        .setPopup(new maplibregl.Popup({ offset: 16 }).setDOMContent(popupNode))
        .addTo(map);
    });

    return () => markers.forEach((marker) => marker.remove());
  }, [showSidebar, spots]);

  return (
    <div className={showSidebar && !compact ? "grid gap-4 lg:grid-cols-[1fr_22rem]" : "grid gap-4"}>
      <div ref={containerRef} className={compact ? "h-80 rounded-lg" : "h-[34rem] rounded-lg"} />
      {showSidebar && !compact && (
        <aside className="rounded-lg border border-ocean-100 bg-white/90 p-4">
          <h2 className="text-lg font-black">Spots suivis</h2>
          <div className="mt-3 space-y-2">
            {spots.map((spot) => (
              <Link key={spot.id} href={`/spots/${spot.slug}`} className="flex items-center justify-between rounded-md p-2 hover:bg-ocean-50">
                <span className="font-semibold">{spot.name}</span>
                <ConditionBadge label={spot.latest_condition?.condition_label ?? "unknown"} />
              </Link>
            ))}
          </div>
          {summary && (
            <div className="mt-4 rounded-md bg-ocean-50 p-3 text-sm whitespace-pre-line">
              <Sparkles className="mb-2 h-4 w-4 text-ocean-700" />
              {summary}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}

function format(value: number | null | undefined, unit: string) {
  return value == null || Number.isNaN(value) ? "n/a" : `${Number(value).toFixed(unit === "°" ? 0 : 1)} ${unit}`;
}
