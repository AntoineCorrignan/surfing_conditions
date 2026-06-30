import { NextResponse } from "next/server";
import { z } from "zod";
import { generateSurfSummary } from "@/lib/services/llm-summary";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, Spot, SpotCondition } from "@/types/domain";

const SUMMARY_CACHE_TTL_MS = 30 * 60 * 1000;

const schema = z.object({
  spotId: z.string().uuid(),
  forecastTime: z.string().optional().nullable()
});

export async function POST(request: Request) {
  const body = schema.parse(await request.json());
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();

  const { data: spotRow, error: spotError } = await supabase.from("spots").select("*").eq("id", body.spotId).single();
  const spot = spotRow as unknown as Spot | null;
  if (spotError || !spot) return NextResponse.json({ error: "Spot not found" }, { status: 404 });

  const query = body.forecastTime
    ? supabase
        .from("spot_conditions")
        .select("*")
        .eq("spot_id", body.spotId)
        .eq("forecast_time", body.forecastTime)
        .limit(1)
    : supabase.from("spot_conditions").select("*").eq("spot_id", body.spotId).order("forecast_time", { ascending: false }).limit(1);
  const { data: conditions } = await query;
  const condition = ((conditions as unknown as SpotCondition[] | null)?.[0] ?? null);
  const tideTrend = condition ? await getTideTrend(supabase, body.spotId, condition) : "unknown";
  const { data: profileRow } = auth.user
    ? await supabase.from("profiles").select("surf_level, board_model").eq("id", auth.user.id).maybeSingle()
    : { data: null };
  const profile = profileRow as unknown as Pick<Profile, "surf_level" | "board_model"> | null;
  const userId = auth.user?.id ?? null;
  const forecastTime = condition?.forecast_time ?? null;
  const cachedSummary = await getCachedSummary(supabase, body.spotId, userId, forecastTime);

  if (cachedSummary) {
    return NextResponse.json({
      summary: cachedSummary.summary,
      model: cachedSummary.model,
      isFallback: false,
      isCached: true
    });
  }

  const result = await generateSurfSummary({
    spot,
    condition,
    score: condition?.condition_score ?? null,
    label: condition?.condition_label ?? "unknown",
    tideTrend,
    userLevel: profile?.surf_level ?? null,
    boardModel: profile?.board_model ?? null
  });

  await supabase.from("ai_summaries").insert({
    spot_id: body.spotId,
    user_id: userId,
    forecast_time: forecastTime,
    summary: result.summary,
    model: result.model,
    input_snapshot: { spot, condition, tideTrend, userLevel: profile?.surf_level ?? null, boardModel: profile?.board_model ?? null }
  });

  return NextResponse.json({ ...result, isCached: false });
}

async function getCachedSummary(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  spotId: string,
  userId: string | null,
  forecastTime: string | null
) {
  const cacheThreshold = new Date(Date.now() - SUMMARY_CACHE_TTL_MS).toISOString();
  let query = supabase
    .from("ai_summaries")
    .select("summary, model, created_at")
    .eq("spot_id", spotId)
    .gte("created_at", cacheThreshold)
    .order("created_at", { ascending: false })
    .limit(1);

  query = userId ? query.eq("user_id", userId) : query.is("user_id", null);
  query = forecastTime ? query.eq("forecast_time", forecastTime) : query.is("forecast_time", null);

  const { data } = await query.maybeSingle();
  return data;
}

async function getTideTrend(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  spotId: string,
  condition: SpotCondition
) {
  if (condition.tide_height_m == null) return "unknown" as const;

  const { data } = await supabase
    .from("spot_conditions")
    .select("forecast_time, tide_height_m")
    .eq("spot_id", spotId)
    .not("tide_height_m", "is", null)
    .order("forecast_time", { ascending: true })
    .limit(120);

  const rows = (data ?? []) as Pick<SpotCondition, "forecast_time" | "tide_height_m">[];
  const currentTime = new Date(condition.forecast_time).getTime();
  const currentIndex = rows.findIndex((row) => new Date(row.forecast_time).getTime() === currentTime);
  if (currentIndex === -1) return "unknown" as const;

  const before = rows[currentIndex - 1]?.tide_height_m;
  const after = rows[currentIndex + 1]?.tide_height_m;
  const reference = after ?? before;
  if (reference == null) return "unknown" as const;

  const delta = Number(reference) - Number(condition.tide_height_m);
  const normalizedDelta = after == null ? -delta : delta;
  if (Math.abs(normalizedDelta) < 0.05) return "stable" as const;
  return normalizedDelta > 0 ? "rising" as const : "falling" as const;
}
