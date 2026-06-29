"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export function RemoveFavoriteButton({ spotId, userId }: { spotId: string; userId: string }) {
  const router = useRouter();

  async function remove() {
    const supabase = createSupabaseBrowserClient();
    await supabase.from("favorite_spots").delete().eq("user_id", userId).eq("spot_id", spotId);
    router.refresh();
  }

  return (
    <Button variant="ghost" onClick={remove}>
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}
