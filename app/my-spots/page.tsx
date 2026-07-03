import Link from "next/link";
import { redirect } from "next/navigation";
import { ConditionBadge } from "@/components/condition-badge";
import { RemoveFavoriteButton } from "@/components/spots/remove-favorite-button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Spot, SpotCondition } from "@/types/domain";

export default async function MySpotsPage({ searchParams }: { searchParams: Promise<{ region?: string; quality?: string; level?: string }> }) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/auth/login");

  const { data: favorites } = await supabase
    .from("favorite_spots")
    .select("spot_id, spots(*)")
    .eq("user_id", auth.user.id);

  const spotRows = ((favorites ?? [])
    .map((favorite) => (Array.isArray(favorite.spots) ? favorite.spots[0] : favorite.spots))
    .filter(Boolean)) as Spot[];

  const { data: conditions } = spotRows.length
    ? await supabase.from("spot_conditions").select("*").in("spot_id", spotRows.map((spot) => spot.id)).order("forecast_time", { ascending: false })
    : { data: [] };

  const conditionRows = (conditions ?? []) as SpotCondition[];
  const latest = new Map<string, SpotCondition>();
  for (const condition of conditionRows) {
    latest.set(condition.spot_id, closestToNow(latest.get(condition.spot_id), condition));
  }

  const filtered = spotRows.filter((spot) => {
    const condition = latest.get(spot.id);
    return (!params.region || spot.region === params.region) &&
      (!params.level || spot.recommended_level === params.level) &&
      (!params.quality || (condition?.condition_label ?? "unknown") === params.quality);
  });

  const regions = Array.from(new Set(spotRows.map((spot) => spot.region).filter(Boolean)));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-black">Mon carnet de spots</h1>
      <form className="mt-6 grid gap-3 rounded-lg border border-ocean-100 bg-white/90 p-4 md:grid-cols-4">
        <select name="region" defaultValue={params.region ?? ""} className="rounded-md border border-ocean-100 px-3 py-2">
          <option value="">Toutes les régions</option>
          {regions.map((region) => <option key={region ?? ""} value={region ?? ""}>{region}</option>)}
        </select>
        <select name="level" defaultValue={params.level ?? ""} className="rounded-md border border-ocean-100 px-3 py-2">
          <option value="">Tous niveaux</option>
          <option value="beginner">Débutant</option>
          <option value="intermediate">Intermédiaire</option>
          <option value="advanced">Confirmé</option>
        </select>
        <select name="quality" defaultValue={params.quality ?? ""} className="rounded-md border border-ocean-100 px-3 py-2">
          <option value="">Toutes conditions</option>
          <option value="good">Bon</option>
          <option value="average">Moyen</option>
          <option value="bad">Mauvais</option>
          <option value="unknown">Indispo</option>
        </select>
        <button className="rounded-md bg-ocean-700 px-4 py-2 font-bold text-white">Filtrer</button>
      </form>
      <div className="mt-6 grid gap-3">
        {filtered.map((spot) => {
          const condition = latest.get(spot.id);
          return (
            <article key={spot.id} className="flex items-center justify-between rounded-lg border border-ocean-100 bg-white/90 p-4">
              <Link href={`/spots/${spot.slug}`} className="min-w-0 flex-1 rounded-md p-2 hover:bg-ocean-50">
                <h2 className="font-black">{spot.name}</h2>
                <p className="text-sm text-ocean-900/65">{spot.region} · {spot.recommended_level}</p>
              </Link>
              <div className="flex items-center gap-2">
                <ConditionBadge label={condition?.condition_label ?? "unknown"} />
                <RemoveFavoriteButton spotId={spot.id} userId={auth.user.id} />
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}

function closestToNow(current: SpotCondition | undefined, candidate: SpotCondition) {
  if (!current) return candidate;

  const now = Date.now();
  const currentDistance = Math.abs(new Date(current.forecast_time).getTime() - now);
  const candidateDistance = Math.abs(new Date(candidate.forecast_time).getTime() - now);
  return candidateDistance < currentDistance ? candidate : current;
}
