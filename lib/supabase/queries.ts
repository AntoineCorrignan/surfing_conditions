import type { SpotCondition, SpotWithLatestCondition } from "@/types/domain";
import { createSupabaseServerClient } from "./server";

export async function getSpotsWithLatestConditions(): Promise<SpotWithLatestCondition[]> {
  const supabase = await createSupabaseServerClient();
  const { data: spots, error } = await supabase
    .from("spots")
    .select("*")
    .eq("is_active", true)
    .order("name");

  if (error) throw error;
  if (!spots?.length) return [];

  const { data: conditions, error: conditionError } = await supabase
    .from("spot_conditions")
    .select("*")
    .in(
      "spot_id",
      spots.map((spot) => spot.id)
    )
    .order("forecast_time", { ascending: false });

  if (conditionError) throw conditionError;

  const latestBySpot = new Map<string, SpotWithLatestCondition["latest_condition"]>();
  for (const condition of conditions ?? []) {
    const current = latestBySpot.get(condition.spot_id);
    latestBySpot.set(condition.spot_id, closestToNow(current, condition));
  }

  return spots.map((spot) => ({
    ...spot,
    latitude: Number(spot.latitude),
    longitude: Number(spot.longitude),
    latest_condition: latestBySpot.get(spot.id) ?? null
  }));
}

export async function getSpotBySlug(slug: string) {
  const supabase = await createSupabaseServerClient();
  const { data: spot, error } = await supabase
    .from("spots")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (error) return null;

  const forecastStart = startOfToday();
  const forecastEnd = addDays(forecastStart, 6);
  const { data: conditions } = await supabase
    .from("spot_conditions")
    .select("*")
    .eq("spot_id", spot.id)
    .gte("forecast_time", forecastStart.toISOString())
    .lt("forecast_time", forecastEnd.toISOString())
    .order("forecast_time", { ascending: true })
    .limit(144);

  return {
    ...spot,
    latitude: Number(spot.latitude),
    longitude: Number(spot.longitude),
    conditions: conditions ?? []
  };
}

function closestToNow(current: SpotCondition | null | undefined, candidate: SpotCondition) {
  if (!current) return candidate;

  const now = Date.now();
  const currentDistance = Math.abs(new Date(current.forecast_time).getTime() - now);
  const candidateDistance = Math.abs(new Date(candidate.forecast_time).getTime() - now);
  return candidateDistance < currentDistance ? candidate : current;
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
