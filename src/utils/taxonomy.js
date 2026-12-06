// Shared taxonomy, prompt defaults, and deterministic utilities for UrbanCart AI

export const CATEGORIES = ["Fashion", "Footwear"];

export const RETURN_REASONS = [
  "Wrong Size / Fit",
  "Poor Product Quality",
  "Damaged Product",
  "Wrong Product Delivered",
  "Colour Mismatch",
  "Product Not as Described",
  "Delivery Issues",
  "Defective Product",
  "Uncomfortable Fit",
  "Material Quality",
  "Other / Unclear",
];

export const SENTIMENTS = ["Negative", "Neutral", "Positive"];

export const EVALUATION_STATUSES = [
  "Correct",
  "Partly Correct",
  "Wrong",
  "Unverifiable",
];

export const DEFAULT_PROMPT_BLOCKS = {
  id: "tpl-v2-strict",
  name: "v2 — Strict Taxonomy + Evidence",
  role: "You are a senior e-commerce quality and customer-feedback analyst for UrbanCart, a Mumbai-based online marketplace selling Fashion and Footwear.",
  context:
    "UrbanCart receives thousands of reviews across Fashion (apparel, kurtis, shirts, dresses, jeans) and Footwear (sneakers, sandals, heels, formal shoes, loafers). Management wants to identify which return reasons drive 1-star reviews and how complaint patterns differ between Fashion and Footwear.",
  task: "Analyse each customer review and extract its sentiment, the single most accurate return_reason from the approved taxonomy, and a verbatim supporting evidence quote from the review text.",
  constraints: [
    "Classify return_reason strictly as ONE of: Wrong Size / Fit, Poor Product Quality, Damaged Product, Wrong Product Delivered, Colour Mismatch, Product Not as Described, Delivery Issues, Defective Product, Uncomfortable Fit, Material Quality, Other / Unclear.",
    "Do NOT invent facts, order numbers, or quotes that do not appear in the review text.",
    "Preserve the exact review_id, category, and integer rating from the input.",
    "If a positive review has no complaint or return intent, classify sentiment as Positive and return_reason as Other / Unclear with brief supporting evidence.",
    "Do NOT reference expected labels or external assumptions.",
  ].join("\n"),
  examples: JSON.stringify(
    [
      {
        input: {
          review_id: "EX01",
          category: "Fashion",
          rating: 1,
          review_text:
            "Ordered size M kurti but the chest measurement is way too tight and sleeves barely fit.",
        },
        output: {
          review_id: "EX01",
          category: "Fashion",
          rating: 1,
          sentiment: "Negative",
          return_reason: "Wrong Size / Fit",
          evidence: "the chest measurement is way too tight and sleeves barely fit",
        },
      },
      {
        input: {
          review_id: "EX02",
          category: "Footwear",
          rating: 1,
          review_text:
            "The sole detached from the heel on the very first day I wore these loafers to office.",
        },
        output: {
          review_id: "EX02",
          category: "Footwear",
          rating: 1,
          sentiment: "Negative",
          return_reason: "Defective Product",
          evidence: "The sole detached from the heel on the very first day",
        },
      },
    ],
    null,
    2
  ),
  format:
    'Return valid JSON matching this exact schema: { "review_id": string, "category": "Fashion" | "Footwear", "rating": integer (1-5), "sentiment": "Negative" | "Neutral" | "Positive", "return_reason": string (from taxonomy), "evidence": string (short verbatim quote from review_text) }.',
};

export const PROMPT_TEMPLATES = [
  {
    id: "tpl-v1-baseline",
    name: "v1 — Baseline Classifier",
    role: "You are a customer review analyst for UrbanCart.",
    context: "UrbanCart sells Fashion and Footwear products in Mumbai.",
    task: "Read the review ({category}, {rating} stars): {review_text}. Determine sentiment, return reason, and evidence.",
    constraints:
      "Use one of the 11 standard UrbanCart return reasons. Output JSON only without markdown fences.",
    examples:
      '{"review_id":"R001","category":"Fashion","rating":1,"sentiment":"Negative","return_reason":"Wrong Size / Fit","evidence":"The size was too small."}',
    format:
      "JSON object with keys: review_id, category, rating, sentiment, return_reason, evidence.",
  },
  DEFAULT_PROMPT_BLOCKS,
  {
    id: "tpl-v3-edge-hardened",
    name: "v3 — Edge-Case & Footwear/Fashion Disambiguated",
    role: "You are a principal retail NLP classifier auditing UrbanCart Fashion and Footwear returns.",
    context:
      "Fashion complaints frequently involve sizing charts, dye/colour mismatch, thin/synthetic fabric (Material Quality), or altered product photos. Footwear complaints frequently involve painful arches/blisters (Uncomfortable Fit), wrong EU/UK sizing (Wrong Size / Fit), sole/zipper failure (Defective Product), or crushed boxes/scratches (Damaged Product).",
    task: "For the review ({review_id} | {category} | {rating}★): \"{review_text}\", assign sentiment, select the primary return_reason, and extract the shortest exact supporting phrase.",
    constraints: [
      "Distinguish carefully: 'Wrong Size / Fit' = ordered M got tight/loose measurements; 'Uncomfortable Fit' = right size on paper but hurts feet, pinches toes, hard sole, or stiff collar; 'Material Quality' = cheap fabric, itchy cloth, plastic-like faux leather; 'Defective Product' = broken zipper, sole peeling, missing buttons, torn seam out of the box.",
      "Never output return reasons outside the 11 allowed categories.",
      "Never fabricate evidence quotes not present in the input text.",
      "For 4-5 star reviews with no complaint, use sentiment 'Positive' and return_reason 'Other / Unclear'.",
    ].join("\n"),
    examples: DEFAULT_PROMPT_BLOCKS.examples,
    format: DEFAULT_PROMPT_BLOCKS.format,
  },
];

