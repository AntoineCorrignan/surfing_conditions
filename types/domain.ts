export type SurfLevel = "beginner" | "intermediate" | "advanced";
export type ConditionLabel = "good" | "average" | "bad" | "unknown";

export type Profile = {
  id: string;
  pseudo: string;
  email: string;
  surf_level: SurfLevel;
  board_model: string | null;
  home_city: string | null;
  role: "user" | "admin";
  created_at: string;
  updated_at: string;
};

export type Spot = {
  id: string;
  name: string;
  slug: string;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: number;
  longitude: number;
  description: string | null;
  spot_type: string | null;
  bottom_type: string | null;
  beach_orientation_deg: number | null;
  recommended_level: SurfLevel;
  ideal_wave_min_m: number | null;
  ideal_wave_max_m: number | null;
  ideal_swell_period_min_s: number | null;
  ideal_swell_period_max_s: number | null;
  ideal_swell_direction_min_deg: number | null;
  ideal_swell_direction_max_deg: number | null;
  ideal_wind_direction_min_deg: number | null;
  ideal_wind_direction_max_deg: number | null;
  ideal_wind_speed_max_kmh: number | null;
  ideal_tide: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type SpotCondition = {
  id: string;
  spot_id: string;
  forecast_time: string;
  wave_height_m: number | null;
  wave_direction_deg: number | null;
  wave_period_s: number | null;
  swell_wave_height_m: number | null;
  swell_wave_direction_deg: number | null;
  swell_wave_period_s: number | null;
  wind_speed_kmh: number | null;
  wind_direction_deg: number | null;
  wind_gusts_kmh: number | null;
  tide_height_m: number | null;
  ocean_current_velocity: number | null;
  ocean_current_direction_deg: number | null;
  sea_surface_temperature_c: number | null;
  air_temperature_c: number | null;
  weather_code: number | null;
  condition_score: number | null;
  condition_label: ConditionLabel;
  raw_payload: unknown | null;
  created_at: string;
};

export type SpotWithLatestCondition = Spot & {
  latest_condition: SpotCondition | null;
  is_favorite?: boolean;
};
