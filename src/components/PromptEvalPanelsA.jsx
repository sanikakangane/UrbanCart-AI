import React, { useState } from "react";
import {
  Play,
  Save,
  RotateCcw,
  Check,
  AlertTriangle,
  Loader2,
  XCircle,
} from "lucide-react";
import {
  PROMPT_TEMPLATES,
  EVALUATION_STATUSES,
  assemblePrompt,
  validateReviewJson,
} from "../utils/taxonomy.js";
import { formatReadableReviewText } from "../utils/csvAndCleaning.js";

// Sub-panel A: 6-Block Prompt Engineering + Templates + Version History
export function PromptEngineeringPanel({
  promptConfig,
  setPromptConfig,
  promptVersions,
  onSaveVersion,
  onRestoreVersion,
  rawReviews,
}) {
  const [versionNote, setVersionNote] = useState("");
  const [sampleIdx, setSampleIdx] = useState(0);
  const [savedNotice, setSavedNotice] = useState(false);
  const [activeBlockKey, setActiveBlockKey] = useState("role");
  const [previewTab, setPreviewTab] = useState("input"); // input | full

  const sampleReview = rawReviews[sampleIdx] || rawReviews[0];
  const fullPreview = assemblePrompt(promptConfig, sampleReview);

  const updateBlock = (key, value) => {
    setPromptConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    onSaveVersion(promptConfig, versionNote || "Manual prompt edit");
    setVersionNote("");
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const fields = [
    { key: "role", num: 1, title: "Role", hint: "Analyst persona & domain expertise" },
    { key: "context", num: 2, title: "Context", hint: "Marketplace & category background" },
    { key: "task", num: 3, title: "Task", hint: "Supports {review_id}, {category}, {rating}, {review_text}" },
    { key: "constraints", num: 4, title: "Constraints", hint: "Negative constraints & 11-label taxonomy" },
    { key: "examples", num: 5, title: "Examples", hint: "Few-shot JSON input/output pairs" },
    { key: "format", num: 6, title: "Output Format", hint: "Strict JSON schema instructions" },
  ];

  const activeField = fields.find((f) => f.key === activeBlockKey) || fields[0];
  const activeValue = promptConfig[activeField.key] || "";

  return (
    <div className="space-y-5">
      {/* Template Selector & Version Save Bar */}
      <div className="uc-card p-4 lg:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-[#A7B1A7]">Template:</label>
          <select
            value={promptConfig.id}
            onChange={(e) => {
              const found = PROMPT_TEMPLATES.find((t) => t.id === e.target.value);
              if (found) setPromptConfig({ ...found });
            }}
            className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
          >
            {PROMPT_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={versionNote}
            onChange={(e) => setVersionNote(e.target.value)}
            placeholder="Version note (e.g. Disambiguated Uncomfortable Fit)..."
            className="bg-[#111511] border border-[#2C352E] rounded-xl px-3.5 py-2 text-xs text-[#F5F5F0] placeholder-[#727C72] w-64 focus:outline-none focus:border-[#A3E635]"
          />
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
          >
            {savedNotice ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save Version</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3-Column Prompt Engineering Lab */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: 6 Prompt Builder Blocks */}
        <div className="lg:col-span-3 uc-card p-4 space-y-2.5">
          <div className="font-display text-sm font-semibold text-[#F5F5F0] pb-1">
            Prompt Builder
          </div>
          <div className="space-y-1.5">
            {fields.map((f) => {
              const selected = activeBlockKey === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setActiveBlockKey(f.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs transition-all cursor-pointer ${
                    selected
                      ? "bg-[#232B24] text-[#A3E635] border border-[#A3E635]/45 font-semibold"
                      : "bg-[#111511]/70 text-[#A7B1A7] border border-transparent hover:border-[#2C352E] hover:text-[#F5F5F0]"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono font-semibold shrink-0 ${
                      selected
                        ? "bg-[#A3E635] text-[#0F120F]"
                        : "bg-[#1D231E] text-[#A7B1A7]"
                    }`}
                  >
                    {f.num}
                  </span>
                  <span className="truncate">{f.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Active Block Editor */}
        <div className="lg:col-span-5 uc-card p-5 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
              {activeField.num}. {activeField.title}
            </h3>
            <span className="text-[11px] text-[#949E94]">
              {activeField.hint}
            </span>
          </div>

          <textarea
            rows={12}
            value={activeValue}
            onChange={(e) => updateBlock(activeField.key, e.target.value)}
            className="flex-1 w-full bg-[#111511] border border-[#2C352E] rounded-xl p-4 text-[13px] font-mono text-[#F5F5F0] leading-relaxed focus:outline-none focus:border-[#A3E635]"
          />

          <div className="flex items-center justify-between text-[11px] text-[#949E94]">
            <span>Placeholders: {"{review_id}"}, {"{category}"}, {"{rating}"}, {"{review_text}"}</span>
            <span className="font-mono tabular-nums">{activeValue.length} chars</span>
          </div>
        </div>

        {/* Right: Sample Input & Complete Prompt Preview */}
        <div className="lg:col-span-4 uc-card p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#273028] pb-2.5">
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setPreviewTab("input")}
                className={`font-medium pb-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  previewTab === "input"
                    ? "text-[#A3E635] border-b-2 border-[#A3E635]"
                    : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                }`}
              >
                Sample Input
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab("full")}
                className={`font-medium pb-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  previewTab === "full"
                    ? "text-[#A3E635] border-b-2 border-[#A3E635]"
                    : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                }`}
              >
                Complete Prompt
              </button>
            </div>

            <select
              value={sampleIdx}
              onChange={(e) => setSampleIdx(Number(e.target.value))}
              aria-label="Select sample review"
              className="bg-[#111511] border border-[#2C352E] rounded-lg px-2 py-1 text-[11px] text-[#A7B1A7] focus:outline-none focus:border-[#A3E635]"
            >
              {rawReviews.slice(0, 15).map((r, i) => (
                <option key={r.review_id} value={i}>
                  {r.review_id} ({r.category})
                </option>
              ))}
            </select>
          </div>

          {previewTab === "input" ? (
            <div className="flex-1 space-y-3 text-xs">
              <div className="uc-inset p-4 space-y-3">
                <div className="text-[#A7B1A7] leading-relaxed whitespace-pre-line">
                  <span className="text-[#949E94] font-medium block mb-1">Review Text</span>
                  <span className="text-[#F5F5F0] text-[13px]">
                    &ldquo;{formatReadableReviewText(sampleReview?.review_text || "", {
                      preserveNewlines: true,
                    })}&rdquo;
                  </span>
                </div>
                <div className="text-[#A7B1A7] pt-2.5 border-t border-[#232B24] flex items-center justify-between gap-2">
                  <span>
                    Category:{" "}
                    <span className={sampleReview?.category === "Fashion" ? "text-[#A3E635] font-medium" : "text-[#FF9B54] font-medium"}>
                      {sampleReview?.category}
                    </span>
                  </span>
                  <span>
                    Rating:{" "}
                    <span className={`font-mono font-semibold ${sampleReview?.category === "Fashion" ? "text-[#A3E635]" : "text-[#FF9B54]"}`}>
                      {sampleReview?.rating}★
                    </span>
                  </span>
                </div>
              </div>
              <div className="text-[11px] text-[#949E94] leading-relaxed">
                Switch to &ldquo;Complete Prompt&rdquo; to inspect the full 6-block assembled prompt with substituted placeholders.
              </div>
            </div>
          ) : (
            <pre className="flex-1 uc-inset p-4 text-xs font-mono text-[#D0D6D0] leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
              {fullPreview}
            </pre>
          )}
        </div>
      </div>

      {/* Prompt Version History */}
      <div className="uc-card p-5 space-y-3.5">
        <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
          Prompt Version History ({promptVersions.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
          {promptVersions.map((v) => (
            <div
              key={v.versionId}
              className="uc-inset p-3.5 flex items-start justify-between gap-3 text-xs"
            >
              <div className="space-y-1 min-w-0">
                <div className="font-semibold text-[#F5F5F0] truncate">
                  {v.label}
                </div>
                <div className="text-[#A7B1A7] line-clamp-2">{v.note}</div>
                <div className="text-[11px] text-[#727C72] font-mono">
                  {v.timestamp}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRestoreVersion(v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A201B] border border-[#2C352E] text-[11px] font-medium text-[#A3E635] hover:border-[#A3E635] shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Sub-panel B: JSON Validation
export function JsonValidationPanel({ rawReviews, promptConfig }) {
  const [selectedId, setSelectedId] = useState(rawReviews[0]?.review_id || "R001");
  const [rawJsonInput, setRawJsonInput] = useState("");
  const [validationResult, setValidationResult] = useState(null);
  const [isTesting, setIsTesting] = useState(false);
  const [apiError, setApiError] = useState(null);

  const selectedReview =
    rawReviews.find((r) => r.review_id === selectedId) || rawReviews[0];

  const handleRunLiveJson = async () => {
    if (!selectedReview) return;
    setIsTesting(true);
    setApiError(null);
    try {
      const res = await fetch("/api/analyze-single", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          review: {
            review_id: selectedReview.review_id,
            category: selectedReview.category,
            rating: selectedReview.rating,
            review_text: selectedReview.review_text,
          },
          promptConfig,
          model: "gemini-3.1-flash-lite",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "API call failed");
      }
      setRawJsonInput(data.rawText || "");
      setValidationResult(validateReviewJson(data.rawText || ""));
    } catch (err) {
      setApiError(err.message);
    } finally {
      setIsTesting(false);
    }
  };

  const handleValidateManual = (textOverride) => {
    const target = textOverride !== undefined ? textOverride : rawJsonInput;
    setValidationResult(validateReviewJson(target));
  };

  const handleLoadInvalidSample = () => {
    const broken = JSON.stringify(
      {
        review_id: "R001",
        category: "Apparel",
        rating: "one",
        sentiment: "Angry",
        return_reason: "Bad Sizing",
      },
      null,
      2
    );
    setRawJsonInput(broken);
    setValidationResult(validateReviewJson(broken));
  };

  return (
    <div className="space-y-4">
      <div className="uc-card p-4 lg:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
          >
            {rawReviews.slice(0, 40).map((r) => (
              <option key={r.review_id} value={r.review_id}>
                {r.review_id} · {r.category} · {r.rating}★
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isTesting}
            onClick={handleRunLiveJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
          >
            {isTesting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>Generate & Validate Live JSON</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleLoadInvalidSample}
          className="px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#A7B1A7] hover:text-[#F5F5F0] hover:border-[#4F5B50] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Test Invalid JSON Handling
        </button>
      </div>

      {apiError && (
        <div className="bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl p-3.5 text-xs text-[#FF9B54]">
          {apiError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 uc-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
              Raw JSON Payload (Editable)
            </h3>
            <button
              type="button"
              onClick={() => handleValidateManual()}
              className="text-xs font-semibold text-[#A3E635] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Re-Validate JSON
            </button>
          </div>
          <textarea
            rows={14}
            value={rawJsonInput}
            onChange={(e) => setRawJsonInput(e.target.value)}
            placeholder="Click 'Generate & Validate Live JSON' to inspect actual Gemini output..."
            className="w-full bg-[#111511] border border-[#2C352E] rounded-xl p-4 text-[13px] font-mono text-[#F5F5F0] leading-relaxed focus:outline-none focus:border-[#A3E635]"
          />
        </div>

        <div className="lg:col-span-6 uc-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
              Schema & Taxonomy Validation Checks
            </h3>
            {validationResult && (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  validationResult.isValid ? "text-[#A3E635]" : "text-[#FF9B54]"
                }`}
              >
                {validationResult.isValid ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>All checks passed</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Validation failed</span>
                  </>
                )}
              </span>
            )}
          </div>

          {!validationResult ? (
            <div className="py-16 text-center text-xs text-[#949E94]">
              Generate live JSON or test a sample payload to view field-level schema checks.
            </div>
          ) : (
            <div className="divide-y divide-[#232B24] border border-[#2C352E] rounded-xl overflow-hidden">
              {validationResult.checks.map((c, idx) => (
                <div
                  key={idx}
                  className="px-4 py-3 bg-[#111511] flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono text-[#F5F5F0]">{c.field}</div>
                    <div className="text-[#A7B1A7]">{c.detail}</div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                      c.valid ? "text-[#A3E635]" : "text-[#FF9B54]"
                    }`}
                  >
                    {c.valid ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Pass</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Fail</span>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Sub-panel C: Side-by-Side Model Comparison
export function ModelComparisonPanel({
  rawReviews,
  promptConfig,
  comparisonHistory,
  setComparisonHistory,
}) {
  const [selectedId, setSelectedId] = useState("R023");
  const [isComparing, setIsComparing] = useState(false);
  const [error, setError] = useState(null);

  const selectedReview =
    rawReviews.find((r) => r.review_id === selectedId) || rawReviews[0];

  const handleCompare = async () => {
    if (!selectedReview) return;
    setIsComparing(true);
    setError(null);

    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          review: {
            review_id: selectedReview.review_id,
            category: selectedReview.category,
            rating: selectedReview.rating,
            review_text: selectedReview.review_text,
          },
          promptConfig,
          fastModel: "gemini-3.1-flash-lite",
          reasoningModel: "gemini-4-hydrogen",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Comparison request failed");
      }

      const fastCheck = data.fastResult?.rawText
        ? validateReviewJson(data.fastResult.rawText)
        : { isValid: false };
      const reasonCheck = data.reasoningResult?.rawText
        ? validateReviewJson(data.reasoningResult.rawText)
        : { isValid: false };

      const record = {
        runId: `CMP-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(),
        review_id: selectedReview.review_id,
        category: selectedReview.category,
        expected: selectedReview.expected_return_reason || "Unlabelled",
        fast: {
          ...data.fastResult,
          jsonValid: fastCheck.isValid,
          matchesExpected:
            selectedReview.expected_return_reason &&
            data.fastResult?.parsed?.return_reason ===
              selectedReview.expected_return_reason,
        },
        reasoning: {
          ...data.reasoningResult,
          jsonValid: reasonCheck.isValid,
          matchesExpected:
            selectedReview.expected_return_reason &&
            data.reasoningResult?.parsed?.return_reason ===
              selectedReview.expected_return_reason,
        },
      };

      setComparisonHistory((prev) => [record, ...prev]);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsComparing(false);
    }
  };

  const latest = comparisonHistory[0];

  return (
    <div className="space-y-4">
      <div className="uc-card p-4 lg:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
            Fast-Response vs Reasoning-Oriented Model Comparison
          </h3>
          <p className="text-xs text-[#A7B1A7]">
            Compares <span className="font-mono text-[#F5F5F0]">gemini-3.1-flash-lite</span> (minimal thinking) vs{" "}
            <span className="font-mono text-[#F5F5F0]">gemini-4-hydrogen</span> (high thinking) on identical prompt & input.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
          >
            {rawReviews.slice(0, 45).map((r) => (
              <option key={r.review_id} value={r.review_id}>
                {r.review_id} · {r.category} · {r.rating}★
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isComparing}
            onClick={handleCompare}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
          >
            {isComparing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{isComparing ? "Running Both Models..." : "Run Comparison"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl p-3.5 text-xs text-[#FF9B54]">
          {error}
        </div>
      )}

      {latest ? (
        <div className="space-y-4">
          {/* Grouped Visual Bar Comparison from recorded history */}
          {(() => {
            const totalRuns = comparisonHistory.length;
            const fastAvail = comparisonHistory.filter((r) => r.fast.available);
            const reasonAvail = comparisonHistory.filter((r) => r.reasoning.available);

            const fastHasData = fastAvail.length > 0;
            const reasonHasData = reasonAvail.length > 0;

            const fastJsonPct = fastHasData
              ? (fastAvail.filter((r) => r.fast.jsonValid).length / fastAvail.length) * 100
              : null;
            const reasonJsonPct = reasonHasData
              ? (reasonAvail.filter((r) => r.reasoning.jsonValid).length / reasonAvail.length) * 100
              : null;

            const fastAccPct = fastHasData
              ? (fastAvail.filter((r) => r.fast.matchesExpected).length / fastAvail.length) * 100
              : null;
            const reasonAccPct = reasonHasData
              ? (reasonAvail.filter((r) => r.reasoning.matchesExpected).length / reasonAvail.length) * 100
              : null;

            const fastAvgMs = fastHasData
              ? Math.round(fastAvail.reduce((s, r) => s + (r.fast.durationMs || 0), 0) / fastAvail.length)
              : null;
            const reasonAvgMs = reasonHasData
              ? Math.round(reasonAvail.reduce((s, r) => s + (r.reasoning.durationMs || 0), 0) / reasonAvail.length)
              : null;

            const maxMs = Math.max(fastAvgMs || 0, reasonAvgMs || 0, 1);
            const fastSpeedBar = fastAvgMs !== null ? Math.max(18, 100 - (fastAvgMs / (maxMs * 1.15)) * 60) : null;
            const reasonSpeedBar = reasonAvgMs !== null ? Math.max(18, 100 - (reasonAvgMs / (maxMs * 1.15)) * 60) : null;

            return (
              <div className="uc-card p-5 lg:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-semibold text-[#F5F5F0]">
                      Measured Model Comparison ({totalRuns} run{totalRuns > 1 ? "s" : ""})
                    </h4>
                    <p className="text-xs text-[#A7B1A7] mt-0.5 tabular-nums">
                      Fast available: {fastAvail.length}/{totalRuns} · Reasoning available: {reasonAvail.length}/{totalRuns}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-[#A7B1A7]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#A3E635]" />
                      Fast Model
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#FF9B54]" />
                      Reasoning Model
                    </span>
                  </div>
                </div>

                {(!fastHasData || !reasonHasData) && (
                  <div className="bg-[#281E17] border border-[#FF9B54]/60 rounded-xl px-3.5 py-2.5 text-xs text-[#FF9B54] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {!reasonHasData && !fastHasData
                        ? "Both models were unavailable in the recorded runs."
                        : `${!reasonHasData ? "Reasoning Model" : "Fast Model"} was unavailable during recorded runs (e.g. API quota limit). Unavailable metrics are marked N/A instead of 0%.`}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-6 items-end h-40 pt-2 border-b border-[#273028] pb-3">
                  {[
                    {
                      label: "Expected Match",
                      fastVal: fastAccPct,
                      reasonVal: reasonAccPct,
                      fastText: fastAccPct !== null ? `${fastAccPct.toFixed(0)}%` : "N/A",
                      reasonText: reasonAccPct !== null ? `${reasonAccPct.toFixed(0)}%` : "N/A",
                    },
                    {
                      label: "JSON Validity",
                      fastVal: fastJsonPct,
                      reasonVal: reasonJsonPct,
                      fastText: fastJsonPct !== null ? `${fastJsonPct.toFixed(0)}%` : "N/A",
                      reasonText: reasonJsonPct !== null ? `${reasonJsonPct.toFixed(0)}%` : "N/A",
                    },
                    {
                      label: "Avg Latency (ms)",
                      fastVal: fastSpeedBar,
                      reasonVal: reasonSpeedBar,
                      fastText: fastAvgMs !== null ? `${fastAvgMs}ms` : "N/A",
                      reasonText: reasonAvgMs !== null ? `${reasonAvgMs}ms` : "N/A",
                    },
                  ].map((m) => (
                    <div key={m.label} className="flex flex-col items-center h-full justify-end gap-2">
                      <div className="flex items-end gap-3 h-24">
                        <div className="flex flex-col items-center gap-1 h-full justify-end">
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              m.fastVal !== null ? "text-[#A3E635]" : "text-[#949E94]"
                            }`}
                          >
                            {m.fastText}
                          </span>
                          {m.fastVal !== null ? (
                            <div
                              className="w-7 rounded-t-md bg-[#A3E635]"
                              style={{ height: `${Math.max(8, m.fastVal)}%` }}
                            />
                          ) : (
                            <div
                              className="w-7 h-5 rounded-t-md border border-dashed border-[#4F5B50] bg-transparent"
                              title="Model unavailable"
                            />
                          )}
                        </div>
                        <div className="flex flex-col items-center gap-1 h-full justify-end">
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              m.reasonVal !== null ? "text-[#FF9B54]" : "text-[#949E94]"
                            }`}
                          >
                            {m.reasonText}
                          </span>
                          {m.reasonVal !== null ? (
                            <div
                              className="w-7 rounded-t-md bg-[#FF9B54]"
                              style={{ height: `${Math.max(8, m.reasonVal)}%` }}
                            />
                          ) : (
                            <div
                              className="w-7 h-5 rounded-t-md border border-dashed border-[#4F5B50] bg-transparent"
                              title="Model unavailable"
                            />
                          )}
                        </div>
                      </div>
                      <span className="text-xs text-[#A7B1A7] font-medium">{m.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[latest.fast, latest.reasoning].map((m, idx) => (
              <div key={idx} className="uc-card p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-2 border-b border-[#273028] pb-3">
                  <div>
                    <div className="text-xs text-[#949E94]">{m.roleLabel}</div>
                    <div className="font-display text-sm font-semibold text-[#F5F5F0] mt-0.5">
                      {m.modelName}{" "}
                      <span className="font-mono text-xs text-[#727C72] font-normal">({m.model})</span>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#A3E635] tabular-nums">
                    {m.durationMs !== null ? `${m.durationMs} ms` : "Unavailable"}
                  </span>
                </div>

                {!m.available ? (
                  <div className="bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl p-3.5 text-xs text-[#FF9B54]">
                    Model unavailable: {m.error}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="uc-inset p-3">
                        <div className="text-[#949E94]">JSON Validity</div>
                        <div
                          className={`font-semibold mt-1 ${
                            m.jsonValid ? "text-[#A3E635]" : "text-[#FF9B54]"
                          }`}
                        >
                          {m.jsonValid ? "Valid JSON" : "Invalid JSON"}
                        </div>
                      </div>
                      <div className="uc-inset p-3">
                        <div className="text-[#949E94]">Expected Match ({latest.expected})</div>
                        <div
                          className={`font-semibold mt-1 ${
                            m.matchesExpected ? "text-[#A3E635]" : "text-[#FF9B54]"
                          }`}
                        >
                          {latest.expected === "Unlabelled"
                            ? "Unlabelled"
                            : m.matchesExpected
                            ? "Correct"
                            : `Got: ${m.parsed?.return_reason || "—"}`}
                        </div>
                      </div>
                    </div>
                    <pre className="uc-inset p-3.5 text-[11px] font-mono text-[#A7B1A7] overflow-x-auto max-h-60">
                      {m.rawText}
                    </pre>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="uc-card p-12 text-center text-xs text-[#949E94]">
          Click &ldquo;Run Comparison&rdquo; to execute both models on the selected review and record actual latency and accuracy.
        </div>
      )}

      {comparisonHistory.length > 0 && (
        <div className="uc-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#273028] font-display text-sm font-semibold text-[#F5F5F0]">
            Recorded Comparison History ({comparisonHistory.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#141915] border-b border-[#2C352E] text-[11px] font-semibold text-[#949E94]">
                  <th className="py-3 px-4">Review</th>
                  <th className="py-3 px-4">Expected</th>
                  <th className="py-3 px-4">Fast Model Output & Time</th>
                  <th className="py-3 px-4">Reasoning Model Output & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232B24]">
                {comparisonHistory.map((row) => (
                  <tr key={row.runId} className="hover:bg-[#1E251F] transition-colors">
                    <td className="py-3 px-4 font-mono text-[#F5F5F0]">
                      {row.review_id} ({row.category})
                    </td>
                    <td className="py-3 px-4 text-[#A7B1A7]">{row.expected}</td>
                    <td className="py-3 px-4 font-mono text-[#A3E635] tabular-nums">
                      {row.fast.available
                        ? `${row.fast.parsed?.return_reason || "—"} (${row.fast.durationMs}ms)`
                        : <span className="text-[#FF9B54]">Unavailable</span>}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {row.reasoning.available ? (
                        <span className="text-[#A3E635]">
                          {`${row.reasoning.parsed?.return_reason || "—"} (${row.reasoning.durationMs}ms)`}
                        </span>
                      ) : (
                        <span className="text-[#FF9B54]">Unavailable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// Sub-panel D: 30 Test Cases Validation + 10 Repeated Runs Consistency Tracker
export function ValidationTestingPanel({
  testCases,
  setTestCases,
  repeatedRuns,
  setRepeatedRuns,
  promptConfig,
  rawReviews,
}) {
  const [isRunningBatch, setIsRunningBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState("");
  const [evalModel, setEvalModel] = useState("gemini-3.1-flash-lite");
  const [repeatTargetId, setRepeatTargetId] = useState("R023");
  const [isRunningRepeat, setIsRunningRepeat] = useState(false);
  const [repeatProgress, setRepeatProgress] = useState(0);
  const [error, setError] = useState(null);

  const runTestCaseList = async (indices) => {
    setIsRunningBatch(true);
    setError(null);
    const nextCases = [...testCases];

    try {
      if (indices.length === 1) {
        const idx = indices[0];
        const tc = nextCases[idx];
        setBatchProgress(`Running ${tc.test_id}...`);

        const res = await fetch("/api/analyze-single", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            review: {
              review_id: tc.review_id,
              category: tc.category,
              rating: tc.rating,
              review_text: tc.input_text,
            },
            promptConfig,
            model: evalModel,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Failed on ${tc.test_id}`);
        }

        const check = validateReviewJson(data.rawText || "");
        const predicted = data.parsed?.return_reason || "";
        const exactMatch =
          check.isValid && predicted === tc.expected_result;

        nextCases[idx] = {
          ...tc,
          actual_result: predicted || data.rawText,
          actual_evidence: data.parsed?.evidence || "",
          json_valid: check.isValid,
          status: !check.isValid
            ? "Unverifiable"
            : exactMatch
            ? "Correct"
            : "Wrong",
          notes: exactMatch
            ? `Matched expected (${data.durationMs}ms).`
            : `Expected "${tc.expected_result}", model output "${predicted}". Review manually.`,
        };
        setTestCases([...nextCases]);
      } else {
        const CHUNK_SIZE = 15;
        for (let start = 0; start < indices.length; start += CHUNK_SIZE) {
          const chunkIndices = indices.slice(start, start + CHUNK_SIZE);
          setBatchProgress(
            `Running cases ${start + 1}–${start + chunkIndices.length} of ${indices.length}...`
          );

          const payloadReviews = chunkIndices.map((idx) => {
            const tc = nextCases[idx];
            return {
              review_id: tc.review_id,
              category: tc.category,
              rating: tc.rating,
              review_text: tc.input_text,
            };
          });

          const res = await fetch("/api/analyze-batch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              reviews: payloadReviews,
              promptConfig,
              model: evalModel,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Batch evaluation request failed.");
          }

          const byId = new Map(
            (data.results || []).map((item) => [item.review_id, item])
          );

          for (const idx of chunkIndices) {
            const tc = nextCases[idx];
            const item = byId.get(tc.review_id);
            if (!item) {
              nextCases[idx] = {
                ...tc,
                status: "Unverifiable",
                notes: "No matching item returned in batch response.",
              };
              continue;
            }
            const check = validateReviewJson(item);
            const predicted = item.return_reason || "";
            const exactMatch =
              check.isValid && predicted === tc.expected_result;

            nextCases[idx] = {
              ...tc,
              actual_result: predicted,
              actual_evidence: item.evidence || "",
              json_valid: check.isValid,
              status: !check.isValid
                ? "Unverifiable"
                : exactMatch
                ? "Correct"
                : "Wrong",
              notes: exactMatch
                ? `Matched expected (${evalModel}).`
                : `Expected "${tc.expected_result}", model output "${predicted}". Review manually.`,
            };
          }
          setTestCases([...nextCases]);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsRunningBatch(false);
      setBatchProgress("");
    }
  };

  const updateTestCaseField = (idx, field, val) => {
    setTestCases((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  // Counts strictly from actual statuses
  const statusCounts = EVALUATION_STATUSES.reduce((acc, st) => {
    acc[st] = testCases.filter((t) => t.status === st).length;
    return acc;
  }, {});
  const testedCount = testCases.filter((t) => t.actual_result !== "").length;

  // 10 Repeated Executions
  const handleRun10Repeats = async () => {
    const rev = rawReviews.find((r) => r.review_id === repeatTargetId) || rawReviews[0];
    if (!rev) return;

    setIsRunningRepeat(true);
    setError(null);
    setRepeatProgress(0);
    const runs = [];

    try {
      for (let i = 1; i <= 10; i++) {
        const res = await fetch("/api/analyze-single", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            review: {
              review_id: rev.review_id,
              category: rev.category,
              rating: rev.rating,
              review_text: rev.review_text,
            },
            promptConfig,
            model: evalModel,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Run #${i} failed`);
        }

        const check = validateReviewJson(data.rawText || "");
        runs.push({
          runNumber: i,
          review_id: rev.review_id,
          durationMs: data.durationMs,
          return_reason: data.parsed?.return_reason || "Parse Error",
          evidence: data.parsed?.evidence || "",
          jsonValid: check.isValid,
          hallucinationFlag: false,
          notes: "",
        });
        setRepeatProgress(i);
        setRepeatedRuns([...runs]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsRunningRepeat(false);
    }
  };

  const updateRepeatRun = (idx, field, val) => {
    setRepeatedRuns((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r))
    );
  };

  // Compute mode consistency for repeated runs
  const modeReason = (() => {
    if (repeatedRuns.length === 0) return null;
    const freq = {};
    for (const r of repeatedRuns) {
      freq[r.return_reason] = (freq[r.return_reason] || 0) + 1;
    }
    return Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
  })();

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl p-3.5 text-xs text-[#FF9B54] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 30 Test Cases Evaluation Workspace */}
      <div className="uc-card overflow-hidden">
        <div className="p-5 border-b border-[#273028] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F5F5F0]">
              Validation Workspace ({testCases.length} Test Cases · {testedCount} Executed)
            </h3>
            <p className="text-xs text-[#949E94] mt-1 tabular-nums">
              Correct: <span className="text-[#A3E635] font-medium">{statusCounts.Correct}</span> · Partly Correct: {statusCounts["Partly Correct"]} · Wrong: <span className="text-[#FF9B54] font-medium">{statusCounts.Wrong}</span> · Unverifiable/Untested: {statusCounts.Unverifiable}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={evalModel}
              onChange={(e) => setEvalModel(e.target.value)}
              className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
            >
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite</option>
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
            </select>
            <button
              type="button"
              disabled={isRunningBatch}
              onClick={() => {
                const untested = testCases
                  .map((t, i) => (t.actual_result === "" ? i : -1))
                  .filter((i) => i !== -1)
                  .slice(0, 10);
                runTestCaseList(
                  untested.length > 0 ? untested : [0, 1, 2, 3, 4]
                );
              }}
              className="px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#F5F5F0] hover:border-[#A3E635]/60 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run Next 10 Cases
            </button>
            <button
              type="button"
              disabled={isRunningBatch}
              onClick={() => runTestCaseList(testCases.map((_, i) => i))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
            >
              {isRunningBatch ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{batchProgress || "Run All 30 Cases"}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[440px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#141915] border-b border-[#2C352E] text-[11px] font-semibold text-[#949E94]">
              <tr>
                <th className="py-3 px-3">Case</th>
                <th className="py-3 px-3 min-w-[220px]">Input Review</th>
                <th className="py-3 px-3">Expected</th>
                <th className="py-3 px-3">Actual Output</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 min-w-[180px]">Evaluator Notes</th>
                <th className="py-3 px-3 text-right">Run</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232B24]">
              {testCases.map((tc, idx) => (
                <tr key={tc.test_id} className="hover:bg-[#1E251F] transition-colors">
                  <td className="py-3.5 px-3.5 font-mono text-[#F5F5F0] whitespace-nowrap align-top">
                    {tc.test_id}
                    <div className="text-[11px] mt-0.5">
                      <span className="text-[#949E94]">{tc.review_id}</span>
                      {" · "}
                      <span className={tc.category === "Fashion" ? "text-[#A3E635]" : "text-[#FF9B54]"}>
                        {tc.category} {tc.rating}★
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3.5 text-[#D0D6D0] align-top max-w-sm leading-relaxed">
                    <div className="line-clamp-3">
                      {formatReadableReviewText(tc.input_text)}
                    </div>
                  </td>
                  <td className="py-3.5 px-3.5 text-[#F5F5F0] whitespace-nowrap align-top">
                    {tc.expected_result}
                  </td>
                  <td className="py-3.5 px-3.5 whitespace-nowrap align-top">
                    {tc.actual_result ? (
                      <span className="text-[#A3E635] font-medium">{tc.actual_result}</span>
                    ) : (
                      <span className="text-[#949E94]">Not run</span>
                    )}
                  </td>
                  <td className="py-3 px-3 align-top">
                    <select
                      value={tc.status}
                      onChange={(e) =>
                        updateTestCaseField(idx, "status", e.target.value)
                      }
                      className="bg-[#111511] border border-[#2C352E] rounded-lg px-2 py-1 text-xs text-[#F5F5F0]"
                    >
                      {EVALUATION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-3 align-top">
                    <input
                      type="text"
                      value={tc.notes}
                      onChange={(e) =>
                        updateTestCaseField(idx, "notes", e.target.value)
                      }
                      className="w-full bg-[#111511] border border-[#2C352E] rounded-lg px-2.5 py-1 text-xs text-[#A7B1A7]"
                    />
                  </td>
                  <td className="py-3 px-3 text-right align-top">
                    <button
                      type="button"
                      disabled={isRunningBatch}
                      onClick={() => runTestCaseList([idx])}
                      className="text-xs font-medium text-[#A3E635] hover:underline cursor-pointer disabled:opacity-40"
                    >
                      Test
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 10 Repeated Prompt Executions Consistency Tracker */}
      <div className="uc-card overflow-hidden">
        <div className="p-5 border-b border-[#273028] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F5F5F0]">
              10 Repeated Prompt Executions — Consistency & Hallucination Audit
            </h3>
            <p className="text-xs text-[#949E94] mt-1">
              {repeatedRuns.length > 0 && modeReason
                ? `Completed ${repeatedRuns.length}/10 runs · Mode: "${modeReason[0]}" (${modeReason[1]}/${repeatedRuns.length} runs, ${((modeReason[1] / repeatedRuns.length) * 100).toFixed(0)}% consistency)`
                : "Execute the active prompt 10 times on the same review to measure output stability and evidence fidelity."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={repeatTargetId}
              onChange={(e) => setRepeatTargetId(e.target.value)}
              className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
            >
              {rawReviews.slice(0, 30).map((r) => (
                <option key={r.review_id} value={r.review_id}>
                  {r.review_id} · {r.category} ({r.rating}★)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isRunningRepeat}
              onClick={handleRun10Repeats}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
            >
              {isRunningRepeat ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>
                {isRunningRepeat
                  ? `Running (${repeatProgress}/10)...`
                  : "Run 10 Repeated Executions"}
              </span>
            </button>
          </div>
        </div>

        {repeatedRuns.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#949E94]">
            No repeated execution runs recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#141915] border-b border-[#2C352E] text-[11px] font-semibold text-[#949E94]">
                  <th className="py-3 px-3">Run #</th>
                  <th className="py-3 px-3">Latency</th>
                  <th className="py-3 px-3">Predicted Return Reason</th>
                  <th className="py-3 px-3">Evidence Quote</th>
                  <th className="py-3 px-3">Hallucination?</th>
                  <th className="py-3 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232B24]">
                {repeatedRuns.map((run, idx) => (
                  <tr key={run.runNumber} className="hover:bg-[#1E251F] transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[#F5F5F0] tabular-nums">
                      #{run.runNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#A7B1A7] tabular-nums">
                      {run.durationMs}ms
                    </td>
                    <td className="py-2.5 px-3 text-[#A3E635] font-medium">
                      {run.return_reason}
                    </td>
                    <td className="py-2.5 px-3 text-[#A7B1A7] max-w-xs truncate">
                      {run.evidence}
                    </td>
                    <td className="py-2.5 px-3">
                      <label className="inline-flex items-center gap-1.5 text-[#A7B1A7] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={run.hallucinationFlag}
                          onChange={(e) =>
                            updateRepeatRun(idx, "hallucinationFlag", e.target.checked)
                          }
                          className="accent-[#FF9B54]"
                        />
                        <span>Flag</span>
                      </label>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        value={run.notes}
                        onChange={(e) =>
                          updateRepeatRun(idx, "notes", e.target.value)
                        }
                        placeholder="Reviewer note..."
                        className="w-full bg-[#111511] border border-[#2C352E] rounded-lg px-2.5 py-1 text-xs text-[#A7B1A7]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
