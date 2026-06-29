import type { ConditionLabel, Spot, SpotCondition, SurfLevel } from "@/types/domain";

type ScoreInput = {
  spot: Pick<
    Spot,
    | "ideal_wave_min_m"
    | "ideal_wave_max_m"
    | "ideal_swell_period_min_s"
    | "ideal_swell_period_max_s"
    | "ideal_swell_direction_min_deg"
    | "ideal_swell_direction_max_deg"
    | "ideal_wind_direction_min_deg"
    | "ideal_wind_direction_max_deg"
    | "ideal_wind_speed_max_kmh"
    | "recommended_level"
  >;
  condition: Partial<SpotCondition>;
  userLevel?: SurfLevel | null;
};

export type SurfScoreResult = {
  score: number | null;
  label: ConditionLabel;
  reasons: string[];
};

const levelRank: Record<SurfLevel, number> = { beginner: 1, intermediate: 2, advanced: 3 };

export function conditionLabelFromScore(score: number | null): ConditionLabel {
  if (score === null) return "unknown";
  if (score >= 70) return "good";
  if (score >= 45) return "average";
  return "bad";
}

function rangeScore(value: number | null | undefined, min?: number | null, max?: number | null) {
  if (value == null || min == null || max == null) return null;
  if (value >= min && value <= max) return 100;
  const distance = value < min ? min - value : value - max;
  const tolerance = Math.max((max - min) || 1, 1);
  return Math.max(0, 100 - (distance / tolerance) * 60);
}

function directionInRange(direction: number | null | undefined, min?: number | null, max?: number | null) {
  if (direction == null || min == null || max == null) return null;
  const normalized = ((direction % 360) + 360) % 360;
  if (min <= max) return normalized >= min && normalized <= max;
  return normalized >= min || normalized <= max;
}

function directionScore(direction: number | null | undefined, min?: number | null, max?: number | null) {
  const inRange = directionInRange(direction, min, max);
  if (inRange === null) return null;
  return inRange ? 100 : 45;
}

function windScore(condition: Partial<SpotCondition>, spot: ScoreInput["spot"]) {
  const maxWind = spot.ideal_wind_speed_max_kmh ?? 22;
  const speed = condition.wind_speed_kmh;
  const speedScore = speed == null ? null : Math.max(0, 100 - Math.max(0, speed - maxWind) * 5);
  const dirScore = directionScore(
    condition.wind_direction_deg,
    spot.ideal_wind_direction_min_deg,
    spot.ideal_wind_direction_max_deg
  );

  if (speedScore == null && dirScore == null) return null;
  return Math.round(((speedScore ?? 65) * 0.65) + ((dirScore ?? 65) * 0.35));
}

function levelScore(waveHeight: number | null | undefined, spotLevel: SurfLevel, userLevel?: SurfLevel | null) {
  if (!userLevel) return 75;
  const rankGap = levelRank[userLevel] - levelRank[spotLevel];
  let score = rankGap >= 0 ? 90 : 45;

  if (userLevel === "beginner" && waveHeight != null && waveHeight > 1.5) score -= 35;
  if (userLevel === "intermediate" && waveHeight != null && waveHeight > 2.4) score -= 20;
  if (userLevel === "advanced" && waveHeight != null && waveHeight >= 1.5) score += 10;

  return Math.max(0, Math.min(100, score));
}

export function calculateSurfConditionScore(input: ScoreInput): SurfScoreResult {
  const { spot, condition, userLevel } = input;
  const waveHeight = condition.swell_wave_height_m ?? condition.wave_height_m;
  const wavePeriod = condition.swell_wave_period_s ?? condition.wave_period_s;
  const waveDirection = condition.swell_wave_direction_deg ?? condition.wave_direction_deg;

  const wave = rangeScore(waveHeight, spot.ideal_wave_min_m, spot.ideal_wave_max_m);
  const period = rangeScore(wavePeriod, spot.ideal_swell_period_min_s, spot.ideal_swell_period_max_s);
  const swellDirection = directionScore(
    waveDirection,
    spot.ideal_swell_direction_min_deg,
    spot.ideal_swell_direction_max_deg
  );
  const wind = windScore(condition, spot);
  const tide = condition.tide_height_m == null ? null : 75;
  const level = levelScore(waveHeight, spot.recommended_level, userLevel);
  const coreKnown = [wave, period, wind].filter((value) => value != null).length;

  const parts = [
    { value: wave == null || swellDirection == null ? wave ?? swellDirection : wave * 0.7 + swellDirection * 0.3, weight: 0.35 },
    { value: period, weight: 0.2 },
    { value: wind, weight: 0.25 },
    { value: tide ?? 65, weight: 0.1 },
    { value: level, weight: 0.1 }
  ];

  const known = parts.filter((part) => part.value != null);
  if (coreKnown < 2) return { score: null, label: "unknown", reasons: ["Données insuffisantes."] };

  const weightTotal = known.reduce((sum, part) => sum + part.weight, 0);
  const score = Math.round(known.reduce((sum, part) => sum + Number(part.value) * part.weight, 0) / weightTotal);
  const reasons = [
    waveHeight == null ? "Hauteur de houle absente." : `Houle ${waveHeight.toFixed(1)} m.`,
    wavePeriod == null ? "Période absente." : `Période ${wavePeriod.toFixed(0)} s.`,
    condition.wind_speed_kmh == null ? "Vent absent." : `Vent ${condition.wind_speed_kmh.toFixed(0)} km/h.`
  ];

  return { score, label: conditionLabelFromScore(score), reasons };
}
