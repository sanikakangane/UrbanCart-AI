import "dotenv/config";
import http from "http";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import {
  ALLOWED_MODELS,
  MODEL_PROFILES,
  analyzeReviewBatch,
  analyzeSingleReview,
  compareModelsOnReview,
  generateSupportReply,
} from "./server/geminiService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "2mb" }));

function getErrorDetails(err: unknown): {
  status: number;
  message: string;
  quotaExceeded: boolean;
} {
  const status =
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    typeof (err as { status?: unknown }).status === "number"
      ? (err as { status: number }).status
      : 500;
  const quotaExceeded =
    typeof err === "object" &&
    err !== null &&
    "quotaExceeded" in err &&
    Boolean((err as { quotaExceeded?: unknown }).quotaExceeded);
  const message =
    err instanceof Error ? err.message : "Unexpected server error.";
  return { status, message, quotaExceeded };
}

// Health and available model metadata endpoint
app.get("/api/health", (_req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const apiKeyConfigured = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");
  res.json({
    ok: true,
    apiKeyConfigured,
    models: ALLOWED_MODELS.map(
      (id) => MODEL_PROFILES[id as keyof typeof MODEL_PROFILES]
    ),
  });
});

// Stage 2: Batch review classification
app.post("/api/analyze-batch", async (req, res) => {
  try {
    const { reviews, promptConfig, model } = req.body || {};
    if (!Array.isArray(reviews) || reviews.length === 0) {
      return res.status(400).json({ error: "reviews must be a non-empty array." });
    }
    if (reviews.length > 60) {
      return res
        .status(400)
        .json({ error: "Batch size exceeds maximum of 60 reviews per request." });
    }

    const chosenModel =
      typeof model === "string" && ALLOWED_MODELS.includes(model)
        ? model
        : "gemini-3.1-flash-lite";

    const result = await analyzeReviewBatch({
      reviews,
      promptConfig,
      model: chosenModel,
    });

    res.json(result);
  } catch (err) {
    console.error("[/api/analyze-batch] error:", err);
    const { status, message, quotaExceeded } = getErrorDetails(err);
    res.status(status).json({
      error: message || "Failed to classify review batch via Gemini API.",
      quotaExceeded,
    });
  }
});

// Section 5B / 5D: Single review JSON extraction + evaluation
app.post("/api/analyze-single", async (req, res) => {
  try {
    const { review, promptConfig, model } = req.body || {};
    if (!review || typeof review.review_text !== "string") {
      return res.status(400).json({ error: "A valid review object is required." });
    }

    const chosenModel =
      typeof model === "string" && ALLOWED_MODELS.includes(model)
        ? model
        : "gemini-3.1-flash-lite";

    const result = await analyzeSingleReview({
      review,
      promptConfig,
      model: chosenModel,
      thinkingLevelOverride: undefined,
    });

    res.json(result);
  } catch (err) {
    console.error("[/api/analyze-single] error:", err);
    const { status, message, quotaExceeded } = getErrorDetails(err);
    res.status(status).json({
      error: message || "Failed to run single review classification.",
      quotaExceeded,
    });
  }
});

// Section 5C: Side-by-side Fast vs Reasoning model comparison
app.post("/api/compare", async (req, res) => {
  try {
    const { review, promptConfig, fastModel, reasoningModel } = req.body || {};
    if (!review || typeof review.review_text !== "string") {
      return res.status(400).json({ error: "A valid review object is required." });
    }

    const result = await compareModelsOnReview({
      review,
      promptConfig,
      fastModel:
        typeof fastModel === "string" && ALLOWED_MODELS.includes(fastModel)
          ? fastModel
          : "gemini-3.1-flash-lite",
      reasoningModel:
        typeof reasoningModel === "string" && ALLOWED_MODELS.includes(reasoningModel)
          ? reasoningModel
          : "gemini-4-hydrogen",
    });

    res.json(result);
  } catch (err) {
    console.error("[/api/compare] error:", err);
    const { status, message } = getErrorDetails(err);
    res.status(status).json({
      error: message || "Failed to execute model comparison.",
    });
  }
});

// Section 4: Customer Support Reply Draft Assistant
app.post("/api/reply", async (req, res) => {
  try {
    const { review, predictedReason } = req.body || {};
    if (!review || typeof review.review_text !== "string") {
      return res.status(400).json({ error: "A valid review object is required." });
    }

    const result = await generateSupportReply({ review, predictedReason });
    res.json(result);
  } catch (err) {
    console.error("[/api/reply] error:", err);
    const { status, message } = getErrorDetails(err);
    res.status(status).json({
      error: message || "Failed to generate reply draft.",
    });
  }
});

const NO_HMR_VITE_CLIENT_SHIM = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay {}
`;

async function startServer() {
  const httpServer = http.createServer(app);
  const hmrDisabled = process.env.DISABLE_HMR === "true";

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled
          ? { hmr: false, ws: false }
          : { ws: { server: httpServer } }),
      },
      appType: "spa",
    });

    if (hmrDisabled) {
      app.get("/@vite/client", (_req, res) => {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.send(NO_HMR_VITE_CLIENT_SHIM);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`UrbanCart AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
