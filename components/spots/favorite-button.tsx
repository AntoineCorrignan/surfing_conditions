"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function FavoriteButton({ spotId }: { spotId: string }) {
  const [favorite, setFavorite] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(async ({ data }) => {
      setUserId(data.user?.id ?? null);
      if (!data.user) return;
      const { data: row } = await supabase
        .from("favorite_spots")
        .select("id")
        .eq("user_id", data.user.id)
        .eq("spot_id", spotId)
        .maybeSingle();
      setFavorite(Boolean(row));
    });
  }, [spotId]);

  async function toggle() {
    const supabase = createSupabaseBrowserClient();
    if (!userId) {
      window.location.href = "/auth/login";
      return;
    }
    if (favorite) {
      await supabase.from("favorite_spots").delete().eq("user_id", userId).eq("spot_id", spotId);
      setFavorite(false);
    } else {
      await supabase.from("favorite_spots").insert({ user_id: userId, spot_id: spotId });
      setFavorite(true);
    }
  }

  return (
    <Button variant="secondary" onClick={toggle} className="w-full">
      {favorite ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      {favorite ? "Retirer de mon carnet" : "Ajouter à mon carnet"}
    </Button>
  );
}
