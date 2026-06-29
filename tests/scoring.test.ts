import { describe, expect, it } from "vitest";
import { calculateSurfConditionScore } from "@/lib/scoring";

const spot = {
  ideal_wave_min_m: 0.8,
  ideal_wave_max_m: 1.8,
  ideal_swell_period_min_s: 9,
  ideal_swell_period_max_s: 14,
  ideal_swell_direction_min_deg: 250,
  ideal_swell_direction_max_deg: 310,
  ideal_wind_direction_min_deg: 60,
  ideal_wind_direction_max_deg: 130,
  ideal_wind_speed_max_kmh: 18,
  recommended_level: "intermediate" as const
};

describe("calculateSurfConditionScore", () => {
  it("labels aligned clean conditions as good", () => {
    const result = calculateSurfConditionScore({
      spot,
      userLevel: "intermediate",
      condition: {
        swell_wave_height_m: 1.2,
        swell_wave_period_s: 11,
        swell_wave_direction_deg: 280,
        wind_speed_kmh: 10,
        wind_direction_deg: 90
      }
    });

    expect(result.label).toBe("good");
    expect(result.score).toBeGreaterThanOrEqual(70);
  });

  it("returns unknown when too many inputs are missing", () => {
    const result = calculateSurfConditionScore({ spot, condition: { wind_speed_kmh: 12 } });

    expect(result.label).toBe("unknown");
    expect(result.score).toBeNull();
  });
});
