import { redirect } from "next/navigation";
import Link from "next/link";
import { SpotAdminForm } from "@/components/admin/spot-admin-form";
import { SyncButton } from "@/components/admin/sync-button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, Spot, SpotCondition } from "@/types/domain";
import type { Database } from "@/types/database";

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/auth/login");

  const { data: profileRow } = await supabase.from("profiles").select("*").eq("id", auth.user.id).single();
  const profile = profileRow as unknown as Profile | null;
  if (profile?.role !== "admin") return <AdminAccessDenied />;

  const [{ data: profiles }, { data: spots }, { data: logs }, { data: conditions }] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("spots").select("*").order("name"),
    supabase.from("sync_logs").select("*").order("created_at", { ascending: false }).limit(10),
    supabase.from("spot_conditions").select("*").order("created_at", { ascending: false }).limit(20)
  ]);
  const profileRows = (profiles ?? []) as unknown as Profile[];
  const spotRows = (spots ?? []) as unknown as Spot[];
  const logRows = (logs ?? []) as unknown as Database["public"]["Tables"]["sync_logs"]["Row"][];
  const conditionRows = (conditions ?? []) as unknown as SpotCondition[];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-black">Admin</h1>
      <div className="mt-6 grid gap-4">
        <SyncButton />
        <section>
          <h2 className="mb-3 text-xl font-black">Créer un spot</h2>
          <SpotAdminForm />
        </section>
        <section className="rounded-lg border border-ocean-100 bg-white/90 p-4">
          <h2 className="text-xl font-black">Spots</h2>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {spotRows.map((spot) => <p key={spot.id} className="rounded-md bg-ocean-50 p-3 font-semibold">{spot.name} · {spot.recommended_level}</p>)}
          </div>
        </section>
        <section className="rounded-lg border border-ocean-100 bg-white/90 p-4">
          <h2 className="text-xl font-black">Utilisateurs</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody>{profileRows.map((user) => <tr key={user.id} className="border-t"><td className="py-2">{user.email}</td><td>{user.role}</td><td>{new Date(user.created_at).toLocaleDateString("fr-FR")}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-ocean-100 bg-white/90 p-4">
            <h2 className="text-xl font-black">Dernières conditions</h2>
            <div className="mt-3 space-y-2 text-sm">{conditionRows.map((row) => <p key={row.id}>{row.spot_id.slice(0, 8)} · {row.condition_label} · {row.forecast_time}</p>)}</div>
          </div>
          <div className="rounded-lg border border-ocean-100 bg-white/90 p-4">
            <h2 className="text-xl font-black">Logs sync</h2>
            <div className="mt-3 space-y-2 text-sm">{logRows.map((log) => <p key={log.id}>{log.status} · {log.message}</p>)}</div>
          </div>
        </section>
      </div>
    </main>
  );
}

function AdminAccessDenied() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16">
      <section className="rounded-lg border border-ocean-100 bg-white/90 p-6 shadow-soft">
        <p className="text-sm font-bold uppercase text-ocean-700">Accès réservé</p>
        <h1 className="mt-2 text-3xl font-black text-ocean-900">Admin indisponible pour ce compte</h1>
        <p className="mt-3 text-ocean-900/70">
          La page admin existe, mais elle est accessible uniquement aux profils dont le rôle est `admin`.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="inline-flex h-10 items-center rounded-md bg-ocean-700 px-4 text-sm font-bold text-white hover:bg-ocean-900" href="/profile">
            Voir mon profil
          </Link>
          <Link className="inline-flex h-10 items-center rounded-md border border-ocean-100 bg-white px-4 text-sm font-bold text-ocean-900 hover:bg-ocean-50" href="/">
            Retour accueil
          </Link>
        </div>
      </section>
    </main>
  );
}
