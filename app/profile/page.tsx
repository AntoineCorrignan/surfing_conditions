import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { ProfileForm } from "@/components/profile-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", auth.user.id).single();
  if (!profile) redirect("/auth/login");

  const { data: favorites } = await supabase
    .from("favorite_spots")
    .select("spots(name, slug, region)")
    .eq("user_id", auth.user.id);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-black">Profil</h1>
        <LogoutButton />
      </div>
      <ProfileForm profile={profile} />
      <section className="mt-8 rounded-lg border border-ocean-100 bg-white/90 p-5">
        <h2 className="text-xl font-black">Spots favoris</h2>
        <div className="mt-3 grid gap-2">
          {(favorites ?? []).map((favorite, index) => {
            const spot = Array.isArray(favorite.spots) ? favorite.spots[0] : favorite.spots;
            return <p key={index} className="rounded-md bg-ocean-50 p-3 font-semibold">{spot?.name ?? "Spot"}</p>;
          })}
        </div>
      </section>
    </main>
  );
}
