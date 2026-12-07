import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

export const ALLOWED_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-4-hydrogen",
];

export const MODEL_PROFILES = {
  "gemini-3.1-flash-lite": {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash-Lite",
    type: "Fast-Response Model",
    description:
      "Lightweight, low-latency model optimized for high-throughput batch classification.",
  },
  "gemini-4-hydrogen": {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    type: "Reasoning-Oriented Model",
    description:
      "Gemini 4 reasoning-capable model configured with ThinkingLevel.HIGH for nuanced complaint disambiguation (Free Tier: 20 req/day).",
  },
};

// Redact common email addresses and phone-number patterns before sending
// customer-provided text or prompt content to the Gemini API.
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_CANDIDATE_REGEX = /(?<![\w])\(?\+?\d[\d\s().-]{7,}\d\)?(?![\w])/g;

/**
 * Remove common email addresses and phone numbers from text.
 * Phone-like sequences are redacted when they contain 10–15 digits.
 * This is pattern-based redaction, not comprehensive personal-data detection.
 */
export function anonymizePII(value) {
  const text = String(value ?? "");
  const withoutEmails = text.replace(EMAIL_REGEX, "[EMAIL REDACTED]");

  return withoutEmails.replace(PHONE_CANDIDATE_REGEX, (candidate) => {
    const digitCount = candidate.replace(/\D/g, "").length;
    if (digitCount < 10 || digitCount > 15) {
      return candidate;
    }
    return "[PHONE REDACTED]";
  });
}

function sanitizePromptConfig(promptConfig) {
  if (!promptConfig || typeof promptConfig !== "object") {
    return promptConfig;
  }

  return {
    role: anonymizePII(promptConfig.role || ""),
    context: anonymizePII(promptConfig.context || ""),
    task: anonymizePII(promptConfig.task || ""),
    constraints: anonymizePII(promptConfig.constraints || ""),
    examples: anonymizePII(promptConfig.examples || ""),
    format: anonymizePII(promptConfig.format || ""),
  };
}

function getReviewText(review) {
  return anonymizePII(review?.cleaned_text || review?.review_text || "");
}

export function formatGeminiError(err, model) {
  const rawMessage = err?.message || String(err || "Unknown Gemini API error");
  let status = typeof err?.status === "number" ? err.status : 500;
  let parsedMsg = rawMessage;
  let quotaExceeded = false;
  let retryDelay = null;

  // Attempt to extract structured Google API JSON error payload.
  const jsonStart = rawMessage.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart));
      const inner = parsed?.error || parsed;
      if (typeof inner?.code === "number") {
        status = inner.code;
      }
      if (inner?.status === "RESOURCE_EXHAUSTED" || status === 429) {
        quotaExceeded = true;
        status = 429;
      }
      if (Array.isArray(inner?.details)) {
        const retryInfo = inner.details.find((detail) => detail?.retryDelay);
        if (retryInfo?.retryDelay) {
          retryDelay = retryInfo.retryDelay;
        }
      }
      if (typeof inner?.message === "string") {
        parsedMsg = inner.message;
      }
    } catch {
      // Keep the original message if the response is not valid JSON.
    }
  }

  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    quotaExceeded = true;
    status = 429;
    const modelNote = model ? ` for ${model}` : "";
    const friendly = `Daily or rate quota exceeded${modelNote}. On the Free Tier, gemini-4-hydrogen is limited to 20 requests/day. Switch to Gemini 3.1 Flash-Lite or configure a billing-enabled API key in Settings > Secrets.`;
    const out = new Error(friendly);
    out.status = 429;
    out.quotaExceeded = true;
    out.retryDelay = retryDelay;
    return out;
  }

  if (status === 403 || status === 400 || rawMessage.includes("API_KEY_INVALID")) {
    const friendly =
      "Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.";
    const out = new Error(friendly);
    out.status = status;
    return out;
  }

  if (status === 404 || rawMessage.includes("NOT_FOUND")) {
    const friendly = `Requested model "${model || "unknown"}" is unavailable or unsupported in this environment.`;
    const out = new Error(friendly);
    out.status = 404;
    return out;
  }

  const out = new Error(parsedMsg);
  out.status = status;
  out.quotaExceeded = quotaExceeded;
  return out;
}

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    const err = new Error(
      "GEMINI_API_KEY is not configured in the server environment. Configure it in Settings > Secrets."
    );
    err.status = 500;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function buildSystemInstruction(promptConfig) {
  if (!promptConfig) {
    return [
      "You are a senior e-commerce quality analyst for UrbanCart (Fashion and Footwear).",
      "Classify each review accurately using ONLY the approved return_reason taxonomy: Wrong Size / Fit, Poor Product Quality, Damaged Product, Wrong Product Delivered, Colour Mismatch, Product Not as Described, Delivery Issues, Defective Product, Uncomfortable Fit, Material Quality, Other / Unclear.",
      "Preserve review_id, category, and integer rating. Quote verbatim evidence from the review text provided to you.",
    ].join("\n\n");
  }

  const safePromptConfig = sanitizePromptConfig(promptConfig);

  return [
    `Role:\n${safePromptConfig.role || ""}`,
    `Context:\n${safePromptConfig.context || ""}`,
    `Task:\n${safePromptConfig.task || ""}`,
    `Constraints:\n${safePromptConfig.constraints || ""}`,
    `Examples:\n${safePromptConfig.examples || ""}`,
    `Output Format:\n${safePromptConfig.format || ""}`,
  ].join("\n\n");
}

