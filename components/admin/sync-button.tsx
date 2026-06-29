"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SyncButton() {
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function sync() {
    setMessage("Synchronisation en cours...");
    const response = await fetch("/api/sync-conditions", {
      method: "POST",
      headers: { "x-cron-secret": secret }
    });
    const payload = await response.json();
    setMessage(response.ok ? `${payload.inserted} prévisions mises à jour.` : payload.error);
  }

  return (
    <div className="rounded-lg border border-ocean-100 bg-white/90 p-4">
      <h2 className="font-black">Synchronisation météo</h2>
      <div className="mt-3 flex gap-2">
        <input className="h-10 flex-1 rounded-md border border-ocean-100 px-3 text-sm" placeholder="CRON_SECRET" value={secret} onChange={(e) => setSecret(e.target.value)} />
        <Button onClick={sync}><RefreshCw className="h-4 w-4" /> Lancer</Button>
      </div>
      {message && <p className="mt-3 text-sm font-semibold">{message}</p>}
    </div>
  );
}
