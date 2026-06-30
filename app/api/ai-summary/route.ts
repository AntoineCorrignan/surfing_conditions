import { NextResponse } from "next/server";
import { z } from "zod";
import { generateSurfSummary } from "@/lib/services/llm-summary";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, Spot, SpotCondition } from "@/types/domain";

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
  const { data: profileRow } = auth.user
    ? await supabase.from("profiles").select("surf_level, board_model").eq("id", auth.user.id).maybeSingle()
    : { data: null };
  const profile = profileRow as unknown as Pick<Profile, "surf_level" | "board_model"> | null;

  const result = await generateSurfSummary({
    spot,
    condition,
    score: condition?.condition_score ?? null,
    label: condition?.condition_label ?? "unknown",
    userLevel: profile?.surf_level ?? null,
    boardModel: profile?.board_model ?? null
  });

  await supabase.from("ai_summaries").insert({
    spot_id: body.spotId,
    user_id: auth.user?.id ?? null,
    forecast_time: condition?.forecast_time ?? null,
    summary: result.summary,
    model: result.model,
    input_snapshot: { spot, condition, userLevel: profile?.surf_level ?? null, boardModel: profile?.board_model ?? null }
  });

  return NextResponse.json(result);
}
