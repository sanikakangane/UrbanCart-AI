import React, { useMemo, useState } from "react";
import {
  Play,
  Download,
  Copy,
  Check,
  AlertTriangle,
  Loader2,
  ArrowRight,
  Filter,
  Sparkles,
  ShieldCheck,
  BarChart3,
  Star,
} from "lucide-react";
import {
  cleanAndAnonymiseReviews,
  computeVerifiedCounts,
  toCsvString,
  downloadTextFile,
  formatReadableReviewText,
} from "../utils/csvAndCleaning.js";
import { validateReviewJson } from "../utils/taxonomy.js";
import {
  TopReasonsBarChart,
  ComplaintAnalysisChart,
} from "./Charts.jsx";

const STAGES = [
  { id: 1, title: "1. Clean & Anonymise" },
  { id: 2, title: "2. Classify & Extract" },
  { id: 3, title: "3. Verify Counts" },
  { id: 4, title: "4. Complaint Intelligence" },
];

export default function AnalysisSection({
  rawReviews,
  stage1Result,
  setStage1Result,
  stage2Results,
  setStage2Results,
  promptConfig,
}) {
  const [activeStage, setActiveStage] = useState(1);
  const [selectedModel, setSelectedModel] = useState("gemini-3.1-flash-lite");
  const [batchScope, setBatchScope] = useState("all"); // all | first50 | negative
  const [isRunningStage2, setIsRunningStage2] = useState(false);
  const [stage2Progress, setStage2Progress] = useState({ current: 0, total: 0 });
  const [stage2Error, setStage2Error] = useState(null);
  const [stage2Meta, setStage2Meta] = useState({
    durationMs: 0,
    validJsonCount: 0,
    invalidJsonCount: 0,
  });
  const [auditLimit, setAuditLimit] = useState(60);
  const [copiedFormulaIdx, setCopiedFormulaIdx] = useState(null);

  // Stage 1 Execution
  const handleRunStage1 = () => {
    const res = cleanAndAnonymiseReviews(rawReviews);
    setStage1Result(res);
    // Reset downstream Stage 2 results when dataset re-cleaned so pipeline stays honest
    setStage2Results([]);
    setStage2Error(null);
  };

  // Stage 2 Execution (consumes Stage 1 cleanedReviews)
  const handleRunStage2 = async (overrideCleaned, modelOverride) => {
    const activeModel = modelOverride || selectedModel;
    const sourceCleaned = overrideCleaned || stage1Result?.cleanedReviews;
    if (!sourceCleaned || sourceCleaned.length === 0) {
      setStage2Error("Complete Stage 1 first to produce cleaned review records.");
      return;
    }

    let targets = sourceCleaned;
    if (batchScope === "first50") {
      targets = sourceCleaned.slice(0, 50);
    } else if (batchScope === "negative") {
      targets = sourceCleaned.filter((r) => Number(r.rating) <= 2);
    }

    if (targets.length === 0) {
      setStage2Error("No reviews match the selected Stage 2 scope.");
      return;
    }

    setIsRunningStage2(true);
    setStage2Error(null);
    setStage2Progress({ current: 0, total: targets.length });

    const BATCH_SIZE = 36;
    const accumulated = [];
    let totalDuration = 0;
    let validJsonCount = 0;
    let invalidJsonCount = 0;

    try {
      for (let i = 0; i < targets.length; i += BATCH_SIZE) {
        const chunk = targets.slice(i, i + BATCH_SIZE);
        // Strip expected_return_reason explicitly before sending to backend
        const payloadReviews = chunk.map((r) => ({
          review_id: r.review_id,
          category: r.category,
          rating: r.rating,
          cleaned_text: r.cleaned_text,
        }));

        const res = await fetch("/api/analyze-batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reviews: payloadReviews,
            promptConfig,
            model: activeModel,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Server error (${res.status})`);
        }
        if (data.parseError) {
          throw new Error(data.parseError);
        }

        totalDuration += Number(data.durationMs || 0);

        const chunkById = new Map(chunk.map((c) => [c.review_id, c]));
        for (const item of data.results || []) {
          const check = validateReviewJson(item);
          if (check.isValid) {
            validJsonCount++;
          } else {
            invalidJsonCount++;
          }
          const orig = chunkById.get(item.review_id);
          accumulated.push({
            ...item,
            json_valid: check.isValid,
            validation_checks: check.checks,
            expected_return_reason: orig?.expected_return_reason || "",
            cleaned_text: orig?.cleaned_text || "",
            product_name: orig?.product_name || "",
            review_date: orig?.review_date || "",
          });
        }

        setStage2Progress({
          current: Math.min(i + chunk.length, targets.length),
          total: targets.length,
        });
      }

      setStage2Results(accumulated);
      setStage2Meta({
        durationMs: totalDuration,
        validJsonCount,
        invalidJsonCount,
      });
    } catch (err) {
      setStage2Error(err.message || "AI classification failed.");
      if (accumulated.length > 0) {
        setStage2Results(accumulated);
      }
    } finally {
      setIsRunningStage2(false);
    }
  };

  // Run Stage 1 -> Stage 2 seamlessly
  const handleRunFullPipeline = async () => {
    const res1 = cleanAndAnonymiseReviews(rawReviews);
    setStage1Result(res1);
    setActiveStage(2);
    await handleRunStage2(res1.cleanedReviews);
  };

  // Stage 3 & Stage 4 verified calculations
  const verifiedStats = useMemo(
    () => computeVerifiedCounts(stage2Results || []),
    [stage2Results]
  );

  const handleExportStage3Csv = () => {
    const headers = [
      "review_id",
      "category",
      "rating",
      "sentiment",
      "return_reason",
      "evidence",
      "expected_return_reason",
    ];
    const csv = toCsvString(headers, stage2Results);
    downloadTextFile(
      "urbancart_verified_analysis.csv",
      csv,
      "text/csv;charset=utf-8"
    );
  };

  const spreadsheetFormulas = useMemo(() => {
    const lastRow = (stage2Results?.length || 107) + 1;
    return [
      {
        label: "Total Analyzed Reviews",
        formula: `=COUNTA(A2:A${lastRow})`,
      },
      {
        label: "Total 1-Star Reviews",
        formula: `=COUNTIF(C2:C${lastRow}, 1)`,
      },
      {
        label: "Fashion Review Count",
        formula: `=COUNTIF(B2:B${lastRow}, "Fashion")`,
      },
      {
        label: "Footwear Review Count",
        formula: `=COUNTIF(B2:B${lastRow}, "Footwear")`,
      },
      {
        label: "Fashion 1-Star Wrong Size / Fit",
        formula: `=COUNTIFS(B2:B${lastRow}, "Fashion", C2:C${lastRow}, 1, E2:E${lastRow}, "Wrong Size / Fit")`,
      },
      {
        label: "Footwear 1-Star Uncomfortable Fit",
        formula: `=COUNTIFS(B2:B${lastRow}, "Footwear", C2:C${lastRow}, 1, E2:E${lastRow}, "Uncomfortable Fit")`,
      },
    ];
  }, [stage2Results]);

  const copyFormula = (idx, text) => {
    navigator.clipboard.writeText(text);
    setCopiedFormulaIdx(idx);
    setTimeout(() => setCopiedFormulaIdx(null), 1500);
  };

  const fashionTop1 = verifiedStats.rankedOneStarReasons
    .filter((r) => r.fashionCount > 0)
    .sort((a, b) => b.fashionCount - a.fashionCount)[0];
  const footwearTop1 = verifiedStats.rankedOneStarReasons
    .filter((r) => r.footwearCount > 0)
    .sort((a, b) => b.footwearCount - a.footwearCount)[0];

  const stageCompletionPct = isRunningStage2
    ? Math.max(
        25,
        Math.round(
          25 +
            (stage2Progress.total > 0
              ? (stage2Progress.current / stage2Progress.total) * 75
              : 0)
        )
      )
    : stage2Results.length > 0
    ? 100
    : stage1Result
    ? 25
    : 0;
  const stageIcons = {
    1: Filter,
    2: Sparkles,
    3: ShieldCheck,
    4: BarChart3,
  };

  const getStageStatus = (stageId) => {
    if (stageId === 1) {
      return stage1Result
        ? { text: `${stage1Result.validCount} cleaned`, complete: true }
        : { text: "Not run", complete: false };
    }
    if (stageId === 2) {
      if (isRunningStage2) {
        return {
          text: `${stage2Progress.current}/${stage2Progress.total} running`,
          complete: false,
        };
      }
      if (stage2Results.length > 0) {
        return { text: `${stage2Results.length} classified`, complete: true };
      }
      return {
        text: stage1Result ? "Ready to run" : "Waiting Stage 1",
        complete: false,
      };
    }
    if (stage2Results.length > 0) {
      return {
        text: stageId === 3 ? "Verified" : "Insights ready",
        complete: true,
      };
    }
    return { text: "Waiting Stage 2", complete: false };
  };

  return (
    <div className="space-y-6">
      {/* AI Processing Pipeline Header Card */}
      <div className="relative overflow-hidden uc-card-elevated p-5 lg:p-6 space-y-5">
        <div
          className="pointer-events-none absolute inset-0 uc-grid-backdrop opacity-25"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F5F0]">
              AI Processing Pipeline
            </h2>
            <p className="text-xs text-[#A7B1A7] mt-0.5">
              Four connected stages passing verified outputs forward: Clean → Classify → Verify → Insights
            </p>
          </div>

          <button
            type="button"
            disabled={isRunningStage2}
            onClick={handleRunFullPipeline}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.45)]"
          >
            {isRunningStage2 ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>
              {isRunningStage2
                ? `Classifying (${stage2Progress.current}/${stage2Progress.total})`
                : "Run Clean & AI Classify Pipeline"}
            </span>
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-5 items-center pt-1">
          {/* 4 Sequential Stage Nodes */}
          <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 relative">
            {STAGES.map((stage, idx) => {
              const Icon = stageIcons[stage.id];
              const st = getStageStatus(stage.id);
              const isActive = activeStage === stage.id;
              return (
                <div key={stage.id} className="relative flex items-stretch">
                  <button
                    type="button"
                    onClick={() => setActiveStage(stage.id)}
                    className={`w-full flex flex-col items-center text-center p-4 rounded-xl border transition-all duration-150 cursor-pointer ${
                      isActive
                        ? "bg-[#232B24] border-[#A3E635] shadow-[0_8px_20px_-10px_rgba(163,230,53,0.35)]"
                        : "bg-[#111511]/85 border-[#2C352E] hover:border-[#4F5B50]"
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center border-2 transition-colors ${
                        st.complete
                          ? "bg-[#161F17] border-[#A3E635] text-[#A3E635]"
                          : isActive
                          ? "bg-[#1E1915] border-[#FF9B54] text-[#FF9B54]"
                          : "bg-[#0F120F] border-[#2C352E] text-[#949E94]"
                      }`}
                    >
                      {stage.id === 2 && isRunningStage2 ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#FF9B54]" />
                      ) : (
                        <Icon className="w-4 h-4" />
                      )}
                    </div>
                    <div
                      className={`mt-2.5 text-xs font-semibold ${
                        isActive ? "text-[#A3E635]" : "text-[#F5F5F0]"
                      }`}
                    >
                      {stage.title}
                    </div>
                    <div
                      className={`text-[11px] font-mono mt-1 tabular-nums ${
                        st.complete
                          ? "text-[#A3E635]"
                          : stage.id === 2 && isRunningStage2
                          ? "text-[#FF9B54]"
                          : "text-[#949E94]"
                      }`}
                    >
                      {st.text}
                    </div>
                  </button>
                  {idx < STAGES.length - 1 && (
                    <ArrowRight
                      className={`hidden lg:block w-4 h-4 shrink-0 absolute -right-3.5 top-1/2 -translate-y-1/2 z-20 ${
                        st.complete ? "text-[#A3E635]" : "text-[#4F5B50]"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Pipeline Completion Ring */}
          <div className="xl:col-span-3 uc-inset p-4 flex items-center justify-between gap-4">
            <div className="relative w-16 h-16 shrink-0">
              <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="#1D231E"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke={stageCompletionPct === 100 ? "#A3E635" : "#FF9B54"}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${(stageCompletionPct / 100) * 2 * Math.PI * 26} ${
                    2 * Math.PI * 26
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold text-[#F5F5F0] tabular-nums">
                {stageCompletionPct}%
              </div>
            </div>
            <div className="text-xs space-y-1 min-w-0">
              <div className="font-semibold text-[#F5F5F0]">
                {isRunningStage2
                  ? "Running Stage 2"
                  : stageCompletionPct === 100
                  ? "Pipeline Complete"
                  : stageCompletionPct === 25
                  ? "Stage 1 Cleaned"
                  : "Not Yet Run"}
              </div>
              <div className="text-[11px] text-[#A7B1A7] font-mono tabular-nums">
                {isRunningStage2
                  ? `${stage2Progress.current}/${stage2Progress.total} processed`
                  : stage2Results.length > 0
                  ? `${stage2Results.length} rows verified`
                  : stage1Result
                  ? `${stage1Result.validCount} ready for Stage 2`
                  : `${rawReviews.length} raw reviews loaded`}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* STAGE 1: CLEAN AND ANONYMISE */}
      {activeStage === 1 && (
        <div className="space-y-4">
          <div className="uc-card p-5 lg:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
                Stage 1: Clean and Anonymise Records
              </h2>
              <p className="text-xs text-[#A7B1A7] max-w-2xl leading-relaxed">
                Validates schema (category, 1–5 rating, text length), removes duplicates, strips HTML formatting noise, and redacts personal emails and phone numbers before sending text to Gemini.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunStage1}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{stage1Result ? "Re-run Stage 1" : "Execute Stage 1"}</span>
            </button>
          </div>

          {!stage1Result ? (
            <div className="uc-card p-10 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-[#161F17] border border-[#2C352E] flex items-center justify-center mx-auto text-[#A3E635]">
                <Filter className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="text-sm font-semibold text-[#F5F5F0]">
                  Stage 1 Cleaning Not Yet Run
                </p>
                <p className="text-xs text-[#A7B1A7] leading-relaxed">
                  {rawReviews.length} raw reviews are queued. Running Stage 1 removes duplicates, rejects invalid ratings/categories, strips HTML breaks, and redacts personal emails and phone numbers.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunStage1}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Execute Stage 1 Now</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="uc-card p-4">
                  <div className="text-xs text-[#949E94]">Raw Processed</div>
                  <div className="font-display mt-1.5 text-2xl font-bold text-[#F5F5F0] tabular-nums">
                    {stage1Result.processedCount}
                  </div>
                </div>
                <div className="uc-card p-4">
                  <div className="text-xs text-[#949E94]">Valid Output</div>
                  <div className="font-display mt-1.5 text-2xl font-bold text-[#A3E635] tabular-nums">
                    {stage1Result.validCount}
                  </div>
                </div>
                <div className="uc-card p-4">
                  <div className="text-xs text-[#949E94]">Cleaned / Redacted</div>
                  <div className="font-display mt-1.5 text-2xl font-bold text-[#F5F5F0] tabular-nums">
                    {stage1Result.cleanedModifiedCount}
                  </div>
                </div>
                <div className="uc-card p-4">
                  <div className="text-xs text-[#949E94]">Duplicates Removed</div>
                  <div className="font-display mt-1.5 text-2xl font-bold text-[#FF9B54] tabular-nums">
                    {stage1Result.duplicateCount}
                  </div>
                </div>
                <div className="uc-card p-4">
                  <div className="text-xs text-[#949E94]">Rejected (Invalid)</div>
                  <div className="font-display mt-1.5 text-2xl font-bold text-[#FF9B54] tabular-nums">
                    {stage1Result.rejectedCount}
                  </div>
                </div>
              </div>

              <div className="uc-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#273028] flex items-center justify-between gap-3">
                  <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
                    Cleaning, Redaction & Rejection Log ({stage1Result.auditLog.length} actions)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveStage(2)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3E635] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Proceed to Stage 2</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#141915] border-b border-[#2C352E] text-[11px] font-semibold text-[#949E94]">
                        <th className="py-3 px-4 whitespace-nowrap">Review ID</th>
                        <th className="py-3 px-4 whitespace-nowrap">Action</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Before / After Preview</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232B24]">
                      {stage1Result.auditLog.map((entry, idx) => (
                        <tr key={idx} className="hover:bg-[#1E251F] transition-colors">
                          <td className="py-3.5 px-4 font-mono text-[#F5F5F0] whitespace-nowrap align-top">
                            {entry.review_id}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap align-top">
                            <span
                              className={
                                entry.status === "Rejected" ||
                                entry.status === "Duplicate Removed"
                                  ? "text-[#FF9B54] font-medium"
                                  : "text-[#A3E635] font-medium"
                              }
                            >
                              {entry.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#A7B1A7] align-top">
                            {entry.reason}
                          </td>
                          <td className="py-3.5 px-4 text-[#A7B1A7] align-top space-y-1 max-w-md">
                            <div className="text-[#727C72] line-clamp-2">
                              Before: {entry.before || "—"}
                            </div>
                            {entry.after && (
                              <div className="text-[#F5F5F0] line-clamp-2">
                                After: {entry.after}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* STAGE 2: CLASSIFY AND EXTRACT */}
      {activeStage === 2 && (
        <div className="space-y-4">
          <div className="uc-card p-5 lg:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
                  Stage 2: Classify & Extract Structured JSON
                </h2>
                <p className="text-xs text-[#A7B1A7] mt-1">
                  Sends Stage 1 cleaned reviews (without ground-truth labels) to Gemini using prompt template{" "}
                  <span className="text-[#F5F5F0] font-medium">{promptConfig.name}</span>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={batchScope}
                  onChange={(e) => setBatchScope(e.target.value)}
                  className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
                >
                  <option value="all">
                    All Cleaned Reviews ({stage1Result?.validCount || 0})
                  </option>
                  <option value="first50">
                    First 50 Cleaned Reviews (50)
                  </option>
                  <option value="negative">
                    1-Star & 2-Star Complaints Only
                  </option>
                </select>

                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
                >
                  <option value="gemini-3.1-flash-lite">
                    Gemini 3.1 Flash-Lite (Recommended · Fast)
                  </option>
                  <option value="gemini-4-hydrogen">
                    Gemini 4 Hydrogen (Reasoning · 20/day Free Tier)
                  </option>
                </select>

                <button
                  type="button"
                  disabled={!stage1Result || isRunningStage2}
                  onClick={() => handleRunStage2()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
                >
                  {isRunningStage2 ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isRunningStage2 ? "Running Gemini..." : "Classify via Gemini"}
                  </span>
                </button>
              </div>
            </div>

            {!stage1Result && (
              <div className="bg-[#281E17] border border-[#FF9B54]/60 rounded-xl p-3.5 text-xs text-[#FF9B54]">
                Run Stage 1 first so cleaned, anonymised records are ready for Stage 2.
              </div>
            )}

            {isRunningStage2 && (
              <div className="space-y-2 pt-2">
                <div className="flex justify-between text-xs text-[#A7B1A7] tabular-nums">
                  <span>
                    Classifying via <span className="font-mono text-[#F5F5F0]">{selectedModel}</span>...
                  </span>
                  <span className="font-mono text-[#A3E635] font-semibold">
                    {stage2Progress.current} / {stage2Progress.total} reviews (
                    {stage2Progress.total > 0
                      ? Math.round((stage2Progress.current / stage2Progress.total) * 100)
                      : 0}
                    %)
                  </span>
                </div>
                <div className="h-2.5 bg-[#111511] rounded-full overflow-hidden border border-[#2C352E]">
                  <div
                    className="h-full bg-[#A3E635] transition-all duration-300"
                    style={{
                      width: `${
                        stage2Progress.total > 0
                          ? (stage2Progress.current / stage2Progress.total) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {stage2Error && (
              <div className="bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl p-3.5 text-xs text-[#FF9B54] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{stage2Error}</span>
                </div>
                {selectedModel !== "gemini-3.1-flash-lite" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedModel("gemini-3.1-flash-lite");
                      handleRunStage2(undefined, "gemini-3.1-flash-lite");
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Switch to Flash-Lite & Retry
                  </button>
                )}
              </div>
            )}
          </div>

          {stage2Results.length === 0 && !isRunningStage2 ? (
            <div className="uc-card p-10 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-[#161F17] border border-[#2C352E] flex items-center justify-center mx-auto text-[#A3E635]">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="text-sm font-semibold text-[#F5F5F0]">
                  Stage 2 AI Classification Not Yet Run
                </p>
                <p className="text-xs text-[#A7B1A7] leading-relaxed">
                  {stage1Result
                    ? `${stage1Result.validCount} cleaned reviews are ready. Select a scope and model above, then click "Classify via Gemini" to extract structured JSON return reasons and evidence.`
                    : "Execute Stage 1 first, or click 'Run Clean & AI Classify Pipeline' at the top to clean and classify reviews in sequence."}
                </p>
              </div>
              {!stage1Result && (
                <button
                  type="button"
                  onClick={handleRunFullPipeline}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Run Stage 1 & Stage 2</span>
                </button>
              )}
            </div>
          ) : stage2Results.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Sample Structured JSON Output */}
              <div className="lg:col-span-5 uc-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
                    Actual Model JSON Output (Sample)
                  </h3>
                  <span className="text-xs font-mono text-[#A3E635] tabular-nums">
                    {stage2Meta.validJsonCount}/{stage2Results.length} valid
                  </span>
                </div>
                <pre className="uc-inset p-3.5 text-[11px] font-mono text-[#A7B1A7] overflow-x-auto max-h-96">
                  {JSON.stringify(
                    stage2Results.slice(0, 4).map((r) => ({
                      review_id: r.review_id,
                      category: r.category,
                      rating: r.rating,
                      sentiment: r.sentiment,
                      return_reason: r.return_reason,
                      evidence: r.evidence,
                    })),
                    null,
                    2
                  )}
                </pre>
                <div className="text-xs font-mono text-[#949E94] tabular-nums">
                  Total API execution time: {(stage2Meta.durationMs / 1000).toFixed(2)}s
                </div>
              </div>

              {/* Classified Rows Table */}
              <div className="lg:col-span-7 uc-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#273028] flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-[#F5F5F0] tabular-nums">
                    Extracted Classifications ({stage2Results.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveStage(3)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3E635] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Proceed to Stage 3 Verification</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#141915] border-b border-[#2C352E] text-[11px] font-semibold text-[#A7B1A7]">
                      <tr>
                        <th className="py-3 px-3">ID</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3 text-right">Stars</th>
                        <th className="py-3 px-3">Sentiment</th>
                        <th className="py-3 px-3">Return Reason</th>
                        <th className="py-3 px-3">Evidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232B24]">
                      {stage2Results.map((row, idx) => (
                        <tr key={`${row.review_id}-${idx}`} className="hover:bg-[#1E251F] transition-colors">
                          <td className="py-2.5 px-3 font-mono text-[#F5F5F0] whitespace-nowrap">
                            {row.review_id}
                          </td>
                          <td
                            className={`py-2.5 px-3 whitespace-nowrap font-medium ${
                              row.category === "Fashion"
                                ? "text-[#A3E635]"
                                : "text-[#FF9B54]"
                            }`}
                          >
                            {row.category}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums font-medium ${
                              row.category === "Fashion"
                                ? "text-[#A3E635]"
                                : "text-[#FF9B54]"
                            }`}
                          >
                            <span className="inline-flex items-center justify-end gap-1">
                              {row.rating}
                              <Star className="w-3 h-3 fill-current" />
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#A7B1A7] whitespace-nowrap">
                            {row.sentiment}
                          </td>
                          <td className="py-2.5 px-3 text-[#A3E635] whitespace-nowrap font-medium">
                            {row.return_reason}
                          </td>
                          <td className="py-2.5 px-3 text-[#A7B1A7] max-w-xs truncate">
                            {formatReadableReviewText(row.evidence)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 3: VERIFY COUNTS */}
      {activeStage === 3 && (
        <div className="space-y-4">
          {stage2Results.length === 0 ? (
            <div className="uc-card p-10 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-[#161F17] border border-[#2C352E] flex items-center justify-center mx-auto text-[#FF9B54]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="text-sm font-semibold text-[#F5F5F0]">
                  Stage 3 Verification Waiting on Stage 2
                </p>
                <p className="text-xs text-[#A7B1A7] leading-relaxed">
                  Stage 3 deterministically totals AI classifications and compares them against supplied audit labels. Run Stage 2 first to populate verified counts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStage(2)}
                className="px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] cursor-pointer"
              >
                Go to Stage 2
              </button>
            </div>
          ) : (
            <>
              <div className="uc-card p-5 lg:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
                    Stage 3: Independently Verified Counts & 50+ Review Audit
                  </h2>
                  <p className="text-xs text-[#A7B1A7] mt-1">
                    All totals below are computed deterministically in JavaScript from Stage 2 output rows—never summed by the LLM.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportStage3Csv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStage(4)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#F5F5F0] hover:border-[#4F5B50] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Complaint Intelligence</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Independent Count Summary Grids */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="uc-card p-5 space-y-2.5 text-xs">
                  <div className="font-display text-sm font-semibold text-[#F5F5F0]">
                    By Category & Star Rating
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#273028]">
                    <span className="text-[#A7B1A7]">Total Analyzed</span>
                    <span className="font-mono font-semibold text-[#F5F5F0] tabular-nums">
                      {verifiedStats.total}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#273028]">
                    <span className="text-[#A7B1A7]">Fashion / Footwear</span>
                    <span className="font-mono text-[#F5F5F0] tabular-nums">
                      {verifiedStats.byCategory.Fashion} / {verifiedStats.byCategory.Footwear}
                    </span>
                  </div>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <div key={star} className="flex justify-between py-0.5">
                      <span className="text-[#949E94]">{star}-Star Reviews</span>
                      <span className="font-mono text-[#A7B1A7] tabular-nums">
                        {verifiedStats.byRating[star]}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="uc-card p-5 space-y-2.5 text-xs">
                  <div className="font-display text-sm font-semibold text-[#F5F5F0]">
                    Return-Reason Frequency (All / 1★)
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                    {verifiedStats.rankedAllReasons.map((r) => (
                      <div
                        key={r.reason}
                        className="flex items-center justify-between py-1.5 border-b border-[#232B24]"
                      >
                        <span className="text-[#A7B1A7] truncate pr-2">{r.reason}</span>
                        <span className="font-mono text-[#F5F5F0] tabular-nums shrink-0">
                          {r.count} <span className="text-[#FF9B54]">({verifiedStats.oneStarByReason[r.reason] || 0} 1★)</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Spreadsheet Verification Formula Guide */}
                <div className="uc-card p-5 space-y-2.5 text-xs">
                  <div className="font-display text-sm font-semibold text-[#F5F5F0]">
                    Excel / Google Sheets Verification Guide
                  </div>
                  <p className="text-[11px] text-[#949E94] leading-relaxed">
                    Export the CSV (Col A=review_id, B=category, C=rating, D=sentiment, E=return_reason) and run these formulas manually in your spreadsheet. Spreadsheet verification is external and has not been auto-executed.
                  </p>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {spreadsheetFormulas.map((f, idx) => (
                      <div
                        key={idx}
                        className="uc-inset p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] text-[#A7B1A7]">{f.label}</div>
                          <div className="font-mono text-[11px] text-[#A3E635] truncate mt-0.5">
                            {f.formula}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyFormula(idx, f.formula)}
                          className="p-1.5 rounded-lg bg-[#1A201B] border border-[#2C352E] text-[#A7B1A7] hover:text-[#F5F5F0] shrink-0 cursor-pointer"
                          title="Copy formula"
                          aria-label={`Copy ${f.label} formula`}
                        >
                          {copiedFormulaIdx === idx ? (
                            <Check className="w-3.5 h-3.5 text-[#A3E635]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 50+ Review Audit Table */}
              <div className="uc-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#273028] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
                      Audit View (Showing {Math.min(auditLimit, stage2Results.length)} of {stage2Results.length} Classified Reviews)
                    </h3>
                    <p className="text-[11px] text-[#949E94] mt-0.5">
                      Ground-truth comparison is shown strictly for audit verification after classification.
                    </p>
                  </div>
                  {stage2Results.length > 50 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAuditLimit((prev) =>
                          prev < stage2Results.length ? stage2Results.length : 50
                        )
                      }
                      className="px-3.5 py-1.5 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#F5F5F0] hover:border-[#4F5B50] cursor-pointer"
                    >
                      {auditLimit < stage2Results.length
                        ? `Show All ${stage2Results.length}`
                        : "Show 50 Rows"}
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#141915] border-b border-[#2C352E] text-[11px] font-semibold text-[#949E94]">
                      <tr>
                        <th className="py-3 px-3">#</th>
                        <th className="py-3 px-3">ID</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3 text-right">Rating</th>
                        <th className="py-3 px-3">AI Reason</th>
                        <th className="py-3 px-3">Supplied Label</th>
                        <th className="py-3 px-3">Audit Check</th>
                        <th className="py-3 px-3">Evidence Quote</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232B24]">
                      {stage2Results.slice(0, auditLimit).map((row, idx) => {
                        const hasExpected = Boolean(row.expected_return_reason);
                        const isMatch =
                          hasExpected &&
                          row.return_reason === row.expected_return_reason;
                        return (
                          <tr key={`${row.review_id}-${idx}`} className="hover:bg-[#1E251F] transition-colors">
                            <td className="py-2.5 px-3 font-mono text-[#727C72] tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[#F5F5F0] whitespace-nowrap">
                              {row.review_id}
                            </td>
                            <td
                              className={`py-2.5 px-3 whitespace-nowrap font-medium ${
                                row.category === "Fashion"
                                  ? "text-[#A3E635]"
                                  : "text-[#FF9B54]"
                              }`}
                            >
                              {row.category}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-mono tabular-nums font-medium ${
                                row.category === "Fashion"
                                  ? "text-[#A3E635]"
                                  : "text-[#FF9B54]"
                              }`}
                            >
                              {row.rating}★
                            </td>
                            <td className="py-2.5 px-3 text-[#F5F5F0] whitespace-nowrap font-medium">
                              {row.return_reason}
                            </td>
                            <td className="py-2.5 px-3 text-[#A7B1A7] whitespace-nowrap">
                              {row.expected_return_reason || "—"}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {!hasExpected ? (
                                <span className="text-[#949E94]">No label</span>
                              ) : isMatch ? (
                                <span className="inline-flex items-center gap-1 text-[#A3E635] font-medium">
                                  <Check className="w-3 h-3" />
                                  Match
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#FF9B54] font-medium">
                                  <AlertTriangle className="w-3 h-3" />
                                  Differs
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-[#A7B1A7] max-w-xs truncate">
                              {formatReadableReviewText(row.evidence)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* STAGE 4: COMPLAINT INTELLIGENCE */}
      {activeStage === 4 && (
        <div className="space-y-5">
          {stage2Results.length === 0 ? (
            <div className="uc-card p-10 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-[#161F17] border border-[#2C352E] flex items-center justify-center mx-auto text-[#A3E635]">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="text-sm font-semibold text-[#F5F5F0]">
                  Stage 4 Complaint Intelligence Not Yet Unlocked
                </p>
                <p className="text-xs text-[#A7B1A7] leading-relaxed">
                  Complete Stage 2 AI classification and Stage 3 verification to answer which return reasons drive 1-star reviews across Fashion and Footwear.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStage(2)}
                className="px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] cursor-pointer"
              >
                Go to Stage 2
              </button>
            </div>
          ) : (
            <>
              {/* Findings Summary */}
              <div className="uc-card-elevated p-5 lg:p-6 space-y-4">
                <div className="text-xs font-medium text-[#A3E635]">
                  Stage 4 · Answering the Main Business Question
                </div>
                <h2 className="font-display text-xl font-bold text-[#F5F5F0]">
                  &ldquo;Which return reasons drive 1-star reviews, and how do they differ by category?&rdquo;
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                  <div className="uc-inset p-4">
                    <div className="text-xs text-[#949E94]">Total 1-Star Analyzed</div>
                    <div className="font-display text-2xl font-bold text-[#FF9B54] tabular-nums mt-1">
                      {verifiedStats.totalOneStar}
                    </div>
                    <div className="text-xs font-mono text-[#727C72] mt-1 tabular-nums">
                      Fashion {verifiedStats.fashionOneStarTotal} · Footwear {verifiedStats.footwearOneStarTotal}
                    </div>
                  </div>
                  <div className="uc-inset p-4">
                    <div className="text-xs text-[#949E94]">#1 Fashion 1-Star Driver</div>
                    <div className="font-display text-base font-bold text-[#A3E635] mt-1">
                      {fashionTop1 ? fashionTop1.reason : "—"}
                    </div>
                    <div className="text-xs font-mono text-[#A7B1A7] mt-1 tabular-nums">
                      {fashionTop1
                        ? `${fashionTop1.fashionCount} of ${verifiedStats.fashionOneStarTotal} Fashion 1★ (${fashionTop1.fashionPct.toFixed(1)}%)`
                        : "No Fashion 1-star reviews"}
                    </div>
                  </div>
                  <div className="uc-inset p-4">
                    <div className="text-xs text-[#949E94]">#1 Footwear 1-Star Driver</div>
                    <div className="font-display text-base font-bold text-[#FF9B54] mt-1">
                      {footwearTop1 ? footwearTop1.reason : "—"}
                    </div>
                    <div className="text-xs font-mono text-[#A7B1A7] mt-1 tabular-nums">
                      {footwearTop1
                        ? `${footwearTop1.footwearCount} of ${verifiedStats.footwearOneStarTotal} Footwear 1★ (${footwearTop1.footwearPct.toFixed(1)}%)`
                        : "No Footwear 1-star reviews"}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#A7B1A7] leading-relaxed pt-1">
                  Summary of actual findings: Out of{" "}
                  <span className="text-[#F5F5F0] font-semibold tabular-nums">
                    {verifiedStats.totalOneStar}
                  </span>{" "}
                  1-star reviews classified, Fashion complaints are primarily concentrated in{" "}
                  <span className="text-[#F5F5F0] font-semibold">
                    {fashionTop1?.reason || "N/A"}
                  </span>{" "}
                  and visual/fabric expectations, whereas Footwear 1-star complaints are driven primarily by{" "}
                  <span className="text-[#F5F5F0] font-semibold">
                    {footwearTop1?.reason || "N/A"}
                  </span>{" "}
                  and structural construction defects.
                </p>
              </div>

              {/* Visual Comparison Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-5">
                  <TopReasonsBarChart
                    reasons={verifiedStats.rankedOneStarReasons}
                    totalOneStar={verifiedStats.totalOneStar}
                    showReasonData={verifiedStats.totalOneStar > 0}
                    subtitle={`Ranked 1-star drivers across ${verifiedStats.totalOneStar} verified AI complaints`}
                  />
                </div>

                <div className="lg:col-span-7">
                  <ComplaintAnalysisChart
                    oneStarReasons={verifiedStats.rankedOneStarReasons}
                    negativeReasons={verifiedStats.rankedNegativeReasons}
                    fashionOneStarTotal={verifiedStats.fashionOneStarTotal}
                    footwearOneStarTotal={verifiedStats.footwearOneStarTotal}
                    fashionNegativeTotal={verifiedStats.fashionNegativeTotal}
                    footwearNegativeTotal={verifiedStats.footwearNegativeTotal}
                    showReasonData={verifiedStats.rankedOneStarReasons.length > 0}
                  />
                </div>
              </div>

              {/* Category Comparison Table */}
              <div className="uc-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#273028] flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-[#F5F5F0]">
                    Ranked 1-Star Return Reasons: Fashion vs Footwear Comparison
                  </h3>
                  <span className="text-xs font-mono text-[#727C72] tabular-nums">
                    Verified from {verifiedStats.total} classified reviews
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#141915] border-b border-[#2C352E] text-[11px] font-semibold text-[#949E94]">
                        <th className="py-3 px-4">Rank</th>
                        <th className="py-3 px-4">Return Reason</th>
                        <th className="py-3 px-4 text-right">Fashion 1★</th>
                        <th className="py-3 px-4 text-right">Fashion Share</th>
                        <th className="py-3 px-4 text-right">Footwear 1★</th>
                        <th className="py-3 px-4 text-right">Footwear Share</th>
                        <th className="py-3 px-4 text-right">Total 1★</th>
                        <th className="py-3 px-4">Category Skew</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232B24]">
                      {verifiedStats.rankedOneStarReasons.map((row, idx) => (
                        <tr key={row.reason} className="hover:bg-[#1E251F] transition-colors">
                          <td className="py-3 px-4 font-mono text-[#727C72] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#F5F5F0]">
                            {row.reason}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A3E635]">
                            {row.fashionCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A7B1A7]">
                            {row.fashionPct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#FF9B54]">
                            {row.footwearCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A7B1A7]">
                            {row.footwearPct.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#F5F5F0]">
                            {row.totalCount}
                          </td>
                          <td className="py-3 px-4 text-[#A7B1A7]">
                            {row.dominantCategory}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
