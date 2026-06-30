import type { ConditionLabel, Spot, SpotCondition, SurfLevel } from "@/types/domain";

type SummaryInput = {
  spot: Pick<Spot, "name" | "region" | "country" | "recommended_level">;
  condition: Partial<SpotCondition> | null;
  score: number | null;
  label: ConditionLabel;
  reasons?: string[];
  tideTrend?: "rising" | "falling" | "stable" | "unknown";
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
  "Tu écris comme un surfeur expérimenté qui explique simplement le ressenti probable d’un créneau.",
  "Tu dois utiliser uniquement les données fournies dans le contexte JSON.",
  "N’invente aucune donnée absente, aucune observation locale et aucune généralité non reliée aux valeurs fournies.",
  "Donne une impression globale humaine : facile, joueur, mou, brouillon, physique, engagé, irrégulier, confortable, technique, etc. seulement si les données le justifient.",
  "Explique pourquoi les conditions sont bonnes, moyennes ou mauvaises avec des phrases naturelles.",
  "Intègre le niveau utilisateur et la planche quand ils existent, sans répéter la formule 'par rapport au profil'.",
  "Utilise des formulations concrètes comme : 'Le vent est autour de 25 km/h, ce qui risque de rendre le plan d’eau plus brouillon', ou 'La houle de 0,8 m devrait rester accessible'.",
  "Si tideTrend vaut rising, falling ou stable, tu peux parler de marée montante, descendante ou stable. Si tideTrend vaut unknown, ne parle pas de marée montante ou descendante.",
  "Ne qualifie jamais la marée d'idéale sans lier cette phrase à ideal_tide ou à une donnée fournie.",
  "Ne fais pas une liste technique champ par champ : écris un petit paragraphe fluide de 4 à 6 phrases.",
  "Évite les phrases génériques de prudence et les disclaimers de sécurité : ils sont déjà affichés ailleurs dans l’interface.",
  "Le but est que l’utilisateur comprenne ce qu’il risque de ressentir une fois dans l’eau, tout en apprenant à lire les conditions.",
  "Format : un seul paragraphe, sans markdown, sans titre.",
  "Termine par une phrase de synthèse du type 'Ce créneau semble...' directement liée aux données."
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
    "Rappel : chaque phrase explicative doit s'appuyer sur une donnée présente dans le contexte.",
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
  const tideSentence = buildTideSentence(input);
  const level = input.userLevel ? surfLevelFr[input.userLevel] : surfLevelFr[input.spot.recommended_level];
  const lines = [
    `À ${input.spot.name}, ce créneau ressort avec des conditions ${labelFr[input.label]}${input.score == null ? "" : ` (${input.score}/100)`}.`,
    waveHeight != null
      ? `Avec une houle autour de ${waveHeight.toFixed(1)} m, le ressenti devrait rester ${waveHeight > 1.5 ? "plus physique et demander un placement propre" : "plutôt accessible et propice à prendre des vagues sans trop subir"}.`
      : "Hauteur de houle non disponible.",
    wavePeriod != null
      ? `La période de ${wavePeriod.toFixed(0)} s donne une idée de l'énergie : ${wavePeriod >= 12 ? "les vagues peuvent pousser davantage" : "les vagues devraient être moins puissantes et plus tolérantes"}.`
      : "Période de houle non disponible.",
    condition?.wind_speed_kmh != null
      ? `Le vent autour de ${condition.wind_speed_kmh.toFixed(0)} km/h ${condition.wind_speed_kmh > 22 ? "peut rendre le plan d'eau brouillon et compliquer la lecture des sections" : "ne devrait pas trop casser la lisibilité du plan d'eau"}.`
      : "Vent non disponible.",
    tideSentence,
    input.boardModel
      ? `Avec ${input.boardModel}, le créneau semble surtout à juger sur la facilité de départ, la tenue de ligne et la puissance indiquées par ces valeurs.`
      : `Pour un niveau ${level}, ces valeurs donnent une bonne idée du plaisir probable et de la marge disponible.`,
    `Ce créneau semble ${input.label === "good" ? "favorable pour prendre du plaisir" : input.label === "average" ? "jouable, mais avec quelques compromis à accepter" : "peu confortable si tu cherches une session simple"} pour un niveau ${level}.`
  ].filter(Boolean);

  return lines.join(" ");
}

function buildTideSentence(input: SummaryInput) {
  const tideHeight = input.condition?.tide_height_m;
  if (tideHeight == null) return "La marée n'est pas disponible pour ce créneau.";
  if (input.tideTrend === "rising") {
    return `La marée est montante autour de ${tideHeight.toFixed(1)} m, donc ce facteur va évoluer pendant la session plutôt que rester figé.`;
  }
  if (input.tideTrend === "falling") {
    return `La marée est descendante autour de ${tideHeight.toFixed(1)} m, donc le ressenti peut évoluer pendant la session selon les bancs ou le fond du spot.`;
  }
  if (input.tideTrend === "stable") {
    return `La marée bouge peu autour de ${tideHeight.toFixed(1)} m, donc ce facteur devrait moins changer le ressenti du créneau.`;
  }
  return `La hauteur de marée est autour de ${tideHeight.toFixed(1)} m, mais la tendance montante ou descendante n'est pas disponible.`;
}
