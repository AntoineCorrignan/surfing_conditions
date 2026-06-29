"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SummaryButton({ spotId, forecastTime }: { spotId: string; forecastTime?: string | null }) {
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    const response = await fetch("/api/ai-summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spotId, forecastTime })
    });
    const payload = await response.json();
    setSummary(payload.summary ?? "Résumé indisponible.");
    setLoading(false);
  }

  return (
    <div>
      <Button onClick={generate} disabled={loading}>
        <Sparkles className="h-4 w-4" />
        {loading ? "Génération..." : "Générer un résumé IA"}
      </Button>
      {summary && (
        <div className="mt-4 max-w-4xl rounded-lg border border-ocean-100 bg-ocean-50/80 p-5 text-sm leading-7 text-ocean-900">
          {summary.split(/\n+/).map((line, index) => (
            <p key={`${line}-${index}`} className="mb-2 last:mb-0">
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
