import { calculateSurfConditionScore } from "@/lib/scoring";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { fetchOpenMeteoForecast } from "./open-meteo";

export async function syncSurfConditions() {
  const supabase = createSupabaseAdminClient();
  const { data: spots, error } = await supabase.from("spots").select("*").eq("is_active", true);

  if (error) throw error;

  const failures: Array<{ spot: string; message: string }> = [];
  let inserted = 0;

  for (const spot of spots ?? []) {
    try {
      const rows = await fetchOpenMeteoForecast({
        latitude: Number(spot.latitude),
        longitude: Number(spot.longitude)
      });

      const scoredRows = rows.map((row) => {
        const result = calculateSurfConditionScore({ spot, condition: row });
        return {
          ...row,
          spot_id: spot.id,
          condition_score: result.score,
          condition_label: result.label
        };
      });

      const { error: upsertError } = await supabase
        .from("spot_conditions")
        .upsert(scoredRows, { onConflict: "spot_id,forecast_time" });

      if (upsertError) throw upsertError;
      inserted += scoredRows.length;
    } catch (error) {
      failures.push({ spot: spot.slug, message: error instanceof Error ? error.message : "Unknown error" });
    }
  }

  const status = failures.length === 0 ? "success" : inserted > 0 ? "partial" : "error";
  await supabase.from("sync_logs").insert({
    job_name: "syncSurfConditions",
    status,
    message: `${inserted} forecasts upserted, ${failures.length} spot failures.`,
    metadata: { failures }
  });

  return { status, inserted, failures };
}
