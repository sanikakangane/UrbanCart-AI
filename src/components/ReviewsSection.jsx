import React, { useMemo, useRef, useState } from "react";
import {
  Search,
  Upload,
  RotateCcw,
  Download,
  X,
  MessageSquarePlus,
  ChevronLeft,
  ChevronRight,
  Star,
} from "lucide-react";
import {
  parseUploadedCsv,
  toCsvString,
  downloadTextFile,
  formatReadableReviewText,
} from "../utils/csvAndCleaning.js";
import { RETURN_REASONS } from "../utils/taxonomy.js";

const PAGE_SIZE = 20;

function StarRow({ rating, category }) {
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

export default function ReviewsSection({
  rawReviews,
  stage1Result,
  stage2Results,
  onReplaceDataset,
  onResetSynthetic,
  onSelectForReply,
  externalSearch = "",
  onExternalSearchChange,
}) {
  const [localSearch, setLocalSearch] = useState("");
  const search = onExternalSearchChange ? externalSearch : localSearch;
  const setSearch = onExternalSearchChange || setLocalSearch;
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [ratingFilter, setRatingFilter] = useState("All");
  const [reasonFilter, setReasonFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedReview, setSelectedReview] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null);
  const fileInputRef = useRef(null);

  const aiMap = useMemo(() => {
    const map = new Map();
    for (const item of stage2Results || []) {
      map.set(item.review_id, item);
    }
    return map;
  }, [stage2Results]);

  const enrichedReviews = useMemo(() => {
    return rawReviews.map((r) => {
      const ai = aiMap.get(r.review_id);
      return {
        ...r,
        ai_return_reason: ai ? ai.return_reason : "",
        ai_sentiment: ai ? ai.sentiment : "",
        ai_evidence: ai ? ai.evidence : "",
      };
    });
  }, [rawReviews, aiMap]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedReviews.filter((r) => {
      if (categoryFilter !== "All" && r.category !== categoryFilter) {
        return false;
      }
      if (ratingFilter !== "All" && Number(r.rating) !== Number(ratingFilter)) {
        return false;
      }
      if (reasonFilter !== "All") {
        const activeReason = r.ai_return_reason || r.expected_return_reason || "";
        if (activeReason !== reasonFilter) return false;
      }
      if (!q) return true;
      return (
        String(r.review_id).toLowerCase().includes(q) ||
        String(r.review_text).toLowerCase().includes(q) ||
        String(r.product_name || "").toLowerCase().includes(q) ||
        String(r.expected_return_reason || "").toLowerCase().includes(q) ||
        String(r.ai_return_reason || "").toLowerCase().includes(q)
      );
    });
  }, [enrichedReviews, search, categoryFilter, ratingFilter, reasonFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedReviews = filteredReviews.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const parsed = parseUploadedCsv(text);
      if (!parsed.ok) {
        setUploadStatus({ type: "error", message: parsed.error, warnings: [] });
        return;
      }
      onReplaceDataset(parsed.records);
      setPage(1);
      setUploadStatus({
        type: "success",
        message: `Loaded ${parsed.records.length} reviews from "${file.name}".`,
        warnings: parsed.warnings,
      });
    };
    reader.onerror = () => {
      setUploadStatus({
        type: "error",
        message: "Could not read the selected CSV file.",
        warnings: [],
      });
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExportSampleCsv = () => {
    const hasDates = rawReviews.some((r) => Boolean(r.review_date));
    const headers = [
      "review_id",
      "product_name",
      "category",
      "rating",
      "review_text",
      "expected_return_reason",
      ...(hasDates ? ["review_date"] : []),
    ];
    const csv = toCsvString(headers, rawReviews.slice(0, 25));
    downloadTextFile("urbancart_sample_reviews.csv", csv, "text/csv;charset=utf-8");
  };

  const isSynthetic = rawReviews.some((r) => r.is_synthetic);

  return (
    <div className="space-y-5">
      {/* Toolbar Card */}
      <div className="uc-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#727C72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search review ID, text, product, or reason..."
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl pl-9 pr-3 py-2 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635] transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportSampleCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#F5F5F0] hover:border-[#4F5B50] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#A7B1A7]" />
              <span>Sample CSV</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload CSV</span>
            </button>
            {!isSynthetic && (
              <button
                type="button"
                onClick={() => {
                  onResetSynthetic();
                  setUploadStatus(null);
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#A7B1A7] hover:text-[#F5F5F0] hover:border-[#4F5B50] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Synthetic</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#273028]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-[#111511] p-1 rounded-xl border border-[#2C352E]">
              {["All", "Fashion", "Footwear"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? "bg-[#232B24] text-[#A3E635] font-semibold"
                      : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#111511] p-1 rounded-xl border border-[#2C352E]">
              {["All", "1", "2", "3", "4", "5"].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => {
                    setRatingFilter(star);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                    ratingFilter === star
                      ? "bg-[#232B24] text-[#A3E635] font-semibold"
                      : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                  }`}
                >
                  {star === "All" ? "All Stars" : `${star}★`}
                </button>
              ))}
            </div>

            <select
              value={reasonFilter}
              onChange={(e) => {
                setReasonFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by return reason"
              className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
            >
              <option value="All">All Reasons</option>
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A7B1A7] tabular-nums">
            <span>
              Showing <span className="text-[#F5F5F0] font-medium">{filteredReviews.length}</span> of{" "}
              <span className="text-[#F5F5F0] font-medium">{rawReviews.length}</span> records
              {isSynthetic ? " · Synthetic dataset" : " · Uploaded CSV"}
            </span>
            <span className="text-[#4F5B50]" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-2 text-[11px]">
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
            <span className="text-[#4F5B50]" aria-hidden="true">|</span>
            <span className="text-[11px] font-mono">
              Stage 1:{" "}
              <span className={stage1Result ? "text-[#A3E635]" : "text-[#949E94]"}>
                {stage1Result ? `${stage1Result.validCount} cleaned` : "Not run"}
              </span>
              {" · "}
              Stage 2 AI:{" "}
              <span className={stage2Results?.length > 0 ? "text-[#A3E635]" : "text-[#949E94]"}>
                {stage2Results?.length > 0
                  ? `${stage2Results.length} classified`
                  : "Not run"}
              </span>
            </span>
          </div>
        </div>

        {uploadStatus && (
          <div
            className={`rounded-xl p-3.5 text-xs border ${
              uploadStatus.type === "error"
                ? "bg-[#2A1D18] border-[#FF9B54]/70 text-[#FF9B54]"
                : "bg-[#19241A] border-[#A3E635]/60 text-[#A3E635]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{uploadStatus.message}</span>
              <button
                type="button"
                onClick={() => setUploadStatus(null)}
                className="text-[#A7B1A7] hover:text-[#F5F5F0] cursor-pointer"
                aria-label="Dismiss upload message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {uploadStatus.warnings?.length > 0 && (
              <ul className="mt-2 text-[#A7B1A7] list-disc list-inside space-y-0.5">
                {uploadStatus.warnings.slice(0, 5).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Reviews Table */}
      <div className="uc-card overflow-hidden">
        {pagedReviews.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-[#F5F5F0]">
              No matching customer reviews found.
            </p>
            <p className="text-xs text-[#949E94]">
              Adjust your search term or clear category, rating, and reason filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryFilter("All");
                setRatingFilter("All");
                setReasonFilter("All");
                setPage(1);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#232B24] border border-[#333E35] text-xs font-medium text-[#A3E635] hover:border-[#A3E635]/60 cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2C352E] bg-[#141915] text-[11px] font-semibold text-[#A7B1A7]">
                  <th className="py-3.5 px-4 whitespace-nowrap">Review ID</th>
                  <th className="py-3.5 px-4 min-w-[300px]">Review Text</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Star Rating</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Supplied Label</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">AI-Predicted Reason</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232B24] text-xs">
                {pagedReviews.map((review, index) => {
                  const readableText = formatReadableReviewText(review.review_text);
                  return (
                    <tr
                      key={`${review.review_id}-${index}`}
                      className="hover:bg-[#1E251F] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-[#F5F5F0] whitespace-nowrap align-top">
                        {review.review_id}
                      </td>
                      <td className="py-3.5 px-4 text-[#A7B1A7] align-top max-w-lg">
                        <div className="line-clamp-2 text-[#F5F5F0] leading-relaxed">
                          {readableText}
                        </div>
                        {review.product_name && (
                          <div className="text-[11px] text-[#949E94] mt-1">
                            {review.product_name}
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-3.5 px-4 whitespace-nowrap align-top font-medium ${
                          review.category === "Fashion"
                            ? "text-[#A3E635]"
                            : "text-[#FF9B54]"
                        }`}
                      >
                        {review.category}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-top">
                        <StarRow rating={review.rating} category={review.category} />
                      </td>
                      <td className="py-3.5 px-4 text-[#A7B1A7] whitespace-nowrap align-top">
                        {review.expected_return_reason || "—"}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-top">
                        {review.ai_return_reason ? (
                          <span className="text-[#A3E635] font-medium">
                            {review.ai_return_reason}
                          </span>
                        ) : (
                          <span className="text-[#949E94]">
                            {stage2Results?.length > 0 ? "Not in batch" : "Not run"}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right align-top">
                        <button
                          type="button"
                          onClick={() => setSelectedReview(review)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#A7B1A7] hover:text-[#A3E635] hover:bg-[#232B24] transition-colors cursor-pointer"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Numbered Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-[#273028] bg-[#141915]/60 flex flex-wrap items-center justify-between gap-3 text-xs text-[#949E94]">
          <span className="tabular-nums">
            Showing {(safePage - 1) * PAGE_SIZE + (pagedReviews.length > 0 ? 1 : 0)}–
            {(safePage - 1) * PAGE_SIZE + pagedReviews.length} of {filteredReviews.length} reviews
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-[#1A201B] border border-[#2C352E] disabled:opacity-40 hover:border-[#4F5B50] cursor-pointer disabled:cursor-not-allowed"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                  pNum === safePage
                    ? "bg-[#A3E635] text-[#0F120F] font-semibold"
                    : "bg-[#1A201B] border border-[#2C352E] text-[#A7B1A7] hover:text-[#F5F5F0]"
                }`}
              >
                {pNum}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-[#1A201B] border border-[#2C352E] disabled:opacity-40 hover:border-[#4F5B50] cursor-pointer disabled:cursor-not-allowed"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Review Details Modal */}
      {selectedReview && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="uc-card-elevated max-w-xl w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#273028] pb-4">
              <div>
                <div className="text-xs text-[#949E94] flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[#F5F5F0]">
                    {selectedReview.review_id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      selectedReview.category === "Fashion"
                        ? "text-[#A3E635] font-medium"
                        : "text-[#FF9B54] font-medium"
                    }
                  >
                    {selectedReview.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <StarRow
                    rating={selectedReview.rating}
                    category={selectedReview.category}
                  />
                  {selectedReview.review_date && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#A7B1A7]">
                        {selectedReview.review_date}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F5F5F0] mt-1.5">
                  {selectedReview.product_name || "Customer Review Detail"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="p-1.5 rounded-lg text-[#949E94] hover:text-[#F5F5F0] hover:bg-[#1D231E] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <div className="text-[#A7B1A7] mb-1.5 font-medium">Full Review Text</div>
                <div className="uc-inset p-4 text-[13px] text-[#F5F5F0] leading-relaxed whitespace-pre-line max-h-60 overflow-y-auto">
                  {formatReadableReviewText(selectedReview.review_text, {
                    preserveNewlines: true,
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="uc-inset p-3.5">
                  <div className="text-[#949E94]">Supplied Dataset Label</div>
                  <div className="text-[#F5F5F0] font-medium mt-1">
                    {selectedReview.expected_return_reason || "Not supplied"}
                  </div>
                </div>
                <div className="uc-inset p-3.5">
                  <div className="text-[#949E94]">AI-Predicted Return Reason</div>
                  <div
                    className={`font-medium mt-1 ${
                      selectedReview.ai_return_reason ? "text-[#A3E635]" : "text-[#949E94]"
                    }`}
                  >
                    {selectedReview.ai_return_reason ||
                      (stage2Results?.length > 0
                        ? "Not included in Stage 2 run"
                        : "Stage 2 AI analysis not run")}
                  </div>
                </div>
              </div>

              {selectedReview.ai_evidence && (
                <div>
                  <div className="text-[#A7B1A7] mb-1.5 font-medium">AI Supporting Evidence</div>
                  <div className="uc-inset p-3.5 font-mono text-[#A7B1A7] leading-relaxed">
                    &ldquo;{formatReadableReviewText(selectedReview.ai_evidence)}&rdquo;
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#273028] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="px-4 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#A7B1A7] hover:text-[#F5F5F0] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedReview;
                  setSelectedReview(null);
                  onSelectForReply(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>Draft Reply in Assistant</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
