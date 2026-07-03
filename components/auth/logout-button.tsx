"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SESSION_LAST_ACTIVITY_COOKIE,
  SESSION_LAST_ACTIVITY_KEY,
  SESSION_REMEMBER_COOKIE,
  SESSION_REMEMBER_KEY
} from "@/lib/auth/session-policy";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function LogoutButton() {
  const router = useRouter();

  async function logout() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    window.localStorage.removeItem(SESSION_REMEMBER_KEY);
    window.localStorage.removeItem(SESSION_LAST_ACTIVITY_KEY);
    document.cookie = `${SESSION_REMEMBER_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    document.cookie = `${SESSION_LAST_ACTIVITY_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    router.push("/");
    router.refresh();
  }

  return (
    <Button variant="ghost" onClick={logout}>
      <LogOut className="h-4 w-4" />
      Déconnexion
    </Button>
  );
}
