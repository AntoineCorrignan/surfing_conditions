import type { Spot } from "@/types/domain";

type HourlyPayload = {
  hourly?: Record<string, Array<number | string | null>>;
};

const marineVars = [
  "wave_height",
  "wave_direction",
  "wave_period",
  "swell_wave_height",
  "swell_wave_direction",
  "swell_wave_period",
  "sea_surface_temperature",
  "sea_level_height_msl",
  "ocean_current_velocity",
  "ocean_current_direction"
].join(",");

const weatherVars = ["wind_speed_10m", "wind_direction_10m", "wind_gusts_10m", "temperature_2m", "weather_code"].join(",");

async function fetchJson(url: string) {
  const response = await fetch(url, { next: { revalidate: 60 * 60 } });
  if (!response.ok) throw new Error(`Open-Meteo error ${response.status}`);
  return (await response.json()) as HourlyPayload;
}

export async function fetchOpenMeteoForecast(spot: Pick<Spot, "latitude" | "longitude">) {
  const params = `latitude=${spot.latitude}&longitude=${spot.longitude}&timezone=Europe%2FParis&forecast_days=5`;
  const marineBaseUrl = process.env.OPEN_METEO_MARINE_BASE_URL ?? "https://marine-api.open-meteo.com/v1/marine";
  const weatherBaseUrl = process.env.OPEN_METEO_WEATHER_BASE_URL ?? "https://api.open-meteo.com/v1/forecast";
  const [marine, weather] = await Promise.all([
    fetchJson(`${marineBaseUrl}?${params}&hourly=${marineVars}`),
    fetchJson(`${weatherBaseUrl}?${params}&hourly=${weatherVars}`)
  ]);

  const times = (marine.hourly?.time ?? weather.hourly?.time ?? []) as string[];

  return times.slice(0, 120).map((time, index) => ({
    forecast_time: new Date(time).toISOString(),
    wave_height_m: numberAt(marine.hourly?.wave_height, index),
    wave_direction_deg: intAt(marine.hourly?.wave_direction, index),
    wave_period_s: numberAt(marine.hourly?.wave_period, index),
    swell_wave_height_m: numberAt(marine.hourly?.swell_wave_height, index),
    swell_wave_direction_deg: intAt(marine.hourly?.swell_wave_direction, index),
    swell_wave_period_s: numberAt(marine.hourly?.swell_wave_period, index),
    tide_height_m: numberAt(marine.hourly?.sea_level_height_msl, index),
    ocean_current_velocity: numberAt(marine.hourly?.ocean_current_velocity, index),
    ocean_current_direction_deg: intAt(marine.hourly?.ocean_current_direction, index),
    sea_surface_temperature_c: numberAt(marine.hourly?.sea_surface_temperature, index),
    wind_speed_kmh: numberAt(weather.hourly?.wind_speed_10m, index),
    wind_direction_deg: intAt(weather.hourly?.wind_direction_10m, index),
    wind_gusts_kmh: numberAt(weather.hourly?.wind_gusts_10m, index),
    air_temperature_c: numberAt(weather.hourly?.temperature_2m, index),
    weather_code: intAt(weather.hourly?.weather_code, index),
    raw_payload: { marine_hourly_index: index, weather_hourly_index: index }
  }));
}

function numberAt(values: Array<number | string | null> | undefined, index: number) {
  const value = values?.[index];
  return typeof value === "number" ? value : value == null ? null : Number(value);
}

function intAt(values: Array<number | string | null> | undefined, index: number) {
  const value = numberAt(values, index);
  return value == null || Number.isNaN(value) ? null : Math.round(value);
}
