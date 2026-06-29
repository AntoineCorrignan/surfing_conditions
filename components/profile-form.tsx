"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Profile } from "@/types/domain";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [form, setForm] = useState(profile);
  const [saved, setSaved] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    const supabase = createSupabaseBrowserClient();
    await supabase
      .from("profiles")
      .update({
        pseudo: form.pseudo,
        surf_level: form.surf_level,
        board_model: form.board_model,
        home_city: form.home_city,
        updated_at: new Date().toISOString()
      })
      .eq("id", profile.id);
    setSaved(true);
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-ocean-100 bg-white/90 p-5">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-bold">Pseudo<Input value={form.pseudo} onChange={(e) => setForm({ ...form, pseudo: e.target.value })} /></label>
        <label className="text-sm font-bold">Email<Input value={form.email} disabled /></label>
        <label className="text-sm font-bold">Niveau<Select value={form.surf_level} onChange={(e) => setForm({ ...form, surf_level: e.target.value as Profile["surf_level"] })}>
          <option value="beginner">Débutant</option>
          <option value="intermediate">Intermédiaire</option>
          <option value="advanced">Confirmé</option>
        </Select></label>
        <label className="text-sm font-bold">Planche<Input value={form.board_model ?? ""} onChange={(e) => setForm({ ...form, board_model: e.target.value })} /></label>
        <label className="text-sm font-bold">Ville<Input value={form.home_city ?? ""} onChange={(e) => setForm({ ...form, home_city: e.target.value })} /></label>
      </div>
      <Button className="mt-5" type="submit">Enregistrer</Button>
      {saved && <span className="ml-3 text-sm font-bold text-emerald-700">Profil mis à jour</span>}
    </form>
  );
}
