import React from "react";
import {
  ArrowRight,
  MessageSquare,
  Star,
  AlertTriangle,
  Tag,
  Shirt,
  Footprints,
  Lightbulb,
  Target,
  Sparkles,
  ShieldCheck,
  Send,
  Filter,
} from "lucide-react";
import { computeVerifiedCounts } from "../utils/csvAndCleaning.js";
import {
  RatingDonutChart,
  CategoryComparisonChart,
  TopReasonsBarChart,
  ComplaintAnalysisChart,
  ReviewTrendsChart,
} from "./Charts.jsx";

export default function OverviewSection({
  rawReviews,
  stage1Result,
  stage2Results,
  onNavigate,
}) {
  const hasAiResults = stage2Results && stage2Results.length > 0;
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

  const normalizedForCounts = validRecords.map((r) => ({
    ...r,
    return_reason: hasAiResults
      ? r.return_reason
      : r.expected_return_reason || "Other / Unclear",
  }));

  const stats = computeVerifiedCounts(normalizedForCounts);
  const totalCount = stats.total || 1;

  const sumAll = validRecords.reduce((acc, r) => acc + Number(r.rating), 0);
  const avgRating =
    validRecords.length > 0 ? (sumAll / validRecords.length).toFixed(1) : "0.0";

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

  const hasSuppliedReasons = validRecords.some(
    (r) => r.expected_return_reason && r.expected_return_reason.trim() !== ""
  );
  const showReasonData = hasAiResults || hasSuppliedReasons;

  const overallTopOneStar = stats.rankedOneStarReasons[0];
  const fashionTop = stats.rankedOneStarReasons
    .filter((r) => r.fashionCount > 0)
    .sort((a, b) => b.fashionCount - a.fashionCount)[0];
  const footwearTop = stats.rankedOneStarReasons
    .filter((r) => r.footwearCount > 0)
    .sort((a, b) => b.footwearCount - a.footwearCount)[0];

  const isSynthetic = rawReviews.some((r) => r.is_synthetic);

  const pendingClassification = Math.max(
    0,
    (stage1Result?.validCount || validRecords.length) - (stage2Results?.length || 0)
  );

  const pipelineNodes = [
    {
      label: "Clean",
      done: Boolean(stage1Result),
      statusText: stage1Result ? `${stage1Result.validCount} cleaned` : "Not run",
      icon: Filter,
      target: "analysis",
    },
    {
      label: "Classify",
      done: hasAiResults,
      statusText: hasAiResults ? `${stage2Results.length} classified` : "Not run",
      icon: Sparkles,
      target: "analysis",
    },
    {
      label: "Verify",
      done: hasAiResults,
      statusText: hasAiResults ? "Verified" : "Not run",
      icon: ShieldCheck,
      target: "analysis",
    },
    {
      label: "Respond",
      done: false,
      statusText: "Human Draft",
      icon: Send,
      target: "reply",
    },
  ];

  const completedStages = pipelineNodes.filter((n) => n.done).length;
  const trackProgressPct =
    completedStages === 0
      ? 0
      : completedStages === 1
      ? 33
      : Math.min(100, (completedStages / 3) * 100);

  const fashionOneStarPct =
    stats.byCategory.Fashion > 0
      ? ((stats.fashionOneStarTotal / stats.byCategory.Fashion) * 100).toFixed(1)
      : "0.0";
  const footwearOneStarPct =
    stats.byCategory.Footwear > 0
      ? ((stats.footwearOneStarTotal / stats.byCategory.Footwear) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-7">
      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-[#1A201B] border border-[#2F3931] rounded-[14px] shadow-[inset_0_1px_0_rgba(245,245,240,0.04),0_12px_28px_-12px_rgba(0,0,0,0.65)] px-6 py-7 lg:px-8 lg:py-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">

        <div className="relative z-10 space-y-2.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-[#A3E635]">
            <span>Customer Intelligence</span>
            <span className="text-[#4F5B50]" aria-hidden="true">·</span>
            <span className="text-[#A7B1A7]">
              {isSynthetic ? "Synthetic Dataset" : "Uploaded CSV"}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F5F0] leading-[1.12]">
            Every Review Tells a <span className="text-[#A3E635]">Story.</span>
          </h1>
          <p className="text-sm text-[#A7B1A7] leading-relaxed max-w-xl">
            Turn Fashion and Footwear customer feedback into verified return-reason patterns and policy-compliant support replies.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-4 sm:gap-6 shrink-0">
          <div className="flex flex-col items-center shrink-0">
            <svg
              viewBox="0 0 108 72"
              className="w-24 sm:w-28 h-[64px] sm:h-[72px] overflow-visible"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <filter
                  id="ucCartBorderGlow"
                  filterUnits="userSpaceOnUse"
                  x="-6"
                  y="-6"
                  width="120"
                  height="84"
                >
                  <feGaussianBlur stdDeviation="1" result="blur" />
                </filter>
              </defs>

              {/* Floating cart group (subtle 5px vertical loop) */}
              <g className="uc-cart-float">
                {/* Clean minimal shopping cart outline */}
                <path
                  d="M18 15H28L36 47H78"
                  stroke="#A3E635"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M30 23H86L78 47"
                  stroke="#A3E635"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Seamless shining lime-green light along handle -> basket -> lower frame -> left wall */}
                <path
                  d="M18 15H28L30 23H86L78 47H36L30 23"
                  pathLength="100"
                  className="uc-cart-border-light"
                  stroke="#A3E635"
                  strokeWidth="2.8"
                  strokeOpacity="0.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#ucCartBorderGlow)"
                />
                <path
                  d="M18 15H28L30 23H86L78 47H36L30 23"
                  pathLength="100"
                  className="uc-cart-border-light"
                  stroke="#ECFCCB"
                  strokeWidth="1.85"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Sequential falling review cards settling neatly inside the basket */}
                <g className="uc-fall-card uc-fall-card-1">
                  <rect
                    x="38.5"
                    y="33.5"
                    width="11.5"
                    height="10.5"
                    rx="1.8"
                    fill="#151B16"
                    stroke="#A3E635"
                    strokeWidth="1.1"
                  />
                  <polygon
                    points="42.1,35.4 42.6,36.5 43.8,36.7 42.9,37.5 43.1,38.7 42.1,38.1 41.1,38.7 41.3,37.5 40.4,36.7 41.6,36.5"
                    fill="#A3E635"
                  />
                  <line
                    x1="44.8"
                    y1="37.2"
                    x2="47.8"
                    y2="37.2"
                    stroke="#A3E635"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.7"
                  />
                  <line
                    x1="40.8"
                    y1="40.4"
                    x2="47.8"
                    y2="40.4"
                    stroke="#A3E635"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.5"
                  />
                  <line
                    x1="40.8"
                    y1="42.3"
                    x2="45.6"
                    y2="42.3"
                    stroke="#A3E635"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.35"
                  />
                </g>

                <g className="uc-fall-card uc-fall-card-2">
                  <rect
                    x="52"
                    y="33.5"
                    width="11.5"
                    height="10.5"
                    rx="1.8"
                    fill="#151B16"
                    stroke="#FF9B54"
                    strokeWidth="1.1"
                  />
                  <polygon
                    points="55.6,35.4 56.1,36.5 57.3,36.7 56.4,37.5 56.6,38.7 55.6,38.1 54.6,38.7 54.8,37.5 53.9,36.7 55.1,36.5"
                    fill="#FF9B54"
                  />
                  <line
                    x1="58.3"
                    y1="37.2"
                    x2="61.3"
                    y2="37.2"
                    stroke="#FF9B54"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.7"
                  />
                  <line
                    x1="54.3"
                    y1="40.4"
                    x2="61.3"
                    y2="40.4"
                    stroke="#FF9B54"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.5"
                  />
                  <line
                    x1="54.3"
                    y1="42.3"
                    x2="59.1"
                    y2="42.3"
                    stroke="#FF9B54"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.35"
                  />
                </g>

                <g className="uc-fall-card uc-fall-card-3">
                  <rect
                    x="65.5"
                    y="33.5"
                    width="11.5"
                    height="10.5"
                    rx="1.8"
                    fill="#151B16"
                    stroke="#A3E635"
                    strokeWidth="1.1"
                  />
                  <polygon
                    points="69.1,35.4 69.6,36.5 70.8,36.7 69.9,37.5 70.1,38.7 69.1,38.1 68.1,38.7 68.3,37.5 67.4,36.7 68.6,36.5"
                    fill="#A3E635"
                  />
                  <line
                    x1="71.8"
                    y1="37.2"
                    x2="74.8"
                    y2="37.2"
                    stroke="#A3E635"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.7"
                  />
                  <line
                    x1="67.8"
                    y1="40.4"
                    x2="74.8"
                    y2="40.4"
                    stroke="#A3E635"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.5"
                  />
                  <line
                    x1="67.8"
                    y1="42.3"
                    x2="72.6"
                    y2="42.3"
                    stroke="#A3E635"
                    strokeWidth="1"
                    strokeLinecap="round"
                    strokeOpacity="0.35"
                  />
                </g>

                {/* Gentle rotating left wheel */}
                <g className="uc-wheel-spin">
                  <circle
                    cx="44"
                    cy="56"
                    r="4.2"
                    stroke="#A3E635"
                    strokeWidth="1.65"
                  />
                  <line
                    x1="44"
                    y1="52.6"
                    x2="44"
                    y2="59.4"
                    stroke="#A3E635"
                    strokeWidth="1.15"
                    strokeOpacity="0.7"
                    strokeLinecap="round"
                  />
                  <line
                    x1="40.6"
                    y1="56"
                    x2="47.4"
                    y2="56"
                    stroke="#A3E635"
                    strokeWidth="1.15"
                    strokeOpacity="0.7"
                    strokeLinecap="round"
                  />
                </g>

                {/* Gentle rotating right wheel */}
                <g className="uc-wheel-spin">
                  <circle
                    cx="70"
                    cy="56"
                    r="4.2"
                    stroke="#A3E635"
                    strokeWidth="1.65"
                  />
                  <line
                    x1="70"
                    y1="52.6"
                    x2="70"
                    y2="59.4"
                    stroke="#A3E635"
                    strokeWidth="1.15"
                    strokeOpacity="0.7"
                    strokeLinecap="round"
                  />
                  <line
                    x1="66.6"
                    y1="56"
                    x2="73.4"
                    y2="56"
                    stroke="#A3E635"
                    strokeWidth="1.15"
                    strokeOpacity="0.7"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            </svg>
          </div>

          <div className="bg-[#111511]/90 border border-[#2C352E] rounded-xl px-5 py-4 min-w-[195px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display text-2xl font-bold text-[#A3E635] font-mono tabular-nums leading-none">
                {rawReviews.length}
              </span>
              <span className="text-xs font-medium text-[#F5F5F0]">
                {isSynthetic ? "Synthetic" : "CSV"} rows
              </span>
            </div>
            <div className="text-xs text-[#A7B1A7] mt-1.5">
              Loaded in active workspace
            </div>
            <div className="text-[11px] text-[#727C72] mt-1 pt-1.5 border-t border-[#232B24]">
              Business context: ~8,000 / month
            </div>
          </div>
        </div>
      </div>

      {/* 6-Card KPI Strip (clean, factual figures without decorative mini graphs) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="uc-card p-4.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A7B1A7]">Loaded Reviews</span>
            <span className="w-7 h-7 rounded-lg bg-[#A3E635]/12 flex items-center justify-center shrink-0">
              <MessageSquare className="w-3.5 h-3.5 text-[#A3E635]" />
            </span>
          </div>
          <div className="font-display text-2xl font-bold text-[#F5F5F0] tabular-nums">
            {rawReviews.length}
          </div>
          <div className="text-[11px] font-mono text-[#949E94] tabular-nums">
            {validRecords.length} valid records
          </div>
        </div>

        <div className="uc-card p-4.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A7B1A7]">1-Star Reviews</span>
            <span className="w-7 h-7 rounded-lg bg-[#FF9B54]/12 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 text-[#FF9B54]" />
            </span>
          </div>
          <div className="font-display text-2xl font-bold text-[#FF9B54] tabular-nums">
            {stats.totalOneStar}
          </div>
          <div className="text-[11px] font-mono text-[#FF9B54] tabular-nums">
            {((stats.totalOneStar / totalCount) * 100).toFixed(1)}% of valid
          </div>
        </div>

        <div className="uc-card p-4.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A7B1A7]">Avg Rating</span>
            <span className="w-7 h-7 rounded-lg bg-[#A3E635]/12 flex items-center justify-center shrink-0">
              <Star className="w-3.5 h-3.5 text-[#A3E635]" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-[#F5F5F0] tabular-nums">
              {avgRating}
            </span>
            <span className="text-xs font-mono text-[#949E94]">/ 5.0</span>
          </div>
          <div className="text-[11px] font-mono tabular-nums">
            <span className="text-[#A3E635]">F {fashionAvg}★</span>
            <span className="text-[#4F5B50] mx-1">·</span>
            <span className="text-[#FF9B54]">Fw {footwearAvg}★</span>
          </div>
        </div>

        <div className="uc-card p-4.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A7B1A7]">Fashion Reviews</span>
            <span className="w-7 h-7 rounded-lg bg-[#A3E635]/12 flex items-center justify-center shrink-0">
              <Shirt className="w-3.5 h-3.5 text-[#A3E635]" />
            </span>
          </div>
          <div className="font-display text-2xl font-bold text-[#F5F5F0] tabular-nums">
            {stats.byCategory.Fashion}
          </div>
          <div className="text-[11px] font-mono text-[#A3E635] tabular-nums">
            {stats.fashionOneStarTotal} 1★ ({fashionOneStarPct}%)
          </div>
        </div>

        <div className="uc-card p-4.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A7B1A7]">Footwear Reviews</span>
            <span className="w-7 h-7 rounded-lg bg-[#FF9B54]/12 flex items-center justify-center shrink-0">
              <Footprints className="w-3.5 h-3.5 text-[#FF9B54]" />
            </span>
          </div>
          <div className="font-display text-2xl font-bold text-[#F5F5F0] tabular-nums">
            {stats.byCategory.Footwear}
          </div>
          <div className="text-[11px] font-mono text-[#FF9B54] tabular-nums">
            {stats.footwearOneStarTotal} 1★ ({footwearOneStarPct}%)
          </div>
        </div>

        <div className="uc-card p-4.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#A7B1A7]">Top 1-Star Driver</span>
            <span className="w-7 h-7 rounded-lg bg-[#A3E635]/12 flex items-center justify-center shrink-0">
              <Tag className="w-3.5 h-3.5 text-[#A3E635]" />
            </span>
          </div>
          <div className="text-sm font-semibold text-[#F5F5F0] truncate">
            {showReasonData && overallTopOneStar
              ? overallTopOneStar.reason
              : "Not analyzed"}
          </div>
          <div className="text-[11px] text-[#949E94] font-mono tabular-nums">
            {showReasonData && overallTopOneStar
              ? `${overallTopOneStar.totalCount}/${stats.totalOneStar} 1★ · ${
                  hasAiResults ? "AI-verified" : "Supplied label"
                }`
              : "Run Stage 2 to classify"}
          </div>
        </div>
      </div>

      {/* Middle Row: 4-Stage Pipeline Card (7 cols) + Interactive Rating Distribution Donut (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 uc-card p-5 lg:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
                Review Intelligence Pipeline
              </h2>
              <p className="text-xs text-[#949E94] mt-0.5">
                Stage 1–4 execution status on the active dataset
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("analysis")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3E635] hover:text-[#B8F24B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{hasAiResults ? "Open Analysis Pipeline" : "Start AI Analysis"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 my-auto py-1">
            <div className="relative flex-1 grid grid-cols-2 sm:grid-cols-4 gap-5 sm:gap-3 items-start px-1">
              {/* Connecting baseline track + subtle decorative moving electric-lime light */}
              <div
                className="hidden sm:block absolute top-[34px] -translate-y-1/2 left-[12.5%] right-[12.5%] h-[3px] rounded-full bg-[#242D25] overflow-hidden z-0 pointer-events-none"
                aria-hidden="true"
              >
                <div
                  className="h-full bg-[#A3E635]/75 transition-all duration-300 rounded-full"
                  style={{ width: `${trackProgressPct}%` }}
                />
                <div className="absolute inset-y-0 left-0 rounded-full uc-pipeline-beam no-print" />
              </div>

              {pipelineNodes.map((step) => {
                const Icon = step.icon;
                return (
                  <button
                    key={step.label}
                    type="button"
                    onClick={() => onNavigate(step.target)}
                    className="relative z-10 flex flex-col items-center text-center group cursor-pointer focus-visible:outline-none"
                  >
                    <div
                      className={`w-[68px] h-[68px] rounded-full flex items-center justify-center border-2 transition-all duration-200 group-hover:-translate-y-0.5 ${
                        step.done
                          ? "bg-[#162118] border-[#A3E635] text-[#A3E635] shadow-[0_0_24px_-4px_rgba(163,230,53,0.5),inset_0_0_12px_-6px_rgba(163,230,53,0.3)]"
                          : "bg-[#131914] border-[#38463B] text-[#B4BEB4] shadow-[0_0_18px_-6px_rgba(163,230,53,0.22),inset_0_0_10px_-6px_rgba(163,230,53,0.1)] group-hover:border-[#A3E635]/75 group-hover:text-[#F5F5F0] group-hover:shadow-[0_0_22px_-4px_rgba(163,230,53,0.4)]"
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="mt-3 text-[13px] font-semibold text-[#F5F5F0] leading-tight">
                      {step.label}
                    </div>
                    <div
                      className={`mt-1 min-h-[16px] text-[11px] font-mono tabular-nums leading-tight ${
                        step.done ? "text-[#A3E635]" : "text-[#949E94]"
                      }`}
                    >
                      {step.statusText}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="uc-inset px-4 py-3.5 md:w-[216px] shrink-0 space-y-2.5 text-xs">
              <div className="text-[11px] font-medium text-[#727C72] pb-2 border-b border-[#232B24] flex items-center justify-between">
                <span>Processing Status</span>
                <span className="font-mono tabular-nums text-[#A7B1A7]">
                  {validRecords.length} valid
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#A7B1A7]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      stage1Result ? "bg-[#A3E635]" : "bg-[#525E53]"
                    }`}
                  />
                  Stage 1 Cleaned
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    stage1Result ? "text-[#A3E635]" : "text-[#949E94]"
                  }`}
                >
                  {stage1Result ? stage1Result.validCount : "Not run"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#A7B1A7]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      hasAiResults ? "bg-[#A3E635]" : "bg-[#525E53]"
                    }`}
                  />
                  AI Classified
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    hasAiResults ? "text-[#A3E635]" : "text-[#949E94]"
                  }`}
                >
                  {stage2Results?.length || 0}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#A7B1A7]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF9B54]" />
                  Pending AI
                </span>
                <span className="font-mono font-semibold text-[#FF9B54] tabular-nums">
                  {pendingClassification}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <RatingDonutChart
            stats={stats}
            avgRating={avgRating}
            title="Rating Distribution"
            subtitle="1–5 star distribution across active records"
          />
        </div>
      </div>

      {/* Primary Charts Row: Category Comparison (Grouped Bar) + Top Return Reasons (Ranked Horizontal Bar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-6">
          <CategoryComparisonChart
            stats={stats}
            fashionAvg={fashionAvg}
            footwearAvg={footwearAvg}
            fashionRecords={fashionRecords}
            footwearRecords={footwearRecords}
          />
        </div>

        <div className="lg:col-span-6">
          <TopReasonsBarChart
            reasons={stats.rankedOneStarReasons}
            totalOneStar={stats.totalOneStar}
            showReasonData={showReasonData}
            subtitle={
              hasAiResults
                ? `Verified Stage 2 AI classifications (${stats.totalOneStar} 1★)`
                : `From supplied dataset labels (${stats.totalOneStar} 1★ · Stage 2 AI not run)`
            }
            onAction={() => onNavigate("analysis")}
            actionLabel="Full Audit"
          />
        </div>
      </div>

      {/* Category-Wise Return Reason Comparison */}
      <ComplaintAnalysisChart
        oneStarReasons={stats.rankedOneStarReasons}
        negativeReasons={stats.rankedNegativeReasons}
        fashionOneStarTotal={stats.fashionOneStarTotal}
        footwearOneStarTotal={stats.footwearOneStarTotal}
        fashionNegativeTotal={stats.fashionNegativeTotal}
        footwearNegativeTotal={stats.footwearNegativeTotal}
        showReasonData={showReasonData}
        dataSourceLabel={
          hasAiResults
            ? "Verified Stage 2 AI classifications"
            : "Supplied dataset labels (Stage 2 AI not run)"
        }
        onRunAnalysis={() => onNavigate("analysis")}
      />

      {/* Conditional Line Chart: Rendered ONLY when valid date data exists in active records */}
      <ReviewTrendsChart records={validRecords} />

      {/* Bottom Business Insight Strip */}
      <div className="uc-card px-5 py-4 lg:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#A3E635]/12 border border-[#A3E635]/25 flex items-center justify-center shrink-0 mt-0.5">
            <Lightbulb className="w-4 h-4 text-[#A3E635]" />
          </div>
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-[#A3E635]">
              {hasAiResults ? "Verified Category Insight" : "Pre-Analysis Dataset Insight"}
            </div>
            <p className="text-[#A7B1A7] leading-relaxed">
              {showReasonData && overallTopOneStar
                ? `${overallTopOneStar.reason} is the top 1-star driver overall (${overallTopOneStar.totalCount}/${stats.totalOneStar}). Fashion 1★ complaints peak on ${fashionTop?.reason || "sizing"} (${fashionTop?.fashionCount || 0}), while Footwear 1★ complaints peak on ${footwearTop?.reason || "comfort/fit"} (${footwearTop?.footwearCount || 0}).`
                : "Run Stage 2 in AI Analysis to classify reviews and unlock category-level complaint insights."}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:border-l border-[#273028] lg:pl-6 shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#F5F5F0] max-w-xs">
            <Target className="w-4 h-4 text-[#FF9B54] shrink-0" />
            <span>
              Which return reasons drive 1-star reviews, and how do they differ by category?
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("analysis")}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.45)]"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