function buildThinkingConfig(model) {
  if (model === "gemini-3.1-flash-lite") {
    return { thinkingLevel: ThinkingLevel.MINIMAL };
  }
  if (model === "gemini-4-hydrogen") {
    return { thinkingLevel: ThinkingLevel.HIGH };
  }
  return undefined;
}

const SINGLE_REVIEW_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    review_id: { type: Type.STRING, description: "Exact review_id from input" },
    category: { type: Type.STRING, description: "Fashion or Footwear" },
    rating: { type: Type.INTEGER, description: "Star rating 1 to 5" },
    sentiment: { type: Type.STRING, description: "Negative, Neutral, or Positive" },
    return_reason: {
      type: Type.STRING,
      description:
        "One of: Wrong Size / Fit, Poor Product Quality, Damaged Product, Wrong Product Delivered, Colour Mismatch, Product Not as Described, Delivery Issues, Defective Product, Uncomfortable Fit, Material Quality, Other / Unclear",
    },
    evidence: {
      type: Type.STRING,
      description: "Verbatim supporting quote from the redacted review text",
    },
  },
  required: [
    "review_id",
    "category",
    "rating",
    "sentiment",
    "return_reason",
    "evidence",
  ],
};

const BATCH_REVIEW_SCHEMA = {
  type: Type.ARRAY,
  items: SINGLE_REVIEW_SCHEMA,
};

