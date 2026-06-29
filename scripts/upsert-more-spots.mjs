import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const spots = [
  {
    name: "Batz-sur-Mer Plage Valentin",
    slug: "batz-sur-mer-plage-valentin",
    country: "France",
    region: "Loire-Atlantique",
    city: "Batz-sur-Mer",
    latitude: 47.2779,
    longitude: -2.4946,
    description: "Grande plage exposee de la presqu ile guerandaise, sensible a la houle d ouest.",
    spot_type: "beach break",
    bottom_type: "sand/rock",
    beach_orientation_deg: 235,
    recommended_level: "intermediate",
    ideal_wave_min_m: 0.6,
    ideal_wave_max_m: 1.8,
    ideal_swell_period_min_s: 8,
    ideal_swell_period_max_s: 14,
    ideal_swell_direction_min_deg: 230,
    ideal_swell_direction_max_deg: 300,
    ideal_wind_direction_min_deg: 45,
    ideal_wind_direction_max_deg: 125,
    ideal_wind_speed_max_kmh: 22,
    ideal_tide: "mid",
    is_active: true
  },
  {
    name: "Pornichet",
    slug: "pornichet",
    country: "France",
    region: "Loire-Atlantique",
    city: "Pornichet",
    latitude: 47.2589,
    longitude: -2.3445,
    description: "Spot de baie plus abrite, interessant quand la houle rentre suffisamment.",
    spot_type: "beach break",
    bottom_type: "sand",
    beach_orientation_deg: 205,
    recommended_level: "beginner",
    ideal_wave_min_m: 0.4,
    ideal_wave_max_m: 1.3,
    ideal_swell_period_min_s: 7,
    ideal_swell_period_max_s: 12,
    ideal_swell_direction_min_deg: 220,
    ideal_swell_direction_max_deg: 290,
    ideal_wind_direction_min_deg: 30,
    ideal_wind_direction_max_deg: 110,
    ideal_wind_speed_max_kmh: 18,
    ideal_tide: "mid-high",
    is_active: true
  },
  {
    name: "Saint-Gilles-Croix-de-Vie",
    slug: "saint-gilles-croix-de-vie",
    country: "France",
    region: "Vendee",
    city: "Saint-Gilles-Croix-de-Vie",
    latitude: 46.6917,
    longitude: -1.9481,
    description: "Grande plage vendeenne accessible avec plusieurs pics selon les bancs de sable.",
    spot_type: "beach break",
    bottom_type: "sand",
    beach_orientation_deg: 250,
    recommended_level: "intermediate",
    ideal_wave_min_m: 0.6,
    ideal_wave_max_m: 1.8,
    ideal_swell_period_min_s: 8,
    ideal_swell_period_max_s: 14,
    ideal_swell_direction_min_deg: 240,
    ideal_swell_direction_max_deg: 300,
    ideal_wind_direction_min_deg: 45,
    ideal_wind_direction_max_deg: 120,
    ideal_wind_speed_max_kmh: 22,
    ideal_tide: "mid",
    is_active: true
  },
  {
    name: "Saint-Brevin-les-Pins",
    slug: "saint-brevin-les-pins",
    country: "France",
    region: "Loire-Atlantique",
    city: "Saint-Brevin-les-Pins",
    latitude: 47.2282,
    longitude: -2.1689,
    description: "Longue plage proche de l estuaire, conditions souvent plus modestes et variables.",
    spot_type: "beach break",
    bottom_type: "sand",
    beach_orientation_deg: 240,
    recommended_level: "beginner",
    ideal_wave_min_m: 0.4,
    ideal_wave_max_m: 1.4,
    ideal_swell_period_min_s: 7,
    ideal_swell_period_max_s: 12,
    ideal_swell_direction_min_deg: 230,
    ideal_swell_direction_max_deg: 295,
    ideal_wind_direction_min_deg: 40,
    ideal_wind_direction_max_deg: 120,
    ideal_wind_speed_max_kmh: 20,
    ideal_tide: "mid",
    is_active: true
  }
];

const { data, error } = await supabase
  .from("spots")
  .upsert(spots, { onConflict: "slug" })
  .select("name");

if (error) throw error;

console.log(`Upserted ${data?.length ?? 0} spots.`);
