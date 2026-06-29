"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pseudo, setPseudo] = useState("");
  const [message, setMessage] = useState<string | null>(null);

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
      </div>
      {message && <p className="mt-4 rounded-md bg-coral/10 p-3 text-sm text-ocean-900">{message}</p>}
      <Button className="mt-5 w-full" type="submit">{mode === "login" ? "Se connecter" : "S’inscrire"}</Button>
    </form>
  );
}
