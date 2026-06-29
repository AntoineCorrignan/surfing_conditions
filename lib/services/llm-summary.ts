import type { ConditionLabel, Spot, SpotCondition, SurfLevel } from "@/types/domain";

type SummaryInput = {
  spot: Pick<Spot, "name" | "region" | "country" | "recommended_level">;
  condition: Partial<SpotCondition> | null;
  score: number | null;
  label: ConditionLabel;
  reasons?: string[];
  userLevel?: SurfLevel | null;
};

const labelFr: Record<ConditionLabel, string> = {
  good: "bonnes",
  average: "moyennes",
  bad: "mauvaises",
  unknown: "indisponibles"
};

const surfLevelFr: Record<SurfLevel, string> = {
  beginner: "débutant",
  intermediate: "intermédiaire",
  advanced: "confirmé"
};

export async function generateSurfSummary(input: SummaryInput) {
  const provider = process.env.LLM_PROVIDER?.toLowerCase();
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;

  if (!provider || !apiKey || !model) {
    return {
      summary: buildRuleBasedSummary(input),
      model: "local-rules",
      isFallback: true
    };
  }

  if (provider === "gemini") {
    return generateGeminiSummary(input, apiKey, model);
  }

  if (provider !== "openai") {
    return {
      summary: buildRuleBasedSummary(input),
      model: "local-rules",
      isFallback: true
    };
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            "Tu es un assistant spécialisé dans l’analyse des conditions de surf. À partir des données fournies uniquement, rédige un résumé court, clair et prudent en français. N’invente aucune donnée. Explique les facteurs principaux : houle, période, vent, marée, niveau utilisateur. Adapte clairement la recommandation au niveau du surfeur si fourni. Termine par une recommandation pratique et prudente."
        },
        { role: "user", content: JSON.stringify(input) }
      ],
      temperature: 0.3,
      max_tokens: 520
    })
  });

  if (!response.ok) {
    return { summary: buildRuleBasedSummary(input), model: "local-rules", isFallback: true };
  }

  const payload = await response.json();
  const summary = normalizeSummary(payload.choices?.[0]?.message?.content);
  return {
    summary: summary || buildRuleBasedSummary(input),
    model,
    isFallback: !summary
  };
}

async function generateGeminiSummary(input: SummaryInput, apiKey: string, model: string) {
  const baseUrl = process.env.LLM_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta";
  const prompt = [
    "Tu es un assistant spécialisé dans l’analyse des conditions de surf.",
    "À partir des données fournies uniquement, rédige un résumé court, clair et prudent en français.",
    "Format attendu : 4 à 6 lignes courtes, sans markdown, sans titre.",
    "N’invente aucune donnée.",
    "Explique les facteurs principaux : houle, période, vent, marée, niveau utilisateur.",
    "Adapte clairement la recommandation au niveau du surfeur si userLevel est fourni.",
    "Ne coupe jamais le nom du spot et n’abrège pas les phrases.",
    "Termine par une recommandation pratique.",
    JSON.stringify(input)
  ].join("\n\n");

  const response = await fetch(`${baseUrl}/models/${model}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1200,
        thinkingConfig: {
          thinkingBudget: 0
        }
      }
    })
  });

  if (!response.ok) {
    return { summary: buildRuleBasedSummary(input), model: "local-rules", isFallback: true };
  }

  const payload = await response.json();
  const summary = normalizeSummary(payload.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text)
    .filter(Boolean)
    .join("\n")
  );

  return {
    summary: summary || buildRuleBasedSummary(input),
    model,
    isFallback: !summary
  };
}

function normalizeSummary(value: unknown) {
  if (typeof value !== "string") return null;
  const summary = value
    .replace(/\*\*/g, "")
    .replace(/^- /gm, "")
    .trim();

  if (summary.length < 120) return null;
  if (/[dl]'$/i.test(summary) || /[,:;]$/.test(summary)) return null;
  return summary;
}

function buildRuleBasedSummary(input: SummaryInput) {
  const condition = input.condition;
  const lines = [
    `Conditions ${labelFr[input.label]} à ${input.spot.name}${input.score == null ? "" : `, score ${input.score}/100`}.`,
    condition?.swell_wave_height_m != null || condition?.wave_height_m != null
      ? `Houle autour de ${(condition.swell_wave_height_m ?? condition.wave_height_m)?.toFixed(1)} m.`
      : "Hauteur de houle non disponible.",
    condition?.swell_wave_period_s != null || condition?.wave_period_s != null
      ? `Période autour de ${(condition.swell_wave_period_s ?? condition.wave_period_s)?.toFixed(0)} s.`
      : "Période de houle non disponible.",
    condition?.wind_speed_kmh != null
      ? `Vent autour de ${condition.wind_speed_kmh.toFixed(0)} km/h.`
      : "Vent non disponible.",
    input.userLevel
      ? `Lecture adaptée à un niveau ${surfLevelFr[input.userLevel]}.`
      : `Spot recommandé niveau ${surfLevelFr[input.spot.recommended_level]}.`,
    "Résumé automatique basé sur les règles. Prévisions indicatives : observe toujours les conditions locales et respecte les règles de sécurité en mer."
  ];

  return lines.join("\n");
}
