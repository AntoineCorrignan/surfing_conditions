import type { ConditionLabel, Spot, SpotCondition, SurfLevel } from "@/types/domain";

type SummaryInput = {
  spot: Pick<Spot, "name" | "region" | "country" | "recommended_level">;
  condition: Partial<SpotCondition> | null;
  score: number | null;
  label: ConditionLabel;
  reasons?: string[];
  userLevel?: SurfLevel | null;
  boardModel?: string | null;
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

const systemPrompt = [
  "Tu es un assistant spécialisé dans l’analyse pédagogique des conditions de surf.",
  "Tu dois utiliser uniquement les données fournies dans le contexte JSON.",
  "N’invente aucune donnée absente, aucune observation locale et aucune généralité non reliée aux valeurs fournies.",
  "Explique brièvement pourquoi les valeurs disponibles sont favorables, moyennes ou risquées.",
  "Quand le niveau utilisateur est fourni, adapte la recommandation à ce niveau.",
  "Quand le modèle de planche est fourni, explique prudemment ce que les conditions disponibles impliquent pour cette planche, sans inventer ses dimensions exactes.",
  "Le but est d’aider l’utilisateur à mieux lire les conditions, mais chaque explication doit partir d’une valeur du contexte.",
  "Format : 5 à 8 lignes courtes, sans markdown, sans titre.",
  "Termine par une recommandation pratique et prudente."
].join(" ");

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
          content: systemPrompt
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
    systemPrompt,
    "Contexte JSON :",
    JSON.stringify(input),
    "Rappel : chaque commentaire pédagogique doit citer ou reformuler une donnée présente dans le contexte.",
    "Si une donnée manque, dis qu’elle n’est pas disponible au lieu de la déduire.",
    "Ne coupe jamais le nom du spot et n’abrège pas les phrases.",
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
  const waveHeight = condition?.swell_wave_height_m ?? condition?.wave_height_m;
  const wavePeriod = condition?.swell_wave_period_s ?? condition?.wave_period_s;
  const lines = [
    `Conditions ${labelFr[input.label]} à ${input.spot.name}${input.score == null ? "" : `, score ${input.score}/100`}.`,
    waveHeight != null
      ? `La houle autour de ${waveHeight.toFixed(1)} m donne une indication sur la taille attendue des vagues pour ce créneau.`
      : "Hauteur de houle non disponible.",
    wavePeriod != null
      ? `La période autour de ${wavePeriod.toFixed(0)} s aide à estimer l'énergie de la houle sur ce spot.`
      : "Période de houle non disponible.",
    condition?.wind_speed_kmh != null
      ? `Le vent autour de ${condition.wind_speed_kmh.toFixed(0)} km/h peut lisser ou dégrader le plan d'eau selon son orientation.`
      : "Vent non disponible.",
    input.userLevel
      ? `Lecture adaptée à un niveau ${surfLevelFr[input.userLevel]}.`
      : `Spot recommandé niveau ${surfLevelFr[input.spot.recommended_level]}.`,
    input.boardModel
      ? `Planche renseignée : ${input.boardModel}. À confronter aux valeurs de houle, période et vent ci-dessus.`
      : "Aucun modèle de planche n'est renseigné dans le profil.",
    "Résumé automatique basé sur les règles. Prévisions indicatives : observe toujours les conditions locales et respecte les règles de sécurité en mer."
  ];

  return lines.join("\n");
}
