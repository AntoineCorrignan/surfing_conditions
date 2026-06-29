create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null,
  email text not null,
  surf_level text not null default 'intermediate' check (surf_level in ('beginner', 'intermediate', 'advanced')),
  board_model text,
  home_city text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.spots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  country text,
  region text,
  city text,
  latitude numeric not null,
  longitude numeric not null,
  description text,
  spot_type text,
  bottom_type text,
  beach_orientation_deg integer,
  recommended_level text not null check (recommended_level in ('beginner', 'intermediate', 'advanced')),
  ideal_wave_min_m numeric,
  ideal_wave_max_m numeric,
  ideal_swell_period_min_s numeric,
  ideal_swell_period_max_s numeric,
  ideal_swell_direction_min_deg integer,
  ideal_swell_direction_max_deg integer,
  ideal_wind_direction_min_deg integer,
  ideal_wind_direction_max_deg integer,
  ideal_wind_speed_max_kmh numeric,
  ideal_tide text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.spot_conditions (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references public.spots(id) on delete cascade,
  forecast_time timestamptz not null,
  wave_height_m numeric,
  wave_direction_deg integer,
  wave_period_s numeric,
  swell_wave_height_m numeric,
  swell_wave_direction_deg integer,
  swell_wave_period_s numeric,
  wind_speed_kmh numeric,
  wind_direction_deg integer,
  wind_gusts_kmh numeric,
  tide_height_m numeric,
  ocean_current_velocity numeric,
  ocean_current_direction_deg integer,
  sea_surface_temperature_c numeric,
  air_temperature_c numeric,
  weather_code integer,
  condition_score integer,
  condition_label text not null default 'unknown' check (condition_label in ('good', 'average', 'bad', 'unknown')),
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  unique (spot_id, forecast_time)
);

create table public.favorite_spots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  spot_id uuid not null references public.spots(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, spot_id)
);

create table public.ai_summaries (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references public.spots(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  forecast_time timestamptz,
  summary text not null,
  model text,
  input_snapshot jsonb,
  created_at timestamptz not null default now()
);

create table public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null,
  status text not null check (status in ('success', 'error', 'partial')),
  message text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index spot_conditions_spot_time_idx on public.spot_conditions (spot_id, forecast_time desc);
create index favorite_spots_user_idx on public.favorite_spots (user_id);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, pseudo, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'pseudo', split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.spots enable row level security;
alter table public.spot_conditions enable row level security;
alter table public.favorite_spots enable row level security;
alter table public.ai_summaries enable row level security;
alter table public.sync_logs enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy "Users read own profile or admins read all"
on public.profiles for select
using (auth.uid() = id or public.is_admin());

create policy "Users update own profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

create policy "Admins update profiles"
on public.profiles for update
using (public.is_admin())
with check (public.is_admin());

create policy "Public reads active spots"
on public.spots for select
using (is_active = true or public.is_admin());

create policy "Admins manage spots"
on public.spots for all
using (public.is_admin())
with check (public.is_admin());

create policy "Public reads conditions"
on public.spot_conditions for select
using (true);

create policy "Admins write conditions"
on public.spot_conditions for all
using (public.is_admin())
with check (public.is_admin());

create policy "Users manage own favorites"
on public.favorite_spots for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users read own or public summaries"
on public.ai_summaries for select
using (user_id is null or auth.uid() = user_id or public.is_admin());

create policy "Users create own summaries"
on public.ai_summaries for insert
with check (auth.uid() = user_id or user_id is null);

create policy "Admins read sync logs"
on public.sync_logs for select
using (public.is_admin());

create policy "Admins read audit logs"
on public.admin_audit_logs for select
using (public.is_admin());