export function assemblePrompt(blocks, review) {
  const sample = review || {
    review_id: "R001",
    category: "Fashion",
    rating: 1,
    review_text: "Ordered XL linen shirt, fits like M and colour looks faded compared to photos.",
  };

  const replacePlaceholders = (text) =>
    String(text || "")
      .replaceAll("{review_id}", String(sample.review_id || ""))
      .replaceAll("{category}", String(sample.category || ""))
      .replaceAll("{rating}", String(sample.rating || ""))
      .replaceAll("{review_text}", String(sample.review_text || ""));

  return [
    `[1. ROLE]\n${replacePlaceholders(blocks.role)}`,
    `[2. CONTEXT]\n${replacePlaceholders(blocks.context)}`,
    `[3. TASK]\n${replacePlaceholders(blocks.task)}`,
    `[4. CONSTRAINTS]\n${replacePlaceholders(blocks.constraints)}`,
    `[5. EXAMPLES]\n${replacePlaceholders(blocks.examples)}`,
    `[6. FORMAT]\n${replacePlaceholders(blocks.format)}`,
    `[INPUT REVIEW]\n${JSON.stringify({
      review_id: sample.review_id,
      category: sample.category,
      rating: sample.rating,
      review_text: sample.cleaned_text || sample.review_text,
    })}`,
  ].join("\n\n");
}

// Strict validator for AI-generated JSON (single record or array)
export function validateReviewJson(rawInput) {
  const checks = [];
  let parsed = null;

  if (typeof rawInput === "string") {
    const cleaned = rawInput
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    try {
      parsed = JSON.parse(cleaned);
      checks.push({ field: "JSON Syntax", valid: true, detail: "Valid JSON structure parsed cleanly." });
    } catch (err) {
      checks.push({
        field: "JSON Syntax",
        valid: false,
        detail: `Invalid JSON: ${err.message}`,
      });
      return { isValid: false, parsed: null, checks };
    }
  } else if (rawInput && typeof rawInput === "object") {
    parsed = rawInput;
    checks.push({ field: "JSON Syntax", valid: true, detail: "Valid JSON object provided." });
  } else {
    checks.push({ field: "JSON Syntax", valid: false, detail: "Empty or non-object payload." });
    return { isValid: false, parsed: null, checks };
  }

  if (Array.isArray(parsed)) {
    checks.push({
      field: "Root Structure",
      valid: false,
      detail: "Expected a single JSON object, received an array.",
    });
    return { isValid: false, parsed, checks };
  }

  const requiredFields = [
    "review_id",
    "category",
    "rating",
    "sentiment",
    "return_reason",
    "evidence",
  ];

  for (const key of requiredFields) {
    const exists = Object.prototype.hasOwnProperty.call(parsed, key) && parsed[key] !== undefined && parsed[key] !== null;
    if (!exists) {
      checks.push({ field: key, valid: false, detail: `Missing required field "${key}".` });
    }
  }

  if (parsed.review_id !== undefined) {
    const ok = typeof parsed.review_id === "string" && parsed.review_id.trim().length > 0;
    checks.push({
      field: "review_id",
      valid: ok,
      detail: ok ? `Valid string ("${parsed.review_id}")` : "Must be a non-empty string.",
    });
  }

  if (parsed.category !== undefined) {
    const ok = CATEGORIES.includes(parsed.category);
    checks.push({
      field: "category",
      valid: ok,
      detail: ok
        ? `Valid category ("${parsed.category}")`
        : `Invalid category "${parsed.category}". Expected: ${CATEGORIES.join(" or ")}.`,
    });
  }

  if (parsed.rating !== undefined) {
    const ok = Number.isInteger(parsed.rating) && parsed.rating >= 1 && parsed.rating <= 5;
    checks.push({
      field: "rating",
      valid: ok,
      detail: ok ? `Valid integer (${parsed.rating})` : `Must be an integer 1–5 (got ${parsed.rating}).`,
    });
  }

  if (parsed.sentiment !== undefined) {
    const ok = SENTIMENTS.includes(parsed.sentiment);
    checks.push({
      field: "sentiment",
      valid: ok,
      detail: ok
        ? `Valid sentiment ("${parsed.sentiment}")`
        : `Invalid sentiment "${parsed.sentiment}". Expected: ${SENTIMENTS.join(", ")}.`,
    });
  }

  if (parsed.return_reason !== undefined) {
    const ok = RETURN_REASONS.includes(parsed.return_reason);
    checks.push({
      field: "return_reason",
      valid: ok,
      detail: ok
        ? `Valid taxonomy label ("${parsed.return_reason}")`
        : `Invalid return_reason "${parsed.return_reason}". Must match approved 11-label taxonomy.`,
    });
  }

  if (parsed.evidence !== undefined) {
    const ok = typeof parsed.evidence === "string" && parsed.evidence.trim().length >= 3;
    checks.push({
      field: "evidence",
      valid: ok,
      detail: ok ? `Valid supporting text (${parsed.evidence.length} chars)` : "Evidence must be a non-empty quote string.",
    });
  }

  const isValid = checks.every((c) => c.valid);
  return { isValid, parsed, checks };
}
