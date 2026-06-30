import type { ConditionLabel, Spot, SpotCondition, SurfLevel } from "@/types/domain";

type SummaryInput = {
  spot: Pick<
    Spot,
    | "name"
    | "region"
    | "country"
    | "recommended_level"
    | "beach_orientation_deg"
    | "ideal_wind_direction_min_deg"
    | "ideal_wind_direction_max_deg"
    | "ideal_wind_speed_max_kmh"
  >;
  condition: Partial<SpotCondition> | null;
  score: number | null;
  label: ConditionLabel;
  reasons?: string[];
  tideTrend?: "rising" | "falling" | "stable" | "unknown";
  windContext?: WindContext;
  userLevel?: SurfLevel | null;
  boardModel?: string | null;
};

type WindContext = {
  relationToSpot: "offshore" | "cross_offshore" | "cross_shore" | "cross_onshore" | "onshore" | "unknown";
  relationLabelFr: string;
  isInIdealDirectionRange: boolean | null;
  beachOrientationDeg: number | null;
  windDirectionDeg: number | null;
  windSpeedKmh: number | null;
  idealWindDirectionRangeDeg: { min: number; max: number } | null;
  idealWindSpeedMaxKmh: number | null;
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
  "Utilise windContext pour commenter le vent : offshore ou cross-offshore est généralement plus propre, onshore ou cross-onshore peut rendre le plan d’eau plus clapoteux ou brouillon, cross-shore peut ajouter du travers.",
  "Si windContext.isInIdealDirectionRange vaut true, tu peux dire que l’orientation du vent correspond à la plage idéale du spot. Si false, explique que l’orientation est moins favorable.",
  "Ne déduis pas offshore/onshore toi-même depuis les degrés si windContext.relationToSpot vaut unknown.",
  "Si tideTrend vaut rising, falling ou stable, tu peux parler de marée montante, descendante ou stable. Si tideTrend vaut unknown, ne parle pas de marée montante ou descendante.",
  "Ne qualifie jamais la marée d'idéale sans lier cette phrase à ideal_tide ou à une donnée fournie.",
  "Ne fais pas une liste technique champ par champ : écris un petit paragraphe fluide de 4 à 6 phrases.",
  "Varie la phrase de synthèse finale selon les données et évite de répéter la même idée ou le même niveau deux fois.",
  "Si tu as déjà mentionné le niveau dans le paragraphe, ne le répète pas dans la dernière phrase.",
  "Évite les phrases génériques de prudence et les disclaimers de sécurité : ils sont déjà affichés ailleurs dans l’interface.",
  "Le but est que l’utilisateur comprenne ce qu’il risque de ressentir une fois dans l’eau, tout en apprenant à lire les conditions.",
  "Format : un seul paragraphe, sans markdown, sans titre.",
  "Termine par une phrase de synthèse du type 'Ce créneau semble...' directement liée aux données."
].join(" ");

export async function generateSurfSummary(input: SummaryInput) {
  const preparedInput = { ...input, windContext: input.windContext ?? buildWindContext(input) };
  const provider = process.env.LLM_PROVIDER?.toLowerCase();
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;

  if (!provider || !apiKey || !model) {
    return {
      summary: buildRuleBasedSummary(preparedInput),
      model: "local-rules",
      isFallback: true
    };
  }

  if (provider === "gemini") {
    return generateGeminiSummary(preparedInput, apiKey, model);
  }

  if (provider !== "openai") {
    return {
      summary: buildRuleBasedSummary(preparedInput),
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
        { role: "user", content: JSON.stringify(preparedInput) }
      ],
      temperature: 0.3,
      max_tokens: 520
    })
  });

  if (!response.ok) {
    return { summary: buildRuleBasedSummary(preparedInput), model: "local-rules", isFallback: true };
  }

  const payload = await response.json();
  const summary = normalizeSummary(payload.choices?.[0]?.message?.content);
  return {
    summary: summary || buildRuleBasedSummary(preparedInput),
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
  const windSentence = buildWindSentence(input);
  const level = input.userLevel ? surfLevelFr[input.userLevel] : surfLevelFr[input.spot.recommended_level];
  const lines = [
    `À ${input.spot.name}, ce créneau ressort avec des conditions ${labelFr[input.label]}${input.score == null ? "" : ` (${input.score}/100)`}.`,
    waveHeight != null
      ? `Avec une houle autour de ${waveHeight.toFixed(1)} m, le ressenti devrait rester ${waveHeight > 1.5 ? "plus physique et demander un placement propre" : "plutôt accessible et propice à prendre des vagues sans trop subir"}.`
      : "Hauteur de houle non disponible.",
    wavePeriod != null
      ? `La période de ${wavePeriod.toFixed(0)} s donne une idée de l'énergie : ${wavePeriod >= 12 ? "les vagues peuvent pousser davantage" : "les vagues devraient être moins puissantes et plus tolérantes"}.`
      : "Période de houle non disponible.",
    windSentence,
    tideSentence,
    input.boardModel
      ? `Avec ${input.boardModel}, le créneau semble surtout à juger sur la facilité de départ, la tenue de ligne et la puissance indiquées par ces valeurs.`
      : `Pour un niveau ${level}, ces valeurs indiquent surtout le niveau d'engagement et la marge d'erreur probable.`,
    buildClosingSentence(input)
  ].filter(Boolean);

  return lines.join(" ");
}

