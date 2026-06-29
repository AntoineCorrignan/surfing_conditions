import { notFound } from "next/navigation";
import { SpotsMap } from "@/components/map/spots-map";
import { ConditionBadge } from "@/components/condition-badge";
import { FavoriteButton } from "@/components/spots/favorite-button";
import { SpotForecastPanel } from "@/components/spots/spot-forecast-panel";
import { getSpotBySlug } from "@/lib/supabase/queries";
import type { SpotCondition } from "@/types/domain";

export default async function SpotPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const spot = await getSpotBySlug(slug);
  if (!spot) notFound();

  const conditions = spot.conditions as SpotCondition[];
  const latest = getClosestCondition(conditions);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section>
          <p className="text-sm font-bold uppercase text-ocean-700">{spot.region} · {spot.country}</p>
          <h1 className="mt-2 text-4xl font-black text-ocean-900">{spot.name}</h1>
          <p className="mt-3 max-w-3xl text-ocean-900/75">{spot.description}</p>
        </section>
        <aside className="rounded-lg border border-ocean-100 bg-white/90 p-4">
          <div className="flex items-center justify-between">
            <span className="font-bold">Statut actuel</span>
            <ConditionBadge label={latest?.condition_label ?? "unknown"} />
          </div>
          <p className="mt-3 text-3xl font-black">{latest?.condition_score ?? "n/a"}<span className="text-base font-bold">/100</span></p>
          <div className="mt-4 grid gap-2">
            <FavoriteButton spotId={spot.id} />
          </div>
        </aside>
      </div>

      <section className="mt-8">
        <SpotsMap
          compact
          spots={[{ ...spot, latest_condition: latest }]}
          center={[spot.longitude, spot.latitude]}
          zoom={10}
        />
      </section>

      <SpotForecastPanel spotId={spot.id} conditions={conditions} />

      <section className="mt-8 rounded-lg border border-ocean-100 bg-white/90 p-5">
        <h2 className="text-xl font-black">Analyse des conditions</h2>
        <p className="mt-3 text-ocean-900/75">
          Le score combine houle, période, direction, vent, marée disponible et adéquation au niveau. Les données absentes abaissent la confiance et peuvent produire un statut indisponible.
        </p>
      </section>
    </main>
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
