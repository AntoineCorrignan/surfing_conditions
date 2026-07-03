# Surf Conditions

MVP SaaS Next.js + Supabase pour suivre les conditions de surf par spot : carte interactive, score de conditions, détail météo-marine, favoris, profil utilisateur, admin et résumé IA avec fallback local.

## Stack

- Next.js App Router, TypeScript
- Tailwind CSS, composants UI simples inspirés shadcn/ui
- MapLibre GL JS
- Supabase Postgres/Auth/RLS
- Open-Meteo Weather API + Marine API
- LLM compatible via couche `lib/services/llm-summary.ts`, fallback local si aucune clé n’est configurée
- Recharts, Zod, React Hook Form

## Lancer en local

1. Installer les dépendances :

```bash
npm install
```

2. Copier ou remplir l’environnement local :

```bash
cp .env.example .env
```

3. Créer un projet Supabase gratuit de développement/test, puis remplir :

```bash
APP_ENV=development
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_DB_URL=
LLM_PROVIDER=gemini
LLM_API_KEY=
LLM_MODEL=gemini-2.5-flash
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta
CRON_SECRET=
```

4. Exécuter les migrations SQL dans Supabase SQL Editor, dans l’ordre :

- `supabase/migrations/001_initial_schema.sql`
- `supabase/migrations/002_seed_spots.sql`
- `supabase/migrations/003_seed_more_atlantic_spots.sql`

5. Démarrer :

```bash
npm run dev
```

Pour travailler avec l’environnement de test local sur le port `3001` :

```bash
npm run dev:test
```

## Environnements

Le projet est préparé pour séparer les ressources de test et de production :

- `.env` : développement local, chargé par `npm run dev`
- `.env.test` : staging/test, chargé par `npm run dev:test`, `npm run build:test`, `npm run start:test`
- `.env.production` : production locale, chargé par `npm run build:prod`, `npm run start:prod`

Utilise idéalement deux projets Supabase distincts :

- `surf-conditions-test` pour les tests, seeds, essais admin et sync météo
- `surf-conditions-prod` pour les vrais utilisateurs

La variable `NEXT_PUBLIC_SUPABASE_URL` doit toujours être l’URL API Supabase, par exemple `https://xxxx.supabase.co`. Ne mets jamais l’URL Postgres directe dans une variable `NEXT_PUBLIC_*`.

Scripts utiles :

```bash
npm run dev
npm run dev:test
npm run build:test
npm run build:prod
```

## Synchronisation météo

Route manuelle :

```bash
curl -X POST http://localhost:3000/api/sync-conditions \
  -H "x-cron-secret: $CRON_SECRET"
```

Pour Supabase Cron, planifier deux appels HTTP vers `/api/sync-conditions` avec le header `x-cron-secret`, à `00:00` et `12:00` Europe/Paris. Une alternative gratuite consiste à utiliser GitHub Actions avec le même appel `curl`.

### GitHub Actions

Le workflow `.github/workflows/sync-surf-conditions.yml` est prêt. GitHub Actions planifie les cron en UTC, donc le workflow écoute les heures UTC candidates pour `00:00` et `12:00` Europe/Paris en heure d’été et en heure d’hiver, puis vérifie l’heure locale avant d’appeler l’API. Cela évite les décalages liés au passage heure d’été / heure d’hiver sans créer un run GitHub toutes les heures.

Configurer les secrets GitHub du dépôt :

- `SYNC_APP_URL` : URL publique de l’app déployée, par exemple `https://ton-app.vercel.app`
- `CRON_SECRET` : même valeur que `CRON_SECRET` dans l’environnement Vercel ciblé

La route appelée est :

```bash
POST $SYNC_APP_URL/api/sync-conditions
header: x-cron-secret: $CRON_SECRET
```

Le workflow peut aussi être lancé manuellement depuis l’onglet GitHub Actions avec `workflow_dispatch`.

## IA

Variables optionnelles :

```bash
LLM_PROVIDER=gemini
LLM_API_KEY=
LLM_MODEL=gemini-2.5-flash
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta
```

Sans configuration LLM, le service génère un résumé déterministe basé sur les règles et mentionne le fallback.

## Admin

Le premier admin doit être promu directement en base :

```sql
update public.profiles set role = 'admin' where email = 'vous@example.com';
```

`/admin` permet de lister utilisateurs/spots, créer un spot simple, consulter les dernières conditions/logs et lancer une synchronisation manuelle.

## Sécurité

Toutes les tables ont RLS activé. Les profils et favoris sont isolés par utilisateur, les spots actifs et conditions sont publics en lecture, et les opérations sensibles sont réservées aux admins ou à la clé service role côté serveur.

## Déploiement gratuit

- Frontend : Vercel Free Tier
- Base/auth : Supabase Free Tier
- Variables d’environnement : configurer les valeurs de `.env.production` dans Vercel, sans commiter les secrets
- Après déploiement, définir `NEXT_PUBLIC_APP_URL` avec l’URL Vercel

### Variables Vercel production

Dans Vercel > Project > Settings > Environment Variables, ajoute ces variables pour l’environnement `Production` :

```bash
APP_ENV=production
NEXT_PUBLIC_APP_ENV=production
NEXT_PUBLIC_APP_URL=https://ton-domaine.vercel.app

NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxx
SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxx

LLM_PROVIDER=gemini
LLM_API_KEY=xxx
LLM_MODEL=gemini-2.5-flash
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta

CRON_SECRET=xxx

OPEN_METEO_WEATHER_BASE_URL=https://api.open-meteo.com/v1/forecast
OPEN_METEO_MARINE_BASE_URL=https://marine-api.open-meteo.com/v1/marine

NEXT_PUBLIC_ENABLE_AI_SUMMARIES=true
NEXT_PUBLIC_ENABLE_ADMIN=true
NEXT_PUBLIC_ENABLE_SYNC=true

LOG_LEVEL=warn
SYNC_TIMEZONE=Europe/Paris
```

`SUPABASE_DB_URL` n’est pas nécessaire au runtime Vercel. Garde-le plutôt en local pour les migrations ou scripts.

Vercel fournit automatiquement `VERCEL`, `VERCEL_ENV` et `VERCEL_URL`. Ne les crée pas à la main. L’app utilise `NEXT_PUBLIC_APP_URL`, donc renseigne-la avec l’URL publique finale puis redéploie.

### Supabase Auth production

Dans Supabase prod > Authentication > URL Configuration :

- `Site URL` : `https://ton-domaine.vercel.app`
- `Redirect URLs` :
  - `https://ton-domaine.vercel.app/**`
  - `http://localhost:3000/**`
  - `http://localhost:3001/**`

Garde les URL localhost seulement pour le développement/test.

### Branche de déploiement Vercel

Organisation actuelle du dépôt :

- `main` : branche de production reliée à Vercel
- `test` : branche pour les essais locaux avec `.env.test`, Supabase test et `http://localhost:3001`

Dans Vercel > Project > Settings > Git, configure `Production Branch` sur `main`.

La branche `test` ne contient pas les secrets : garde les vraies valeurs dans `.env.test`, qui est ignoré par Git. Pour l’utiliser localement :

```bash
git checkout test
npm run dev:test
```

## GitHub

Remote configuré localement :

```bash
origin https://github.com/AntoineCorrignan/surfing_conditions.git
```

Les fichiers `.env`, `.env.test` et `.env.production` sont ignorés par Git pour éviter de publier des secrets.

## Disclaimer

Les prévisions sont indicatives et ne remplacent pas l’observation locale, l’expérience, ni les règles de sécurité en mer.
