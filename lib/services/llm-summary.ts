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
  "Le résumé doit surtout expliquer pourquoi les conditions sont bonnes, moyennes ou mauvaises à partir des valeurs disponibles.",
  "Relie naturellement cette lecture au niveau utilisateur fourni, sans répéter la formule 'par rapport au profil'.",
  "Quand le modèle de planche est fourni, explique prudemment ce que les conditions disponibles impliquent pour cette planche, sans inventer ses dimensions exactes ni ses caractéristiques absentes.",
  "Pour chaque point important, donne une cause concrète : taille de houle, période, vent, orientation, marée ou score quand ces données existent.",
  "Évite les phrases génériques de prudence et les disclaimers de sécurité : ils sont déjà affichés ailleurs dans l’interface.",
  "Le but est d’aider l’utilisateur à mieux lire les conditions, mais chaque explication doit partir d’une valeur du contexte.",
  "Format : 5 à 8 lignes courtes, sans markdown, sans titre.",
  "Termine par une recommandation pratique courte, directement liée aux données du créneau."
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
    "Ne rajoute pas de disclaimer général sur la sécurité, la prudence en mer ou l'observation locale.",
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
      ? `La houle autour de ${waveHeight.toFixed(1)} m pèse directement sur la facilité du créneau : plus elle monte, plus le take-off et le placement demandent de marge.`
      : "Hauteur de houle non disponible.",
    wavePeriod != null
      ? `La période autour de ${wavePeriod.toFixed(0)} s indique l'énergie de la houle : elle aide à comprendre si les vagues seront molles, régulières ou plus puissantes.`
      : "Période de houle non disponible.",
    condition?.wind_speed_kmh != null
      ? `Le vent autour de ${condition.wind_speed_kmh.toFixed(0)} km/h explique une partie de la qualité : faible ou bien orienté il garde une surface plus lisible, plus fort il peut dégrader les sections.`
      : "Vent non disponible.",
    input.userLevel
      ? `Pour un niveau ${surfLevelFr[input.userLevel]}, ces valeurs donnent une idée du niveau d'engagement et de tolérance aux erreurs sur ce créneau.`
      : `Spot recommandé niveau ${surfLevelFr[input.spot.recommended_level]}.`,
    input.boardModel
      ? `Avec ${input.boardModel}, la lecture dépend surtout des valeurs ci-dessus : taille pour le départ, période pour la puissance, vent pour la tenue de ligne.`
      : "Aucun modèle de planche n'est renseigné dans le profil.",
    "Choisis ce créneau seulement si les points favorables compensent clairement les limites indiquées par les données."
  ];

  return lines.join("\n");
}
