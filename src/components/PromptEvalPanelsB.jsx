import React from "react";
import { Printer, Download } from "lucide-react";
import {
  computeVerifiedCounts,
  toCsvString,
  downloadTextFile,
} from "../utils/csvAndCleaning.js";
import { EVALUATION_STATUSES } from "../utils/taxonomy.js";

// Sub-panel E: Responsible AI Checklist & Observations
export function ResponsibleAiPanel({ responsibleAi, setResponsibleAi }) {
  const updateItem = (idx, field, value) => {
    setResponsibleAi((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  return (
    <div className="space-y-4">
      <div className="uc-card p-5 lg:p-6">
        <h3 className="font-display text-base font-semibold text-[#F5F5F0]">
          Responsible AI Governance Checklist
        </h3>
        <p className="text-xs text-[#A7B1A7] mt-1">
          Document verified safeguards, observed risks, and supporting notes across all five governance areas.
        </p>
      </div>

      <div className="space-y-3.5">
        {responsibleAi.map((item, idx) => (
          <div
            key={item.id}
            className="uc-card p-5 space-y-3.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-sm font-semibold text-[#F5F5F0]">
                  {item.title}
                </h4>
                <p className="text-xs text-[#949E94] mt-0.5">
                  {item.guidance}
                </p>
              </div>
              <select
                value={item.status}
                onChange={(e) => updateItem(idx, "status", e.target.value)}
                className="bg-[#111511] border border-[#2C352E] rounded-xl px-3 py-2 text-xs text-[#F5F5F0] shrink-0 focus:outline-none focus:border-[#A3E635]"
              >
                <option value="In Review">In Review</option>
                <option value="Verified">Verified</option>
                <option value="Needs Attention">Needs Attention</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-medium text-[#A7B1A7] mb-1.5">
                  Observations
                </label>
                <textarea
                  rows={3}
                  value={item.observations}
                  onChange={(e) =>
                    updateItem(idx, "observations", e.target.value)
                  }
                  placeholder="Record observed behaviour or risks..."
                  className="w-full bg-[#111511] border border-[#2C352E] rounded-xl p-3 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#A7B1A7] mb-1.5">
                  Supporting Notes / Controls
                </label>
                <textarea
                  rows={3}
                  value={item.notes}
                  onChange={(e) => updateItem(idx, "notes", e.target.value)}
                  placeholder="Document mitigation controls or evidence..."
                  className="w-full bg-[#111511] border border-[#2C352E] rounded-xl p-3 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635]"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Sub-panel F: Productivity Measurement
export function ProductivityPanel({ productivity, setProductivity }) {
  const manual = parseFloat(productivity.manualMinutes);
  const aiAssisted = parseFloat(productivity.aiMinutes);

  const hasValidNumbers =
    Number.isFinite(manual) &&
    Number.isFinite(aiAssisted) &&
    manual > 0 &&
    aiAssisted >= 0;

  const timeSaved = hasValidNumbers ? manual - aiAssisted : null;
  const improvementPct = hasValidNumbers ? ((manual - aiAssisted) / manual) * 100 : null;

  const updateField = (key, val) => {
    setProductivity((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="space-y-4">
      <div className="uc-card p-5 lg:p-6 space-y-5">
        <div>
          <h3 className="font-display text-base font-semibold text-[#F5F5F0]">
            Productivity Measurement & Iterative Prompt Improvements
          </h3>
          <p className="text-xs text-[#A7B1A7] mt-1">
            Enter your actual observed completion times (in minutes). Time saved and productivity improvement are calculated strictly from entered values.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#A7B1A7] mb-1.5">
              Manual Task Time (minutes)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={productivity.manualMinutes}
              onChange={(e) => updateField("manualMinutes", e.target.value)}
              placeholder="e.g. 90"
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A7B1A7] mb-1.5">
              AI-Assisted Time (minutes)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={productivity.aiMinutes}
              onChange={(e) => updateField("aiMinutes", e.target.value)}
              placeholder="e.g. 15"
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#F5F5F0] focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <div className="uc-inset p-3.5">
            <div className="text-xs text-[#949E94]">Time Saved</div>
            <div className="font-display text-2xl font-bold text-[#A3E635] font-mono tabular-nums mt-1">
              {timeSaved !== null ? `${timeSaved.toFixed(1)} min` : "—"}
            </div>
          </div>

          <div className="uc-inset p-3.5">
            <div className="text-xs text-[#949E94]">Productivity Improvement</div>
            <div className="font-display text-2xl font-bold text-[#F5F5F0] font-mono tabular-nums mt-1">
              {improvementPct !== null ? `${improvementPct.toFixed(1)}%` : "—"}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#273028]">
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-[#F5F5F0]">
              Improvement Iteration 1
            </label>
            <input
              type="text"
              value={productivity.iteration1Time}
              onChange={(e) => updateField("iteration1Time", e.target.value)}
              placeholder="Measured time / accuracy change (optional)"
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl px-3.5 py-2 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635]"
            />
            <textarea
              rows={3}
              value={productivity.iteration1Notes}
              onChange={(e) => updateField("iteration1Notes", e.target.value)}
              placeholder="Describe prompt or workflow refinement in Iteration 1 and measured effect..."
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl p-3 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635]"
            />
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-[#F5F5F0]">
              Improvement Iteration 2
            </label>
            <input
              type="text"
              value={productivity.iteration2Time}
              onChange={(e) => updateField("iteration2Time", e.target.value)}
              placeholder="Measured time / accuracy change (optional)"
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl px-3.5 py-2 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635]"
            />
            <textarea
              rows={3}
              value={productivity.iteration2Notes}
              onChange={(e) => updateField("iteration2Notes", e.target.value)}
              placeholder="Describe prompt or workflow refinement in Iteration 2 and measured effect..."
              className="w-full bg-[#111511] border border-[#2C352E] rounded-xl p-3 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// Reusable Case Study Report Document (shared by on-screen preview & top-level A4 print view)
export function CaseStudyReportDocument({
  rawReviews,
  stage1Result,
  stage2Results,
  comparisonHistory,
  testCases,
  repeatedRuns,
  responsibleAi,
  productivity,
  promptVersions,
}) {
  const hasAiResults = (stage2Results?.length || 0) > 0;
  const activeRecords = hasAiResults
    ? stage2Results
    : stage1Result?.cleanedReviews || rawReviews;

  const validRecords = activeRecords.filter(
    (r) =>
      (r.category === "Fashion" || r.category === "Footwear") &&
      Number.isInteger(Number(r.rating)) &&
      Number(r.rating) >= 1 &&
      Number(r.rating) <= 5
  );

  const normalizedForReport = validRecords.map((r) => ({
    ...r,
    return_reason: hasAiResults
      ? r.return_reason
      : r.expected_return_reason || "Other / Unclear",
  }));

  const reportStats = computeVerifiedCounts(normalizedForReport);
  const hasSuppliedReasons = validRecords.some(
    (r) => r.expected_return_reason && r.expected_return_reason.trim() !== ""
  );
  const showReasonVisuals = hasAiResults || hasSuppliedReasons;

  const fashionRecords = validRecords.filter((r) => r.category === "Fashion");
  const footwearRecords = validRecords.filter((r) => r.category === "Footwear");
  const fashionAvg =
    fashionRecords.length > 0
      ? (
          fashionRecords.reduce((a, r) => a + Number(r.rating), 0) /
          fashionRecords.length
        ).toFixed(1)
      : "0.0";
  const footwearAvg =
    footwearRecords.length > 0
      ? (
          footwearRecords.reduce((a, r) => a + Number(r.rating), 0) /
          footwearRecords.length
        ).toFixed(1)
      : "0.0";

  const overallAvg =
    validRecords.length > 0
      ? (
          validRecords.reduce((a, r) => a + Number(r.rating), 0) /
          validRecords.length
        ).toFixed(1)
      : "0.0";

  const executedTests = testCases.filter(
    (t) => Boolean(t.actual_result) || t.json_valid !== null
  );
  const untestedTestCount = Math.max(0, testCases.length - executedTests.length);
  const statusCounts = EVALUATION_STATUSES.reduce((acc, st) => {
    acc[st] = executedTests.filter((t) => t.status === st).length;
    return acc;
  }, {});

  const manual = parseFloat(productivity.manualMinutes);
  const aiAssisted = parseFloat(productivity.aiMinutes);
  const hasProd =
    Number.isFinite(manual) &&
    Number.isFinite(aiAssisted) &&
    manual > 0 &&
    aiAssisted >= 0;

  const hasIteration1 =
    Boolean(productivity.iteration1Time?.trim()) ||
    Boolean(productivity.iteration1Notes?.trim());
  const hasIteration2 =
    Boolean(productivity.iteration2Time?.trim()) ||
    Boolean(productivity.iteration2Notes?.trim());

  const ratingColors = {
    5: "#65A30D",
    4: "#84CC16",
    3: "#D97706",
    2: "#EA580C",
    1: "#FF9B54",
  };

  const topReasonList = reportStats.rankedOneStarReasons.slice(0, 6);
  const maxReasonPct = Math.max(
    10,
    ...topReasonList.map((r) => Math.max(r.fashionPct, r.footwearPct, r.totalPct))
  );

  const fashionOneStarRate =
    reportStats.byCategory.Fashion > 0
      ? (reportStats.fashionOneStarTotal / reportStats.byCategory.Fashion) * 100
      : 0;
  const footwearOneStarRate =
    reportStats.byCategory.Footwear > 0
      ? (reportStats.footwearOneStarTotal / reportStats.byCategory.Footwear) * 100
      : 0;

  const fastAvailableRuns = comparisonHistory.filter((c) => c.fast?.available);
  const reasoningAvailableRuns = comparisonHistory.filter(
    (c) => c.reasoning?.available
  );

  return (
    <div className="uc-card p-6 lg:p-7 space-y-5 print-surface text-xs leading-relaxed">
      {/* Report Title Header */}
      <div className="border-b border-[#273028] pb-3.5 print-surface">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#A3E635] print-fashion-ink">
            UrbanCart AI · Customer Review Intelligence Case Study Report
          </div>
          <div className="text-[11px] font-mono text-[#949E94] print-muted tabular-nums">
            Generated{" "}
            {new Date().toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </div>
        </div>
        <h2 className="font-display text-xl font-bold text-[#F5F5F0] print-surface mt-1">
          Customer Review Insight, Category Complaint Analysis &amp; Reply Assistant
        </h2>
        <p className="text-[#A7B1A7] print-muted mt-1">
          Business Question: &ldquo;Which return reasons drive 1-star reviews, and how do they differ by category?&rdquo;
        </p>
      </div>

      {/* 1. Dataset Overview & Pipeline Status */}
      <section className="space-y-2.5 print-break-inside-avoid">
        <h3 className="text-sm font-semibold text-[#F5F5F0] print-surface">
          1. Dataset Overview &amp; Pipeline Execution Status
        </h3>
        <p className="text-[#AEB5AE] print-muted">
          Loaded records: {rawReviews.length} (
          {rawReviews.some((r) => r.is_synthetic)
            ? "Synthetic demonstration dataset; ~8,000 monthly reviews represent business context only"
            : "Uploaded CSV dataset"}
          ).{" "}
          {stage1Result
            ? `Stage 1 cleaning produced ${stage1Result.validCount} valid anonymised records (${stage1Result.cleanedModifiedCount} cleaned/redacted, ${stage1Result.duplicateCount} duplicates removed, ${stage1Result.rejectedCount} rejected).`
            : "Stage 1 cleaning: Not run yet."}{" "}
          {hasAiResults
            ? `Stage 2 AI classification completed on ${stage2Results.length} reviews.`
            : "Stage 2 AI classification: Not run yet."}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="uc-inset p-3">
            <div className="text-[11px] text-[#949E94] print-muted">
              Valid Reviews (Avg ★)
            </div>
            <div className="text-base font-bold font-mono text-[#F5F5F0] print-surface tabular-nums mt-0.5">
              {reportStats.total} ({overallAvg}★)
            </div>
          </div>
          <div className="uc-inset p-3">
            <div className="text-[11px] text-[#949E94] print-muted">
              1-Star Complaints
            </div>
            <div className="text-base font-bold font-mono text-[#FF9B54] print-footwear-ink tabular-nums mt-0.5">
              {reportStats.totalOneStar} (
              {reportStats.total > 0
                ? ((reportStats.totalOneStar / reportStats.total) * 100).toFixed(1)
                : "0.0"}
              %)
            </div>
          </div>
          <div className="uc-inset p-3">
            <div className="text-[11px] text-[#949E94] print-muted">
              Fashion Avg ★
            </div>
            <div className="text-base font-bold font-mono text-[#A3E635] print-fashion-ink tabular-nums mt-0.5">
              {fashionAvg}★ ({reportStats.byCategory.Fashion})
            </div>
          </div>
          <div className="uc-inset p-3">
            <div className="text-[11px] text-[#949E94] print-muted">
              Footwear Avg ★
            </div>
            <div className="text-base font-bold font-mono text-[#FF9B54] print-footwear-ink tabular-nums mt-0.5">
              {footwearAvg}★ ({reportStats.byCategory.Footwear})
            </div>
          </div>
        </div>
      </section>

      {/* 2. Rating Distribution & Fashion vs Footwear Comparison */}
      <section className="space-y-2.5 print-break-inside-avoid">
        <h3 className="text-sm font-semibold text-[#F5F5F0] print-surface">
          2. Rating Distribution &amp; Fashion vs Footwear Comparison
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Print-safe Rating Distribution Horizontal Bar Chart */}
          <div className="uc-inset p-3.5 space-y-2">
            <div className="font-semibold text-[#F5F5F0] print-surface">
              1–5 Star Rating Distribution ({reportStats.total} reviews)
            </div>
            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = reportStats.byRating[star] || 0;
                const pct =
                  reportStats.total > 0 ? (count / reportStats.total) * 100 : 0;
                return (
                  <div
                    key={star}
                    className="flex items-center gap-2 text-[11px] font-mono tabular-nums"
                  >
                    <span className="w-7 text-[#F5F5F0] print-surface font-semibold shrink-0">
                      {star}★
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-[#1C231D] print-chart-track overflow-hidden border border-[#2C352E]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct > 0 ? Math.max(3, pct) : 0}%`,
                          backgroundColor: ratingColors[star],
                        }}
                      />
                    </div>
                    <span className="w-20 text-right text-[#A7B1A7] print-muted shrink-0">
                      {count} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Print-safe Category Comparison Visual Chart */}
          <div className="uc-inset p-3.5 space-y-2">
            <div className="font-semibold text-[#F5F5F0] print-surface">
              Fashion vs Footwear Performance
            </div>
            <div className="space-y-2 text-[11px] font-mono tabular-nums">
              {[
                {
                  label: "Total Reviews",
                  fVal: reportStats.byCategory.Fashion,
                  fwVal: reportStats.byCategory.Footwear,
                  fText: `${reportStats.byCategory.Fashion}`,
                  fwText: `${reportStats.byCategory.Footwear}`,
                  max: Math.max(
                    reportStats.byCategory.Fashion,
                    reportStats.byCategory.Footwear,
                    1
                  ),
                },
                {
                  label: "Average Rating (out of 5.0)",
                  fVal: Number(fashionAvg),
                  fwVal: Number(footwearAvg),
                  fText: `${fashionAvg}★`,
                  fwText: `${footwearAvg}★`,
                  max: 5,
                },
                {
                  label: "1-Star Complaint Share",
                  fVal: fashionOneStarRate,
                  fwVal: footwearOneStarRate,
                  fText: `${fashionOneStarRate.toFixed(1)}%`,
                  fwText: `${footwearOneStarRate.toFixed(1)}%`,
                  max: 100,
                },
              ].map((metric) => (
                <div key={metric.label} className="space-y-1">
                  <div className="text-[#A7B1A7] print-muted font-sans font-medium">
                    {metric.label}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-16 text-[#A3E635] print-fashion-ink shrink-0">
                      Fashion
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[#1C231D] print-chart-track overflow-hidden">
                      <div
                        className="h-full rounded-full print-fashion-bar"
                        style={{
                          width: `${
                            metric.fVal > 0
                              ? Math.max(4, (metric.fVal / metric.max) * 100)
                              : 0
                          }%`,
                          backgroundColor: "#A3E635",
                        }}
                      />
                    </div>
                    <span className="w-12 text-right text-[#F5F5F0] print-surface shrink-0">
                      {metric.fText}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-16 text-[#FF9B54] print-footwear-ink shrink-0">
                      Footwear
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[#1C231D] print-chart-track overflow-hidden">
                      <div
                        className="h-full rounded-full print-footwear-bar"
                        style={{
                          width: `${
                            metric.fwVal > 0
                              ? Math.max(4, (metric.fwVal / metric.max) * 100)
                              : 0
                          }%`,
                          backgroundColor: "#FF9B54",
                        }}
                      />
                    </div>
                    <span className="w-12 text-right text-[#F5F5F0] print-surface shrink-0">
                      {metric.fwText}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Complaint Analysis Chart & Table (split blocks so table/chart never clip on A4 break) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F5F5F0] print-surface">
            3. Complaint Analysis — 1-Star Return Reasons (Fashion vs Footwear)
          </h3>
          <span className="text-[11px] font-mono text-[#949E94] print-muted">
            {hasAiResults
              ? "Source: Verified Stage 2 AI Results"
              : "Source: Supplied Dataset Labels (Stage 2 AI not run)"}
          </span>
        </div>

        {!showReasonVisuals || topReasonList.length === 0 ? (
          <p className="text-[#949E94] print-muted">
            No return reason breakdown available yet. Run Stage 2 AI classification to populate verified 1-star complaint counts.
          </p>
        ) : (
          <>
            {/* Visual Paired Bar Chart kept unbroken */}
            <div className="uc-inset p-3.5 space-y-2 print-break-inside-avoid">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#F5F5F0] print-surface">
                  Top 1-Star Return Reasons Share by Category (%)
                </span>
                <span className="font-mono">
                  <span className="text-[#A3E635] print-fashion-ink font-semibold">
                    ■ Fashion
                  </span>
                  <span className="mx-2 text-[#4F5B50]">·</span>
                  <span className="text-[#FF9B54] print-footwear-ink font-semibold">
                    ■ Footwear
                  </span>
                </span>
              </div>
              <div className="space-y-2">
                {topReasonList.map((r) => (
                  <div
                    key={r.reason}
                    className="grid grid-cols-12 items-center gap-2 text-[11px]"
                  >
                    <div className="col-span-4 truncate font-medium text-[#F5F5F0] print-surface">
                      {r.reason}
                    </div>
                    <div className="col-span-8 space-y-1 font-mono tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-[#1C231D] print-chart-track overflow-hidden">
                          <div
                            className="h-full rounded-full print-fashion-bar"
                            style={{
                              width: `${
                                r.fashionPct > 0
                                  ? Math.max(3, (r.fashionPct / maxReasonPct) * 100)
                                  : 0
                              }%`,
                              backgroundColor: "#A3E635",
                            }}
                          />
                        </div>
                        <span className="w-16 text-right text-[#A3E635] print-fashion-ink shrink-0">
                          {r.fashionPct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-[#1C231D] print-chart-track overflow-hidden">
                          <div
                            className="h-full rounded-full print-footwear-bar"
                            style={{
                              width: `${
                                r.footwearPct > 0
                                  ? Math.max(3, (r.footwearPct / maxReasonPct) * 100)
                                  : 0
                              }%`,
                              backgroundColor: "#FF9B54",
                            }}
                          />
                        </div>
                        <span className="w-16 text-right text-[#FF9B54] print-footwear-ink shrink-0">
                          {r.footwearPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Table flows cleanly across A4 page boundaries with repeating thead */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-[#343C34] print-surface text-[11px]">
                <thead>
                  <tr className="bg-[#232B24] print-table-head border-b border-[#343C34]">
                    <th className="py-1.5 px-2.5">Return Reason</th>
                    <th className="py-1.5 px-2.5 text-right">Fashion 1★</th>
                    <th className="py-1.5 px-2.5 text-right">Footwear 1★</th>
                    <th className="py-1.5 px-2.5 text-right">Total 1★</th>
                    <th className="py-1.5 px-2.5">Category Skew</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#343C34]">
                  {reportStats.rankedOneStarReasons.map((r) => (
                    <tr key={r.reason}>
                      <td className="py-1.5 px-2.5 font-medium">{r.reason}</td>
                      <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-[#A3E635] print-fashion-ink">
                        {r.fashionCount} ({r.fashionPct.toFixed(1)}%)
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-[#FF9B54] print-footwear-ink">
                        {r.footwearCount} ({r.footwearPct.toFixed(1)}%)
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold">
                        {r.totalCount}
                      </td>
                      <td className="py-1.5 px-2.5">{r.dominantCategory}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* 4. Model Comparison */}
      <section className="space-y-2 print-break-inside-avoid">
        <h3 className="text-sm font-semibold text-[#F5F5F0] print-surface">
          4. Model Comparison (Fast vs Reasoning)
        </h3>
        {comparisonHistory.length === 0 ? (
          <p className="text-[#949E94] print-muted">
            Not tested yet — no Fast vs Reasoning comparison runs have been executed.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-[#AEB5AE] print-muted font-mono text-[11px] tabular-nums">
              Recorded runs: {comparisonHistory.length} · Fast available:{" "}
              {fastAvailableRuns.length}/{comparisonHistory.length} · Reasoning available:{" "}
              {reasoningAvailableRuns.length}/{comparisonHistory.length}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-[#343C34] print-surface text-[11px]">
                <thead>
                  <tr className="bg-[#232B24] print-table-head border-b border-[#343C34]">
                    <th className="py-1.5 px-2.5">Review</th>
                    <th className="py-1.5 px-2.5">Expected</th>
                    <th className="py-1.5 px-2.5">Fast Model</th>
                    <th className="py-1.5 px-2.5">Reasoning Model</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#343C34]">
                  {comparisonHistory.slice(0, 6).map((c) => (
                    <tr key={c.runId}>
                      <td className="py-1.5 px-2.5 font-mono">{c.review_id}</td>
                      <td className="py-1.5 px-2.5">{c.expected}</td>
                      <td className="py-1.5 px-2.5 font-mono">
                        {c.fast?.available
                          ? `${c.fast.parsed?.return_reason} (${c.fast.durationMs}ms)`
                          : `Unavailable${c.fast?.error ? `: ${c.fast.error}` : ""}`}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono">
                        {c.reasoning?.available
                          ? `${c.reasoning.parsed?.return_reason} (${c.reasoning.durationMs}ms)`
                          : `Unavailable${c.reasoning?.error ? `: ${c.reasoning.error}` : ""}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 5. Validation & Repeated Run Consistency */}
      <section className="space-y-2 print-break-inside-avoid">
        <h3 className="text-sm font-semibold text-[#F5F5F0] print-surface">
          5. Validation &amp; Repeated Run Consistency
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
          <div className="uc-inset p-3 space-y-1">
            <div className="font-semibold text-[#F5F5F0] print-surface">
              30-Case Evaluation Harness
            </div>
            {executedTests.length === 0 ? (
              <p className="text-[#949E94] print-muted">
                Not tested yet (0/{testCases.length} cases executed).
              </p>
            ) : (
              <p className="text-[#AEB5AE] print-muted font-mono tabular-nums">
                Executed: {executedTests.length}/{testCases.length} ({untestedTestCount} untested) ·
                Correct: {statusCounts.Correct} · Partly Correct: {statusCounts["Partly Correct"]} ·
                Wrong: {statusCounts.Wrong} · Unverifiable: {statusCounts.Unverifiable}
              </p>
            )}
          </div>
          <div className="uc-inset p-3 space-y-1">
            <div className="font-semibold text-[#F5F5F0] print-surface">
              10-Repeat Consistency Test
            </div>
            {repeatedRuns.length === 0 ? (
              <p className="text-[#949E94] print-muted">
                Not tested yet (0/10 repeated runs recorded).
              </p>
            ) : (
              <p className="text-[#AEB5AE] print-muted font-mono tabular-nums">
                Recorded runs: {repeatedRuns.length}/10 · Unique reasons returned:{" "}
                {new Set(repeatedRuns.map((r) => r.return_reason).filter(Boolean)).size}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 6. Responsible AI Observations */}
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-[#F5F5F0] print-surface">
          6. Responsible AI Observations
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse border border-[#343C34] print-surface text-[11px]">
            <thead>
              <tr className="bg-[#232B24] print-table-head border-b border-[#343C34]">
                <th className="py-1.5 px-2.5 w-44">Governance Area</th>
                <th className="py-1.5 px-2.5 w-28">Status</th>
                <th className="py-1.5 px-2.5">Observations &amp; Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#343C34]">
              {responsibleAi.map((item) => (
                <tr key={item.id}>
                  <td className="py-1.5 px-2.5 font-semibold align-top">
                    {item.title}
                  </td>
                  <td className="py-1.5 px-2.5 font-mono align-top">
                    {item.status}
                  </td>
                  <td className="py-1.5 px-2.5 align-top text-[#AEB5AE] print-muted">
                    <div>
                      {item.observations || "No observations recorded yet."}
                    </div>
                    {item.notes && (
                      <div className="mt-0.5 text-[10px] opacity-90">
                        Control/Note: {item.notes}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Productivity Measurements & Prompt Improvement History */}
      <section className="space-y-2 print-break-inside-avoid">
        <h3 className="text-sm font-semibold text-[#F5F5F0] print-surface">
          7. Productivity Improvements &amp; Prompt Iteration History
        </h3>
        {hasProd ? (
          <p className="text-[#AEB5AE] print-muted font-mono text-[11px] tabular-nums">
            Manual Task: {manual} min · AI-Assisted: {aiAssisted} min · Time Saved:{" "}
            {(manual - aiAssisted).toFixed(1)} min · Productivity Improvement:{" "}
            {(((manual - aiAssisted) / manual) * 100).toFixed(1)}%
          </p>
        ) : (
          <p className="text-[#949E94] print-muted">
            Productivity timings not measured yet (enter manual and AI-assisted minutes in F. Productivity).
          </p>
        )}

        {(hasIteration1 || hasIteration2) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
            {hasIteration1 && (
              <div className="uc-inset p-2.5">
                <div className="font-semibold text-[#F5F5F0] print-surface">
                  Iteration 1 {productivity.iteration1Time ? `(${productivity.iteration1Time})` : ""}
                </div>
                <p className="text-[#AEB5AE] print-muted mt-0.5">
                  {productivity.iteration1Notes || "No notes recorded."}
                </p>
              </div>
            )}
            {hasIteration2 && (
              <div className="uc-inset p-2.5">
                <div className="font-semibold text-[#F5F5F0] print-surface">
                  Iteration 2 {productivity.iteration2Time ? `(${productivity.iteration2Time})` : ""}
                </div>
                <p className="text-[#AEB5AE] print-muted mt-0.5">
                  {productivity.iteration2Notes || "No notes recorded."}
                </p>
              </div>
            )}
          </div>
        )}

        <ul className="space-y-1 text-[#AEB5AE] print-muted text-[11px] pt-1">
          {promptVersions.map((v) => (
            <li key={v.versionId}>
              <span className="font-semibold text-[#F5F5F0] print-surface">
                {v.label}
              </span>{" "}
              ({v.timestamp}): {v.note}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// Sub-panel G: Report and Export
export function ReportExportPanel({
  rawReviews,
  stage1Result,
  stage2Results,
  comparisonHistory,
  testCases,
  repeatedRuns,
  responsibleAi,
  productivity,
  promptVersions,
}) {
  const verifiedStats = computeVerifiedCounts(stage2Results || []);
  const executedTests = testCases.filter(
    (t) => Boolean(t.actual_result) || t.json_valid !== null
  );
  const statusCounts = EVALUATION_STATUSES.reduce((acc, st) => {
    acc[st] = executedTests.filter((t) => t.status === st).length;
    return acc;
  }, {});

  const handlePrintPdf = () => {
    try {
      window.focus();
      window.print();
    } catch {
      window.print();
    }
  };

  const handleExportJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      datasetOverview: {
        rawCount: rawReviews.length,
        isSynthetic: rawReviews.some((r) => r.is_synthetic),
        stage1: stage1Result
          ? {
              processedCount: stage1Result.processedCount,
              validCount: stage1Result.validCount,
              cleanedModifiedCount: stage1Result.cleanedModifiedCount,
              duplicateCount: stage1Result.duplicateCount,
              rejectedCount: stage1Result.rejectedCount,
            }
          : null,
      },
      complaintAnalysis: verifiedStats,
      modelComparison: comparisonHistory,
      validationSummary: {
        executedCount: executedTests.length,
        untestedCount: Math.max(0, testCases.length - executedTests.length),
        statusCounts,
        testCases,
        repeatedRuns,
      },
      responsibleAi,
      productivity,
      promptVersions,
    };
    downloadTextFile(
      "urbancart_ai_case_study_report.json",
      JSON.stringify(payload, null, 2),
      "application/json"
    );
  };

  const handleExportCsv = () => {
    const rows = stage2Results.length > 0 ? stage2Results : rawReviews;
    const headers = [
      "review_id",
      "category",
      "rating",
      "sentiment",
      "return_reason",
      "evidence",
      "expected_return_reason",
    ];
    const csv = toCsvString(headers, rows);
    downloadTextFile(
      "urbancart_ai_report_data.csv",
      csv,
      "text/csv;charset=utf-8"
    );
  };

  return (
    <div className="space-y-4 no-print">
      <div className="uc-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-[#F5F5F0]">
            Assignment Report &amp; Export (A4 Print / Save as PDF)
          </h3>
          <p className="text-xs text-[#A7B1A7] mt-0.5">
            Prints a formatted 2–3 page A4 case-study report with dataset metrics, category charts, validation, Responsible AI, and productivity data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#F5F5F0] hover:border-[#4F5B50] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#A7B1A7]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs font-medium text-[#F5F5F0] hover:border-[#4F5B50] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#A7B1A7]" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* On-screen preview; dedicated top-level .print-only copy handles A4 print output */}
      <CaseStudyReportDocument
        rawReviews={rawReviews}
        stage1Result={stage1Result}
        stage2Results={stage2Results}
        comparisonHistory={comparisonHistory}
        testCases={testCases}
        repeatedRuns={repeatedRuns}
        responsibleAi={responsibleAi}
        productivity={productivity}
        promptVersions={promptVersions}
      />
    </div>
  );
}
