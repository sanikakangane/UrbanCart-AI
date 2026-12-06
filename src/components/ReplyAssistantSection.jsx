import React, { useMemo, useState } from "react";
import {
  Search,
  Send,
  Copy,
  Check,
  RefreshCw,
  AlertTriangle,
  Loader2,
  Star,
  ArrowRight,
} from "lucide-react";
import { formatReadableReviewText } from "../utils/csvAndCleaning.js";

const FORBIDDEN_PATTERNS = [
  { label: "Refund promise", regex: /\b(full refund|refund approved|will refund|issue a refund|initiate.*refund|refund.*processed)\b/i },
  { label: "Compensation promise", regex: /\b(compensation|voucher|store credit|discount code|gift card)\b/i },
  { label: "Replacement guarantee", regex: /\b(guarantee.*replacement|will replace|sending a replacement|free replacement confirmed)\b/i },
  { label: "Delivery commitment", regex: /\b(delivered by|arrive within \d+ (hours|days)|pickup tomorrow|guaranteed delivery)\b/i },
  { label: "False completion claim", regex: /\b(have already refunded|have already shipped|has been completed|already dispatched)\b/i },
];

function StarIcons({ rating, category }) {
  const n = Math.max(0, Math.min(5, Number(rating) || 0));
  const filledClass =
    category === "Footwear"
      ? "text-[#FF9B54] fill-[#FF9B54]"
      : "text-[#A3E635] fill-[#A3E635]";
  return (
    <div
      className="inline-flex items-center gap-0.5"
      aria-label={`${n} out of 5 stars (${category || "Review"})`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${
            i <= n ? filledClass : "text-[#343C34]"
          }`}
        />
      ))}
    </div>
  );
}

export default function ReplyAssistantSection({
  rawReviews,
  stage2Results,
  initialSelectedReviewId,
}) {
  const [search, setSearch] = useState("");
  const [onlyNegative, setOnlyNegative] = useState(true);
  const [selectedId, setSelectedId] = useState(
    initialSelectedReviewId || rawReviews[0]?.review_id || ""
  );
  const [draft, setDraft] = useState("");
  const [hasGenerated, setHasGenerated] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [meta, setMeta] = useState(null);

  React.useEffect(() => {
    if (initialSelectedReviewId) {
      setSelectedId(initialSelectedReviewId);
      setOnlyNegative(false);
    }
  }, [initialSelectedReviewId]);

  const aiMap = useMemo(() => {
    const map = new Map();
    for (const item of stage2Results || []) {
      map.set(item.review_id, item);
    }
    return map;
  }, [stage2Results]);

  const selectableReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rawReviews.filter((r) => {
      if (onlyNegative && Number(r.rating) > 2) return false;
      if (!q) return true;
      return (
        String(r.review_id).toLowerCase().includes(q) ||
        String(r.review_text).toLowerCase().includes(q) ||
        String(r.product_name || "").toLowerCase().includes(q)
      );
    });
  }, [rawReviews, search, onlyNegative]);

  const selectedReview = useMemo(() => {
    return (
      rawReviews.find((r) => r.review_id === selectedId) ||
      selectableReviews[0] ||
      rawReviews[0]
    );
  }, [rawReviews, selectableReviews, selectedId]);

  const selectedAi = selectedReview ? aiMap.get(selectedReview.review_id) : null;

  const complianceWarnings = useMemo(() => {
    if (!draft.trim()) return [];
    return FORBIDDEN_PATTERNS.filter((p) => p.regex.test(draft)).map(
      (p) => p.label
    );
  }, [draft]);

  const handleGenerate = async () => {
    if (!selectedReview) return;
    setIsGenerating(true);
    setError(null);
    setCopied(false);

    try {
      const res = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          review: {
            review_id: selectedReview.review_id,
            product_name: selectedReview.product_name,
            category: selectedReview.category,
            rating: selectedReview.rating,
            review_text: selectedReview.review_text,
          },
          predictedReason: selectedAi?.return_reason || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setDraft(data.draft || "");
      setHasGenerated(true);
      setMeta({ modelUsed: data.modelUsed, durationMs: data.durationMs });
    } catch (err) {
      setError(err.message || "Failed to generate reply draft.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!draft.trim()) return;
    navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left: Review Selector */}
      <div className="lg:col-span-4 uc-card flex flex-col overflow-hidden max-h-[680px]">
        <div className="p-4 border-b border-[#273028] space-y-3 bg-[#141915]/70">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#F5F5F0]">
              1. Customer Reviews
            </h2>
            <button
              type="button"
              onClick={() => setOnlyNegative((v) => !v)}
              className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyNegative
                  ? "bg-[#2A1D18] border-[#FF9B54]/60 text-[#FF9B54]"
                  : "bg-[#111511] border-[#2C352E] text-[#A7B1A7] hover:text-[#F5F5F0]"
              }`}
            >
              {onlyNegative ? "1★–2★ Only" : "All Reviews"}
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#727C72] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by ID, product, or text..."
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl pl-8 pr-3 py-2 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#949E94]">
            <span>{selectableReviews.length} matching reviews</span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[#A3E635]">
                <Star className="w-3 h-3 fill-[#A3E635]" />
                Fashion
              </span>
              <span className="text-[#4F5B50]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#FF9B54]">
                <Star className="w-3 h-3 fill-[#FF9B54]" />
                Footwear
              </span>
            </span>
          </div>
        </div>

        <div className="overflow-y-auto divide-y divide-[#232B24] flex-1">
          {selectableReviews.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#949E94]">
              No reviews match your filter.
            </div>
          ) : (
            selectableReviews.map((rev, idx) => {
              const active = selectedReview?.review_id === rev.review_id;
              const ai = aiMap.get(rev.review_id);
              const readableText = formatReadableReviewText(rev.review_text);
              return (
                <button
                  key={`${rev.review_id}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedId(rev.review_id);
                    setError(null);
                  }}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#232B24] ring-1 ring-inset ring-[#A3E635]/40"
                      : "hover:bg-[#1A201B]"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono text-[#F5F5F0]">
                      {rev.review_id}{" "}
                      <span className="text-[#727C72]">·</span>{" "}
                      <span
                        className={
                          rev.category === "Fashion"
                            ? "text-[#A3E635]"
                            : "text-[#FF9B54]"
                        }
                      >
                        {rev.category}
                      </span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono tabular-nums font-semibold ${
                        rev.category === "Fashion"
                          ? "text-[#A3E635]"
                          : "text-[#FF9B54]"
                      }`}
                    >
                      {rev.rating}
                      <Star className="w-3 h-3 fill-current" />
                    </span>
                  </div>
                  <div className="text-xs text-[#A7B1A7] line-clamp-2 leading-relaxed">
                    {readableText}
                  </div>
                  {ai && (
                    <div className="text-[11px] text-[#A3E635] mt-1.5 font-medium">
                      AI Reason: {ai.return_reason}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Customer Review + AI Reply Draft Pair */}
      <div className="lg:col-span-8 flex flex-col">
        {selectedReview ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch flex-1">
            {/* Selected Review Context Card */}
            <div className="xl:col-span-5 uc-card p-5 lg:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-[#F5F5F0]">
                    Customer Review
                  </span>
                  <span className="font-mono text-xs text-[#A7B1A7]">
                    {selectedReview.review_id}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <StarIcons
                    rating={selectedReview.rating}
                    category={selectedReview.category}
                  />
                  <span
                    className={`text-xs font-medium ${
                      selectedReview.category === "Fashion"
                        ? "text-[#A3E635]"
                        : "text-[#FF9B54]"
                    }`}
                  >
                    {selectedReview.category}
                  </span>
                </div>

                <div className="uc-inset p-4 text-[13px] text-[#F5F5F0] leading-relaxed whitespace-pre-line max-h-56 overflow-y-auto">
                  {formatReadableReviewText(selectedReview.review_text, {
                    preserveNewlines: true,
                  })}
                </div>

                <div className="text-xs text-[#949E94] space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>Product</span>
                    <span className="text-[#F5F5F0] font-medium text-right">
                      {selectedReview.product_name || "UrbanCart Item"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Supplied Label</span>
                    <span className="text-[#A7B1A7] font-medium text-right">
                      {selectedReview.expected_return_reason || "Not supplied"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>AI Return Reason</span>
                    <span
                      className={`font-medium text-right ${
                        selectedAi?.return_reason
                          ? "text-[#A3E635]"
                          : "text-[#949E94]"
                      }`}
                    >
                      {selectedAi?.return_reason || "Stage 2 not run"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#273028]">
                <div className="text-[11px] text-[#949E94] leading-relaxed">
                  Policy enforced: Never promise refunds, approvals, compensation, guaranteed replacements, or invented delivery dates.
                </div>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerate}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-50 transition-colors cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.45)]"
                >
                  {isGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : hasGenerated ? (
                    <RefreshCw className="w-3.5 h-3.5" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isGenerating
                      ? "Generating Draft..."
                      : hasGenerated
                      ? "Regenerate Draft"
                      : "Generate Support Reply"}
                  </span>
                  {!isGenerating && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Editable AI Reply Draft Card */}
            <div className="xl:col-span-7 uc-card-elevated p-5 lg:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3.5 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-display text-base font-semibold text-[#F5F5F0]">
                      AI Reply (Draft)
                    </span>
                    <p className="text-[11px] text-[#949E94] mt-0.5">
                      Editable response draft · Review and refine before copying
                    </p>
                  </div>
                  {meta && (
                    <span className="text-[11px] font-mono text-[#A7B1A7] tabular-nums">
                      {meta.modelUsed} · {meta.durationMs}ms
                    </span>
                  )}
                </div>

                {error && (
                  <div className="bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl p-3 text-xs text-[#FF9B54] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <textarea
                  id="reply-draft-editor"
                  rows={10}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Click 'Generate Support Reply' to create an empathetic, policy-safe response draft you can edit before copying..."
                  className="flex-1 w-full bg-[#111511] border border-[#2C352E] rounded-xl p-4 text-[13px] text-[#F5F5F0] leading-relaxed placeholder-[#727C72] focus:outline-none focus:border-[#A3E635] transition-colors"
                />

                {hasGenerated && (
                  <div className="bg-[#281E17] border border-[#FF9B54]/60 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#FF9B54] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>AI-generated draft — Requires human review before sending.</span>
                  </div>
                )}

                {complianceWarnings.length > 0 && (
                  <div className="bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl p-3 text-xs text-[#FF9B54] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Policy check flagged potential restricted phrasing:{" "}
                      {complianceWarnings.join(", ")}. Please edit before copying.
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#273028]">
                <span className="text-xs font-mono text-[#727C72] tabular-nums">
                  {draft.length} characters
                </span>
                <div className="flex items-center gap-2.5">
                  {hasGenerated && (
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={handleGenerate}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#A7B1A7] hover:text-[#F5F5F0] hover:border-[#4F5B50] transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerate</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!draft.trim()}
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Response</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="uc-card p-10 text-center text-xs text-[#949E94]">
            No reviews loaded.
          </div>
        )}
      </div>
    </div>
  );
}
