"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function SpotAdminForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [level, setLevel] = useState("intermediate");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const supabase = createSupabaseBrowserClient();
    await supabase.from("spots").insert({
      name,
      slug,
      latitude: Number(lat),
      longitude: Number(lng),
      country: "France",
      recommended_level: level as "beginner" | "intermediate" | "advanced",
      is_active: true
    });
    setName("");
    setSlug("");
    setLat("");
    setLng("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-lg border border-ocean-100 bg-white/90 p-4 md:grid-cols-5">
      <Input placeholder="Nom" value={name} onChange={(e) => setName(e.target.value)} required />
      <Input placeholder="slug" value={slug} onChange={(e) => setSlug(e.target.value)} required />
      <Input placeholder="latitude" value={lat} onChange={(e) => setLat(e.target.value)} required />
      <Input placeholder="longitude" value={lng} onChange={(e) => setLng(e.target.value)} required />
      <Select value={level} onChange={(e) => setLevel(e.target.value)}>
        <option value="beginner">Débutant</option>
        <option value="intermediate">Intermédiaire</option>
        <option value="advanced">Confirmé</option>
      </Select>
      <Button type="submit">Créer le spot</Button>
    </form>
  );
}
