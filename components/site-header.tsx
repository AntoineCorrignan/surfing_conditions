import Link from "next/link";
import { Home, LogIn, Map, UserRound } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const { data: profile } = data.user
    ? await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle()
    : { data: null };
  const isAdmin = profile?.role === "admin";

  return (
    <header className="sticky top-0 z-40 border-b border-ocean-100 bg-cream/90 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-black text-ocean-900">
          <Map className="h-5 w-5 text-ocean-500" />
          Surf Conditions
        </Link>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Link className="rounded-md px-3 py-2 hover:bg-ocean-50" href="/">
            <Home className="inline h-4 w-4" /> Accueil
          </Link>
          <Link className="rounded-md px-3 py-2 hover:bg-ocean-50" href="/my-spots">Carnet</Link>
          {isAdmin && <Link className="rounded-md px-3 py-2 hover:bg-ocean-50" href="/admin">Admin</Link>}
          {data.user ? (
            <Link className="rounded-md px-3 py-2 hover:bg-ocean-50" href="/profile">
              <UserRound className="inline h-4 w-4" /> Profil
            </Link>
          ) : (
            <Link className="rounded-md bg-ocean-700 px-3 py-2 text-white hover:bg-ocean-900" href="/auth/login">
              <LogIn className="inline h-4 w-4" /> Connexion
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
