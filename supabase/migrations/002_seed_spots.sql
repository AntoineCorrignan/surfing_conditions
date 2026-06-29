insert into public.spots (
  name, slug, country, region, city, latitude, longitude, description, spot_type, bottom_type,
  beach_orientation_deg, recommended_level, ideal_wave_min_m, ideal_wave_max_m,
  ideal_swell_period_min_s, ideal_swell_period_max_s, ideal_swell_direction_min_deg,
  ideal_swell_direction_max_deg, ideal_wind_direction_min_deg, ideal_wind_direction_max_deg,
  ideal_wind_speed_max_kmh, ideal_tide
) values
('La Torche', 'la-torche', 'France', 'Bretagne', 'Plomeur', 47.8406, -4.3522, 'Beach break exposé, régulier et puissant.', 'beach break', 'sand', 250, 'intermediate', 0.8, 2.2, 9, 16, 240, 310, 45, 120, 24, 'mid'),
('Les Estagnots', 'les-estagnots', 'France', 'Landes', 'Seignosse', 43.6892, -1.4408, 'Beach break landais rapide et creux.', 'beach break', 'sand', 275, 'advanced', 1.0, 2.4, 10, 17, 250, 315, 60, 120, 22, 'mid-high'),
('Lacanau', 'lacanau', 'France', 'Gironde', 'Lacanau-Ocean', 44.9992, -1.2028, 'Spot atlantique accessible avec bancs de sable changeants.', 'beach break', 'sand', 275, 'intermediate', 0.7, 2.0, 8, 15, 250, 310, 55, 125, 24, 'mid'),
('Bud Bud', 'bud-bud', 'France', 'Vendee', 'Longeville-sur-Mer', 46.3928, -1.5098, 'Beach break vendéen constant, adapté selon la taille.', 'beach break', 'sand', 255, 'intermediate', 0.7, 1.8, 8, 14, 240, 300, 45, 120, 22, 'mid'),
('La Sauzaie', 'la-sauzaie', 'France', 'Vendee', 'Bretignolles-sur-Mer', 46.6418, -1.8796, 'Reef break de qualité demandant de l’expérience.', 'reef break', 'rock', 250, 'advanced', 1.0, 2.5, 10, 17, 240, 300, 55, 130, 20, 'mid-high'),
('Quiberon', 'quiberon', 'France', 'Bretagne', 'Quiberon', 47.4967, -3.1549, 'Côte sauvage exposée, plusieurs pics selon la houle.', 'beach break', 'sand/rock', 245, 'intermediate', 0.8, 2.0, 9, 15, 230, 300, 45, 115, 24, 'mid'),
('Biarritz Grande Plage', 'biarritz-grande-plage', 'France', 'Pays Basque', 'Biarritz', 43.4842, -1.5586, 'Spot urbain iconique, souvent adapté aux niveaux variés.', 'beach break', 'sand', 285, 'beginner', 0.4, 1.5, 7, 13, 260, 320, 70, 140, 18, 'mid'),
('Hendaye', 'hendaye', 'France', 'Pays Basque', 'Hendaye', 43.3717, -1.7864, 'Baie protégée, excellente option débutant quand la côte est grosse.', 'beach break', 'sand', 330, 'beginner', 0.3, 1.2, 7, 12, 270, 340, 80, 160, 18, 'mid')
on conflict (slug) do nothing;
