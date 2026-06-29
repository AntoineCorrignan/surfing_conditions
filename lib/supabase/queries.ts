import type { SpotWithLatestCondition } from "@/types/domain";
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
    if (!latestBySpot.has(condition.spot_id)) latestBySpot.set(condition.spot_id, condition);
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

  const { data: conditions } = await supabase
    .from("spot_conditions")
    .select("*")
    .eq("spot_id", spot.id)
    .order("forecast_time", { ascending: true })
    .limit(120);

  return {
    ...spot,
    latitude: Number(spot.latitude),
    longitude: Number(spot.longitude),
    conditions: conditions ?? []
  };
}
