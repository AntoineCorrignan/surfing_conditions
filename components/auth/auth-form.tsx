"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SESSION_LAST_ACTIVITY_COOKIE,
  SESSION_LAST_ACTIVITY_KEY,
  SESSION_REMEMBER_COOKIE,
  SESSION_REMEMBER_KEY
} from "@/lib/auth/session-policy";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function AuthForm({ mode, initialMessage = null }: { mode: "login" | "signup"; initialMessage?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pseudo, setPseudo] = useState("");
  const [rememberSession, setRememberSession] = useState(false);
  const [message, setMessage] = useState<string | null>(initialMessage);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    const supabase = createSupabaseBrowserClient();

    const result =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { pseudo } } });

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    window.localStorage.setItem(SESSION_REMEMBER_KEY, rememberSession ? "true" : "false");
    document.cookie = `${SESSION_REMEMBER_COOKIE}=${rememberSession ? "true" : "false"}; path=/; max-age=31536000; SameSite=Lax`;

    if (rememberSession) {
      window.localStorage.removeItem(SESSION_LAST_ACTIVITY_KEY);
      document.cookie = `${SESSION_LAST_ACTIVITY_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    } else {
      const now = String(Date.now());
      window.localStorage.setItem(SESSION_LAST_ACTIVITY_KEY, now);
      document.cookie = `${SESSION_LAST_ACTIVITY_COOKIE}=${now}; path=/; max-age=31536000; SameSite=Lax`;
    }

    router.push(mode === "login" ? "/profile" : "/profile");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-md rounded-lg border border-ocean-100 bg-white/90 p-6 shadow-soft">
      <h1 className="text-2xl font-black">{mode === "login" ? "Connexion" : "Créer un compte"}</h1>
      <div className="mt-5 space-y-4">
        {mode === "signup" && <Input placeholder="Pseudo" value={pseudo} onChange={(event) => setPseudo(event.target.value)} required />}
        <Input type="email" placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <Input type="password" placeholder="Mot de passe" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} />
        <label className="flex items-center gap-3 rounded-md border border-ocean-100 bg-ocean-50/70 px-3 py-2 text-sm font-semibold text-ocean-900">
          <input
            type="checkbox"
            checked={rememberSession}
            onChange={(event) => setRememberSession(event.target.checked)}
            className="h-4 w-4 accent-ocean-700"
          />
          Rester connecté
        </label>
      </div>
      {message && <p className="mt-4 rounded-md bg-coral/10 p-3 text-sm text-ocean-900">{message}</p>}
      <Button className="mt-5 w-full" type="submit">{mode === "login" ? "Se connecter" : "S’inscrire"}</Button>
    </form>
  );
}