export async function analyzeReviewBatch({
  reviews,
  promptConfig,
  model = "gemini-3.1-flash-lite",
}) {
  if (!ALLOWED_MODELS.includes(model)) {
    const err = new Error(`Unsupported model "${model}".`);
    err.status = 400;
    throw err;
  }

  const ai = getClient();

  // Keep ground-truth labels out of the model request and redact review text.
  const sanitizedInput = reviews.map((review) => ({
    review_id: anonymizePII(String(review.review_id ?? "")),
    category: anonymizePII(String(review.category ?? "")),
    rating: Number(review.rating),
    review_text: getReviewText(review),
  }));

  const safePromptConfig = sanitizePromptConfig(promptConfig);
  const startedAt = Date.now();
  const thinkingConfig = buildThinkingConfig(model);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Classify the following ${sanitizedInput.length} UrbanCart customer reviews and return a JSON array matching the schema:\n\n${JSON.stringify(
        sanitizedInput,
        null,
        2
      )}`,
      config: {
        systemInstruction: buildSystemInstruction(safePromptConfig),
        responseMimeType: "application/json",
        responseSchema: BATCH_REVIEW_SCHEMA,
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    });

    const durationMs = Date.now() - startedAt;
    const rawText = (response.text ?? "[]").trim();
    let parsed = [];
    let parseError = null;

    try {
      parsed = JSON.parse(rawText);
      if (!Array.isArray(parsed)) {
        parseError = "Model returned JSON that is not an array.";
        parsed = [];
      }
    } catch (err) {
      parseError = `Failed to parse model JSON: ${err.message}`;
    }

    return {
      modelUsed: model,
      durationMs,
      rawText,
      results: parsed,
      parseError,
    };
  } catch (err) {
    throw formatGeminiError(err, model);
  }
}

export async function analyzeSingleReview({
  review,
  promptConfig,
  model = "gemini-3.1-flash-lite",
  thinkingLevelOverride,
}) {
  if (!ALLOWED_MODELS.includes(model)) {
    const err = new Error(`Unsupported model "${model}".`);
    err.status = 400;
    throw err;
  }

  const ai = getClient();
  const safePromptConfig = sanitizePromptConfig(promptConfig);

  const sanitizedReview = {
    review_id: anonymizePII(String(review.review_id ?? "")),
    category: anonymizePII(String(review.category ?? "")),
    rating: Number(review.rating),
    review_text: getReviewText(review),
  };

  let promptBody = `Analyse this single UrbanCart review and return a single JSON object:\n${JSON.stringify(
    sanitizedReview,
    null,
    2
  )}`;

  if (safePromptConfig && typeof safePromptConfig.task === "string") {
    const filledTask = safePromptConfig.task
      .replaceAll("{review_id}", sanitizedReview.review_id)
      .replaceAll("{category}", sanitizedReview.category)
      .replaceAll("{rating}", String(sanitizedReview.rating))
      .replaceAll("{review_text}", sanitizedReview.review_text);

    promptBody = `${filledTask}\n\nInput Review JSON:\n${JSON.stringify(
      sanitizedReview,
      null,
      2
    )}`;
  }

  const startedAt = Date.now();
  const thinkingConfig = thinkingLevelOverride
    ? { thinkingLevel: thinkingLevelOverride }
    : buildThinkingConfig(model);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: promptBody,
      config: {
        systemInstruction: buildSystemInstruction(safePromptConfig),
        responseMimeType: "application/json",
        responseSchema: SINGLE_REVIEW_SCHEMA,
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    });

    const durationMs = Date.now() - startedAt;
    const rawText = (response.text ?? "").trim();

    let parsed = null;
    let parseError = null;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      parseError = err.message;
    }

    return {
      modelUsed: model,
      durationMs,
      rawText,
      parsed,
      parseError,
    };
  } catch (err) {
    throw formatGeminiError(err, model);
  }
}

export async function compareModelsOnReview({
  review,
  promptConfig,
  fastModel = "gemini-3.1-flash-lite",
  reasoningModel = "gemini-4-hydrogen",
}) {
  const runOne = async (modelId, roleLabel, thinkingOverride) => {
    try {
      const res = await analyzeSingleReview({
        review,
        promptConfig,
        model: modelId,
        thinkingLevelOverride: thinkingOverride,
      });

      return {
        available: true,
        roleLabel,
        model: modelId,
        modelName: MODEL_PROFILES[modelId]?.label || modelId,
        durationMs: res.durationMs,
        rawText: res.rawText,
        parsed: res.parsed,
        error: res.parseError || null,
      };
    } catch (err) {
      const formatted = formatGeminiError(err, modelId);
      return {
        available: false,
        roleLabel,
        model: modelId,
        modelName: MODEL_PROFILES[modelId]?.label || modelId,
        durationMs: null,
        rawText: "",
        parsed: null,
        error: formatted.message || "Model unavailable or request failed.",
      };
    }
  };

  const [fastResult, reasoningResult] = await Promise.all([
    runOne(fastModel, "Fast-Response Model", ThinkingLevel.MINIMAL),
    runOne(reasoningModel, "Reasoning-Oriented Model", ThinkingLevel.HIGH),
  ]);

  return { fastResult, reasoningResult };
}

export async function generateSupportReply({
  review,
  predictedReason,
  model = "gemini-3.1-flash-lite",
}) {
  const chosenModel = ALLOWED_MODELS.includes(model)
    ? model
    : "gemini-3.1-flash-lite";
  const ai = getClient();

  const reviewText = getReviewText(review);
  const category = anonymizePII(String(review.category || "Fashion"));
  const rating = Number(review.rating || 1);
  const productName = anonymizePII(
    String(review.product_name || "your UrbanCart item")
  );
  const safeReviewId = anonymizePII(String(review.review_id ?? ""));
  const safePredictedReason = anonymizePII(String(predictedReason || ""));

  const systemInstruction = [
    "You are a senior Customer Support Specialist for UrbanCart (a Mumbai-based online marketplace for Fashion and Footwear).",
    "Write a professional, empathetic, polite, and relevant reply draft addressed to the customer.",
    "STRICT MANDATORY RESTRICTIONS — YOU MUST NEVER:",
    "1. Promise a refund or say a refund has been initiated.",
    "2. Guarantee a refund approval.",
    "3. Promise financial compensation, store credits, vouchers, or discounts.",
    "4. Guarantee a replacement or exchange approval.",
    "5. Invent delivery dates, courier timelines, or pickup commitments.",
    "6. Claim that any action (inspection, pickup, refund, replacement) has already been completed.",
    "Instead: acknowledge the exact issue mentioned in their review, express sincere apologies for the inconvenience, invite them to share their Order ID through UrbanCart's standard support channel / Orders section so a specialist can review eligibility and assist with next steps, and keep the reply concise (80-140 words).",
  ].join("\n");

  const userPrompt = [
    `Customer Review ID: ${safeReviewId}`,
    `Product: ${productName} (${category})`,
    `Star Rating: ${rating} / 5`,
    safePredictedReason
      ? `Identified Issue Category: ${safePredictedReason}`
      : "",
    `Customer Review Text: "${reviewText}"`,
    "",
    "Draft a customer-support reply following every restriction above.",
  ]
    .filter(Boolean)
    .join("\n");

  const startedAt = Date.now();
  try {
    const response = await ai.models.generateContent({
      model: chosenModel,
      contents: userPrompt,
      config: {
        systemInstruction,
        ...(chosenModel === "gemini-4-hydrogen"
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }),
      },
    });

    const durationMs = Date.now() - startedAt;
    const draft = (response.text ?? "").trim();

    return {
      draft,
      durationMs,
      modelUsed: chosenModel,
    };
  } catch (err) {
    throw formatGeminiError(err, chosenModel);
  }
}
