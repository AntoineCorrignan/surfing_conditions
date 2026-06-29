import { Waves } from "lucide-react";
import { SpotsMap } from "@/components/map/spots-map";
import { getSpotsWithLatestConditions } from "@/lib/supabase/queries";

export default async function HomePage() {
  const { spots, setupError } = await loadHomeData();

  return (
    <main>
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-bold text-ocean-700 shadow-sm">
            <Waves className="h-4 w-4" />
            Atlantique français
          </div>
          <h1 className="mt-5 max-w-3xl text-4xl font-black tracking-normal text-ocean-900 sm:text-6xl">
            Surf Conditions
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-ocean-900/76">
            Spots, score de conditions, prévisions météo-marine et résumé intelligent en français pour décider vite, sans remplacer ton observation locale.
          </p>
        </div>
        <div className="rounded-lg bg-ocean-900 p-5 text-cream shadow-soft">
          <p className="text-sm font-bold uppercase tracking-wide text-sand">Prudence</p>
          <p className="mt-2 text-sm leading-6">
            Les prévisions sont indicatives et ne remplacent ni l’observation locale, ni les consignes de sécurité en mer.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12">
        {setupError ? <SetupNotice message={setupError} /> : <SpotsMap spots={spots} />}
      </section>
    </main>
  );
}

async function loadHomeData() {
  try {
    return { spots: await getSpotsWithLatestConditions(), setupError: null };
  } catch (error) {
    const message = readErrorMessage(error);
    return {
      spots: [],
      setupError: message.includes("public.spots") || message.includes("schema cache")
        ? "La base Supabase de cet environnement n’est pas encore initialisée. Lance les migrations SQL dans le projet Supabase de test, puis recharge la page."
        : message
    };
  }
}

function readErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message?: unknown }).message);
  }
  return "Erreur Supabase inconnue.";
}

function SetupNotice({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-ocean-900">
      <h2 className="text-xl font-black">Configuration Supabase requise</h2>
      <p className="mt-2 text-sm leading-6">{message}</p>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
        <li>Ouvre le SQL Editor du projet Supabase de test.</li>
        <li>Exécute `supabase/migrations/001_initial_schema.sql`.</li>
        <li>Exécute `supabase/migrations/002_seed_spots.sql`.</li>
      </ol>
    </div>
  );
}