function buildClosingSentence(input: SummaryInput) {
  if (input.label === "good") {
    return input.userLevel === "beginner"
      ? "Ce créneau semble bien placé pour progresser tranquillement et prendre quelques vagues sans chercher la performance."
      : "Ce créneau semble favorable pour une session plaisante, avec assez d'éléments positifs pour se mettre à l'eau sereinement.";
  }
  if (input.label === "average") {
    return "Ce créneau semble jouable, mais le plaisir dépendra surtout de ta tolérance aux compromis indiqués par le vent, la houle ou la marée.";
  }
  if (input.label === "bad") {
    return "Ce créneau semble peu confortable si tu cherches une session simple et fluide.";
  }
  return "Ce créneau reste difficile à qualifier précisément avec les données disponibles.";
}

function buildWindContext(input: SummaryInput): WindContext {
  const beachOrientationDeg = input.spot.beach_orientation_deg ?? null;
  const windDirectionDeg = input.condition?.wind_direction_deg ?? null;
  const windSpeedKmh = input.condition?.wind_speed_kmh ?? null;
  const idealWindDirectionRangeDeg =
    input.spot.ideal_wind_direction_min_deg == null || input.spot.ideal_wind_direction_max_deg == null
      ? null
      : {
          min: input.spot.ideal_wind_direction_min_deg,
          max: input.spot.ideal_wind_direction_max_deg
        };
  const relationToSpot = getWindRelationToSpot(windDirectionDeg, beachOrientationDeg);

  return {
    relationToSpot,
    relationLabelFr: windRelationLabelFr(relationToSpot),
    isInIdealDirectionRange: idealWindDirectionRangeDeg
      ? directionInRange(windDirectionDeg, idealWindDirectionRangeDeg.min, idealWindDirectionRangeDeg.max)
      : null,
    beachOrientationDeg,
    windDirectionDeg,
    windSpeedKmh,
    idealWindDirectionRangeDeg,
    idealWindSpeedMaxKmh: input.spot.ideal_wind_speed_max_kmh ?? null
  };
}

function buildWindSentence(input: SummaryInput) {
  const wind = input.windContext ?? buildWindContext(input);
  if (wind.windSpeedKmh == null || wind.windDirectionDeg == null) return "Vent non disponible.";

  const speed = wind.windSpeedKmh.toFixed(0);
  const direction = wind.windDirectionDeg.toFixed(0);
  const idealDirection = wind.isInIdealDirectionRange === true
    ? "Cette orientation correspond à la plage idéale du spot"
    : wind.isInIdealDirectionRange === false
      ? "Cette orientation sort de la plage idéale du spot"
      : "La plage idéale de vent du spot n'est pas disponible";

  if (wind.relationToSpot === "offshore" || wind.relationToSpot === "cross_offshore") {
    return `Le vent est ${wind.relationLabelFr} autour de ${speed} km/h, venant de ${direction}°, ce qui va plutôt dans le sens d'un plan d'eau plus propre. ${idealDirection}.`;
  }
  if (wind.relationToSpot === "onshore" || wind.relationToSpot === "cross_onshore") {
    return `Le vent est ${wind.relationLabelFr} autour de ${speed} km/h, venant de ${direction}°, ce qui peut pousser dans les vagues et rendre les sections plus brouillonnes. ${idealDirection}.`;
  }
  if (wind.relationToSpot === "cross_shore") {
    return `Le vent est de travers autour de ${speed} km/h, venant de ${direction}°, ce qui peut ajouter du clapot et compliquer la tenue de ligne. ${idealDirection}.`;
  }
  return `Le vent est autour de ${speed} km/h depuis ${direction}°, mais l'orientation du spot ne permet pas de qualifier clairement son effet.`;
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

function getWindRelationToSpot(
  windDirectionDeg: number | null | undefined,
  beachOrientationDeg: number | null | undefined
): WindContext["relationToSpot"] {
  if (windDirectionDeg == null || beachOrientationDeg == null) return "unknown";
  const diff = angleDiff(windDirectionDeg, beachOrientationDeg);
  if (diff <= 35) return "onshore";
  if (diff < 80) return "cross_onshore";
  if (diff <= 100) return "cross_shore";
  if (diff < 145) return "cross_offshore";
  return "offshore";
}

function windRelationLabelFr(relation: WindContext["relationToSpot"]) {
  const labels: Record<WindContext["relationToSpot"], string> = {
    offshore: "offshore",
    cross_offshore: "cross-offshore",
    cross_shore: "de travers",
    cross_onshore: "cross-onshore",
    onshore: "onshore",
    unknown: "d'orientation non qualifiée"
  };
  return labels[relation];
}

function angleDiff(a: number, b: number) {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff;
}

function directionInRange(direction: number | null | undefined, min: number, max: number) {
  if (direction == null) return null;
  const normalized = ((direction % 360) + 360) % 360;
  if (min <= max) return normalized >= min && normalized <= max;
  return normalized >= min || normalized <= max;
}
