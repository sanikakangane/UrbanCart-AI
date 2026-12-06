import React, { useMemo, useState } from "react";
import { computeReviewTrends } from "../utils/csvAndCleaning.js";

const STAR_COLORS = {
  5: "#A3E635",
  4: "#65A30D",
  3: "#EAB308",
  2: "#D97706",
  1: "#FF9B54",
};

function EmptyChartNotice({ message, actionLabel, onAction }) {
  return (
    <div className="py-10 px-4 text-center space-y-2.5 my-auto">
      <p className="text-xs text-[#949E94] max-w-xs mx-auto leading-relaxed">
        {message}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-3.5 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/**
 * 1. Rating Distribution — Interactive Donut Chart (1–5 Star Reviews)
 */
export function RatingDonutChart({
  stats,
  avgRating,
  title = "Rating Distribution",
  subtitle,
}) {
  const [hoveredStar, setHoveredStar] = useState(null);
  const [pinnedStar, setPinnedStar] = useState(null);

  const activeStar = hoveredStar ?? pinnedStar;
  const total = stats?.total || 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let offset = 0;
    return [5, 4, 3, 2, 1].map((star) => {
      const count = stats?.byRating?.[star] || 0;
      const fashionCount = stats?.fashionByRating?.[star] || 0;
      const footwearCount = stats?.footwearByRating?.[star] || 0;
      const fraction = total > 0 ? count / total : 0;
      const rawLength = fraction * circumference;
      const dashLength = rawLength > 0 ? Math.max(2, rawLength - 2) : 0;
      const seg = {
        star,
        count,
        fashionCount,
        footwearCount,
        pct: total > 0 ? (count / total) * 100 : 0,
        color: STAR_COLORS[star],
        dashArray: `${dashLength} ${Math.max(0, circumference - dashLength)}`,
        dashOffset: -offset,
      };
      offset += rawLength;
      return seg;
    });
  }, [stats, total, circumference]);

  const activeSegment = activeStar
    ? segments.find((s) => s.star === activeStar)
    : null;

  return (
    <div className="uc-card p-5 lg:p-6 flex flex-col justify-between gap-4 h-full">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
            {title}
          </h2>
          <p className="text-xs text-[#A7B1A7] mt-0.5">
            {subtitle || "1–5 star distribution across active records"}
          </p>
        </div>
        <span className="text-xs font-mono text-[#A7B1A7] tabular-nums whitespace-nowrap shrink-0">
          {total} reviews
        </span>
      </div>

      {total === 0 ? (
        <EmptyChartNotice message="No valid 1–5 star reviews available in the active dataset." />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-5 my-auto">
            {/* Donut SVG */}
            <div className="relative w-36 h-36 shrink-0">
              <svg
                viewBox="0 0 120 120"
                className="w-full h-full -rotate-90 overflow-visible"
                role="img"
                aria-label="Donut chart showing 1 to 5 star review distribution"
              >
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#111511"
                  strokeWidth="15"
                />
                {segments.map((seg) => {
                  const isActive = activeStar === seg.star;
                  const isDimmed = activeStar !== null && !isActive;
                  return (
                    <circle
                      key={seg.star}
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? "18" : "15"}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.35 : 1}
                      tabIndex={0}
                      role="button"
                      aria-label={`${seg.star} star: ${seg.count} reviews (${seg.pct.toFixed(1)}%)`}
                      className="transition-all duration-200 cursor-pointer focus:outline-none"
                      onMouseEnter={() => setHoveredStar(seg.star)}
                      onMouseLeave={() => setHoveredStar(null)}
                      onFocus={() => setHoveredStar(seg.star)}
                      onBlur={() => setHoveredStar(null)}
                      onClick={() =>
                        setPinnedStar((prev) =>
                          prev === seg.star ? null : seg.star
                        )
                      }
                    />
                  );
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                {activeSegment ? (
                  <>
                    <span className="font-display text-2xl font-bold text-[#F5F5F0] tabular-nums leading-none">
                      {activeSegment.count}
                    </span>
                    <span
                      className="text-[11px] font-semibold mt-1 tabular-nums"
                      style={{ color: activeSegment.color }}
                    >
                      {activeSegment.star}★ · {activeSegment.pct.toFixed(1)}%
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-display text-2xl font-bold text-[#F5F5F0] tabular-nums leading-none">
                      {avgRating}★
                    </span>
                    <span className="text-[11px] text-[#949E94] mt-1 tabular-nums">
                      Avg · {total}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Interactive Legend Rows */}
            <div className="flex-1 w-full space-y-1.5 text-xs">
              {segments.map((seg) => {
                const isActive = activeStar === seg.star;
                return (
                  <button
                    key={seg.star}
                    type="button"
                    onMouseEnter={() => setHoveredStar(seg.star)}
                    onMouseLeave={() => setHoveredStar(null)}
                    onFocus={() => setHoveredStar(seg.star)}
                    onBlur={() => setHoveredStar(null)}
                    onClick={() =>
                      setPinnedStar((prev) =>
                        prev === seg.star ? null : seg.star
                      )
                    }
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#232B24] ring-1 ring-[#333E35]"
                        : "hover:bg-[#1A201B]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 shrink-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="font-medium text-[#F5F5F0] tabular-nums w-6">
                        {seg.star}★
                      </span>
                    </span>

                    <span className="flex-1 h-1.5 bg-[#111511] rounded-full overflow-hidden">
                      <span
                        className="block h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${seg.pct}%`,
                          backgroundColor: seg.color,
                        }}
                      />
                    </span>

                    <span className="font-mono text-[11px] text-[#A7B1A7] tabular-nums shrink-0 text-right min-w-[68px]">
                      <span className="text-[#F5F5F0] font-medium">
                        {seg.count}
                      </span>{" "}
                      ({seg.pct.toFixed(0)}%)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Detail Footer */}
          <div className="pt-3 border-t border-[#273028] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums min-h-[28px]">
            {activeSegment ? (
              <>
                <span className="text-[#F5F5F0]">
                  {activeSegment.star}★ Split ({activeSegment.count} reviews)
                </span>
                <span>
                  <span className="text-[#A3E635]">
                    Fashion ★ {activeSegment.fashionCount}
                  </span>
                  <span className="text-[#4F5B50] mx-1.5">·</span>
                  <span className="text-[#FF9B54]">
                    Footwear ★ {activeSegment.footwearCount}
                  </span>
                </span>
              </>
            ) : (
              <>
                <span className="text-[#949E94]">
                  Hover or click a slice to inspect split
                </span>
                <span className="text-[#A7B1A7]">
                  <span className="text-[#A3E635]">Fashion ★</span>
                  {" · "}
                  <span className="text-[#FF9B54]">Footwear ★</span>
                </span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * 2. Category Comparison — Grouped Vertical Bar Chart (Fashion vs Footwear)
 */
export function CategoryComparisonChart({
  stats,
  fashionAvg,
  footwearAvg,
  fashionRecords,
  footwearRecords,
}) {
  const [viewMode, setViewMode] = useState("ratings"); // 'ratings' | 'volumes'
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [focusSeries, setFocusSeries] = useState(null); // null | 'Fashion' | 'Footwear'

  const fashionTotal = stats?.byCategory?.Fashion || 0;
  const footwearTotal = stats?.byCategory?.Footwear || 0;

  const groups = useMemo(() => {
    if (viewMode === "ratings") {
      return [1, 2, 3, 4, 5].map((star) => {
        const fCount = stats?.fashionByRating?.[star] || 0;
        const fwCount = stats?.footwearByRating?.[star] || 0;
        return {
          key: `${star}★`,
          label: `${star}★`,
          fullLabel: `${star}-Star Reviews`,
          fashionVal: fCount,
          footwearVal: fwCount,
          fashionPct: fashionTotal > 0 ? (fCount / fashionTotal) * 100 : 0,
          footwearPct: footwearTotal > 0 ? (fwCount / footwearTotal) * 100 : 0,
        };
      });
    }

    const fPos = fashionRecords.filter((r) => Number(r.rating) >= 4).length;
    const fwPos = footwearRecords.filter((r) => Number(r.rating) >= 4).length;
    const fNeu = fashionRecords.filter((r) => Number(r.rating) === 3).length;
    const fwNeu = footwearRecords.filter((r) => Number(r.rating) === 3).length;
    const fNeg = stats?.fashionNegativeTotal || 0;
    const fwNeg = stats?.footwearNegativeTotal || 0;
    const fOne = stats?.fashionOneStarTotal || 0;
    const fwOne = stats?.footwearOneStarTotal || 0;

    return [
      {
        key: "Total",
        label: "Total",
        fullLabel: "Total Valid Reviews",
        fashionVal: fashionTotal,
        footwearVal: footwearTotal,
        fashionPct: 100,
        footwearPct: 100,
      },
      {
        key: "4-5★",
        label: "4–5★",
        fullLabel: "Positive (4–5★)",
        fashionVal: fPos,
        footwearVal: fwPos,
        fashionPct: fashionTotal > 0 ? (fPos / fashionTotal) * 100 : 0,
        footwearPct: footwearTotal > 0 ? (fwPos / footwearTotal) * 100 : 0,
      },
      {
        key: "3★",
        label: "3★",
        fullLabel: "Neutral (3★)",
        fashionVal: fNeu,
        footwearVal: fwNeu,
        fashionPct: fashionTotal > 0 ? (fNeu / fashionTotal) * 100 : 0,
        footwearPct: footwearTotal > 0 ? (fwNeu / footwearTotal) * 100 : 0,
      },
      {
        key: "1-2★",
        label: "1–2★",
        fullLabel: "Negative (1–2★)",
        fashionVal: fNeg,
        footwearVal: fwNeg,
        fashionPct: fashionTotal > 0 ? (fNeg / fashionTotal) * 100 : 0,
        footwearPct: footwearTotal > 0 ? (fwNeg / footwearTotal) * 100 : 0,
      },
      {
        key: "1★",
        label: "1★",
        fullLabel: "1-Star Complaints",
        fashionVal: fOne,
        footwearVal: fwOne,
        fashionPct: fashionTotal > 0 ? (fOne / fashionTotal) * 100 : 0,
        footwearPct: footwearTotal > 0 ? (fwOne / footwearTotal) * 100 : 0,
      },
    ];
  }, [
    viewMode,
    stats,
    fashionTotal,
    footwearTotal,
    fashionRecords,
    footwearRecords,
  ]);

  const maxVal = Math.max(
    4,
    ...groups.map((g) => Math.max(g.fashionVal, g.footwearVal))
  );
  const niceMax = Math.ceil(maxVal * 1.18);

  const chartW = 460;
  const chartH = 210;
  const padL = 34;
  const padR = 14;
  const padT = 20;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const groupW = plotW / groups.length;
  const barW = Math.min(24, Math.max(14, groupW * 0.28));
  const barGap = 5;

  const activeGroup = hoveredIdx !== null ? groups[hoveredIdx] : null;
  const tooltipLeftPct =
    hoveredIdx !== null
      ? Math.min(72, Math.max(10, ((hoveredIdx + 0.5) / groups.length) * 100 - 14))
      : 0;

  return (
    <div className="uc-card p-5 lg:p-6 flex flex-col justify-between gap-4 h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
            Category Comparison
          </h2>
          <p className="text-xs text-[#A7B1A7] mt-0.5 tabular-nums">
            <span className="text-[#A3E635] font-medium">Fashion {fashionAvg}★</span>
            <span className="text-[#4F5B50] mx-1.5">vs</span>
            <span className="text-[#FF9B54] font-medium">Footwear {footwearAvg}★</span>
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#111511] p-1 rounded-xl border border-[#2C352E]">
          {[
            { id: "ratings", label: "By Rating" },
            { id: "volumes", label: "Summary" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === tab.id
                  ? "bg-[#232B24] text-[#A3E635] font-semibold"
                  : "text-[#A7B1A7] hover:text-[#F5F5F0]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          {[
            { name: "Fashion", color: "#A3E635", count: fashionTotal },
            { name: "Footwear", color: "#FF9B54", count: footwearTotal },
          ].map((item) => {
            const isFocused = focusSeries === item.name;
            const isDim = focusSeries && !isFocused;
            return (
              <button
                key={item.name}
                type="button"
                onMouseEnter={() => setFocusSeries(item.name)}
                onMouseLeave={() => setFocusSeries(null)}
                onClick={() =>
                  setFocusSeries((prev) =>
                    prev === item.name ? null : item.name
                  )
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-opacity cursor-pointer ${
                  isFocused ? "bg-[#232B24]" : "hover:bg-[#1A201B]"
                } ${isDim ? "opacity-40" : "opacity-100"}`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-[#F5F5F0] font-medium">{item.name}</span>
                <span className="font-mono text-[11px] text-[#A7B1A7] tabular-nums">
                  ({item.count})
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-[#949E94]">
          Hover bars for counts & share
        </span>
      </div>

      {/* Grouped Bar Chart SVG */}
      <div className="relative w-full">
        {activeGroup && (
          <div
            className="pointer-events-none absolute top-1 z-20 bg-[#101410]/95 backdrop-blur-sm border border-[#333E35] rounded-xl px-3.5 py-2.5 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] text-xs min-w-[185px] uc-chart-fade"
            style={{ left: `${tooltipLeftPct}%` }}
          >
            <div className="font-semibold text-[#F5F5F0] pb-1.5 mb-1.5 border-b border-[#273028]">
              {activeGroup.fullLabel}
            </div>
            <div className="space-y-1 font-mono text-[11px] tabular-nums">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#A3E635]">Fashion</span>
                <span className="text-[#F5F5F0]">
                  {activeGroup.fashionVal}{" "}
                  <span className="text-[#949E94]">
                    ({activeGroup.fashionPct.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#FF9B54]">Footwear</span>
                <span className="text-[#F5F5F0]">
                  {activeGroup.footwearVal}{" "}
                  <span className="text-[#949E94]">
                    ({activeGroup.footwearPct.toFixed(1)}%)
                  </span>
                </span>
              </div>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="w-full h-52 overflow-visible"
          role="img"
          aria-label="Grouped bar chart comparing Fashion and Footwear reviews"
        >
          {/* Y-axis Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
            const y = padT + plotH * (1 - frac);
            const val = Math.round(niceMax * frac);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke={frac === 0 ? "#333E35" : "#232B24"}
                  strokeDasharray={frac === 0 ? undefined : "3 3"}
                />
                <text
                  x={padL - 7}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#949E94] text-[10px] font-mono tabular-nums"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Bar Groups */}
          {groups.map((g, idx) => {
            const cx = padL + idx * groupW + groupW / 2;
            const hFashion = (g.fashionVal / niceMax) * plotH;
            const hFootwear = (g.footwearVal / niceMax) * plotH;
            const xFashion = cx - barGap / 2 - barW;
            const xFootwear = cx + barGap / 2;
            const yFashion = padT + plotH - hFashion;
            const yFootwear = padT + plotH - hFootwear;
            const isActive = hoveredIdx === idx;

            return (
              <g
                key={`${viewMode}-${g.key}`}
                tabIndex={0}
                className="cursor-pointer focus:outline-none"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
              >
                {/* Hover column backdrop */}
                <rect
                  x={padL + idx * groupW + 3}
                  y={padT - 4}
                  width={Math.max(10, groupW - 6)}
                  height={plotH + 8}
                  rx="6"
                  fill={isActive ? "rgba(255,255,255,0.035)" : "transparent"}
                />

                {/* Fashion Bar */}
                <rect
                  x={xFashion}
                  y={yFashion}
                  width={barW}
                  height={Math.max(2, hFashion)}
                  rx="4"
                  fill="#A3E635"
                  opacity={focusSeries === "Footwear" ? 0.25 : isActive ? 1 : 0.9}
                  className="uc-bar-y transition-opacity duration-150"
                />
                <text
                  x={xFashion + barW / 2}
                  y={yFashion - 5}
                  textAnchor="middle"
                  opacity={focusSeries === "Footwear" ? 0.35 : 1}
                  className="fill-[#A3E635] text-[10px] font-mono font-medium tabular-nums"
                >
                  {g.fashionVal}
                </text>

                {/* Footwear Bar */}
                <rect
                  x={xFootwear}
                  y={yFootwear}
                  width={barW}
                  height={Math.max(2, hFootwear)}
                  rx="4"
                  fill="#FF9B54"
                  opacity={focusSeries === "Fashion" ? 0.25 : isActive ? 1 : 0.9}
                  className="uc-bar-y transition-opacity duration-150"
                />
                <text
                  x={xFootwear + barW / 2}
                  y={yFootwear - 5}
                  textAnchor="middle"
                  opacity={focusSeries === "Fashion" ? 0.35 : 1}
                  className="fill-[#FF9B54] text-[10px] font-mono font-medium tabular-nums"
                >
                  {g.footwearVal}
                </text>

                {/* X-axis Group Label */}
                <text
                  x={cx}
                  y={chartH - 10}
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    isActive ? "fill-[#F5F5F0]" : "fill-[#A7B1A7]"
                  }`}
                >
                  {g.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * 3. Top Return Reasons — Ranked Horizontal Bar Chart (1-Star Complaints)
 */
export function TopReasonsBarChart({
  reasons = [],
  totalOneStar = 0,
  showReasonData = true,
  subtitle,
  onAction,
  actionLabel = "View Analysis",
  maxInitial = 6,
}) {
  const [showAll, setShowAll] = useState(false);
  const [hoveredReason, setHoveredReason] = useState(null);

  const visibleReasons = showAll ? reasons : reasons.slice(0, maxInitial);
  const maxPct = Math.max(10, ...reasons.map((r) => r.totalPct || 0));

  return (
    <div className="uc-card p-5 lg:p-6 flex flex-col justify-between gap-4 h-full">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
            Top Return Reasons (1-Star)
          </h2>
          <p className="text-xs text-[#A7B1A7] mt-0.5">
            {subtitle ||
              `Ranked drivers across ${totalOneStar} one-star complaints`}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {reasons.length > maxInitial && showReasonData && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-medium text-[#A7B1A7] hover:text-[#F5F5F0] cursor-pointer whitespace-nowrap"
            >
              {showAll ? `Top ${maxInitial}` : `All (${reasons.length})`}
            </button>
          )}
          {onAction && (
            <button
              type="button"
              onClick={onAction}
              className="text-xs font-medium text-[#A3E635] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {actionLabel} →
            </button>
          )}
        </div>
      </div>

      {!showReasonData || reasons.length === 0 ? (
        <EmptyChartNotice
          message="Run Stage 2 AI Analysis to extract and rank 1-star return reasons."
          actionLabel={onAction ? "Run AI Analysis" : undefined}
          onAction={onAction}
        />
      ) : (
        <div className="space-y-2.5 my-auto relative">
          {visibleReasons.map((item, idx) => {
            const isHovered = hoveredReason?.reason === item.reason;
            const barWidthPct = maxPct > 0 ? (item.totalPct / maxPct) * 100 : 0;
            const barColor = idx < 2 ? "#FF9B54" : "#A3E635";

            return (
              <div
                key={item.reason}
                tabIndex={0}
                onMouseEnter={() => setHoveredReason({ ...item, rank: idx + 1 })}
                onMouseLeave={() => setHoveredReason(null)}
                onFocus={() => setHoveredReason({ ...item, rank: idx + 1 })}
                onBlur={() => setHoveredReason(null)}
                className={`relative rounded-xl px-2.5 py-2 transition-colors cursor-pointer focus:outline-none ${
                  isHovered ? "bg-[#232B24]" : "hover:bg-[#1A201B]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-mono text-[11px] tabular-nums w-5 shrink-0 ${
                        idx < 2 ? "text-[#FF9B54] font-semibold" : "text-[#727C72]"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="text-[#F5F5F0] font-medium truncate">
                      {item.reason}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0">
                    <span className="text-[#F5F5F0] font-semibold">
                      {item.totalCount}
                    </span>
                    <span className="text-[#949E94] w-12 text-right">
                      {item.totalPct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="h-2.5 w-full bg-[#111511] rounded-full overflow-hidden border border-[#232B24]">
                  <div
                    className="h-full rounded-full uc-bar-x transition-all duration-300"
                    style={{
                      width: `${Math.max(4, barWidthPct)}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Inspection Footer */}
      {showReasonData && reasons.length > 0 && (
        <div className="pt-3 border-t border-[#273028] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums min-h-[28px]">
          {hoveredReason ? (
            <>
              <span className="text-[#F5F5F0] truncate">
                #{hoveredReason.rank} {hoveredReason.reason} ({hoveredReason.totalCount}/{totalOneStar})
              </span>
              <span>
                <span className="text-[#A3E635]">
                  Fashion {hoveredReason.fashionCount}
                </span>
                <span className="text-[#4F5B50] mx-1.5">·</span>
                <span className="text-[#FF9B54]">
                  Footwear {hoveredReason.footwearCount}
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="text-[#949E94]">
                Hover a bar for Fashion vs Footwear counts
              </span>
              <span className="text-[#A7B1A7]">
                Top 2 drivers highlighted
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 4. Complaint Analysis — Category-Wise Grouped Horizontal Bar Comparison
 */
export function ComplaintAnalysisChart({
  oneStarReasons = [],
  negativeReasons = [],
  fashionOneStarTotal = 0,
  footwearOneStarTotal = 0,
  fashionNegativeTotal = 0,
  footwearNegativeTotal = 0,
  showReasonData = true,
  dataSourceLabel,
  onRunAnalysis,
}) {
  const [scope, setScope] = useState("onestar"); // 'onestar' | 'negative'
  const [unit, setUnit] = useState("pct"); // 'pct' | 'count'
  const [hoveredRow, setHoveredRow] = useState(null);
  const [focusCategory, setFocusCategory] = useState(null);

  const activeRows = useMemo(() => {
    const src = scope === "onestar" ? oneStarReasons : negativeReasons;
    return src.slice(0, 8);
  }, [scope, oneStarReasons, negativeReasons]);

  const maxMetric = useMemo(() => {
    if (activeRows.length === 0) return 10;
    if (unit === "pct") {
      const rawMax = Math.max(
        10,
        ...activeRows.map((r) => Math.max(r.fashionPct, r.footwearPct))
      );
      return Math.min(100, Math.ceil(rawMax / 10) * 10);
    }
    const rawMax = Math.max(
      4,
      ...activeRows.map((r) => Math.max(r.fashionCount, r.footwearCount))
    );
    return Math.ceil(rawMax * 1.15);
  }, [activeRows, unit]);

  const fDenom =
    scope === "onestar" ? fashionOneStarTotal : fashionNegativeTotal;
  const fwDenom =
    scope === "onestar" ? footwearOneStarTotal : footwearNegativeTotal;

  const axisTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) =>
    unit === "pct"
      ? `${Math.round(maxMetric * frac)}%`
      : `${Math.round(maxMetric * frac)}`
  );

  return (
    <div className="uc-card p-5 lg:p-6 space-y-5">
      {/* Header & Interactive Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
            Complaint Analysis · Category-Wise Return Reasons
          </h2>
          <p className="text-xs text-[#A7B1A7] mt-0.5 tabular-nums">
            Comparing{" "}
            <span className="text-[#A3E635]">Fashion ({fDenom})</span> vs{" "}
            <span className="text-[#FF9B54]">Footwear ({fwDenom})</span>{" "}
            {scope === "onestar" ? "1-star complaints" : "negative (1–2★) reviews"}
            {dataSourceLabel ? ` · ${dataSourceLabel}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 bg-[#111511] p-1 rounded-xl border border-[#2C352E]">
            {[
              { id: "onestar", label: "1-Star Only" },
              { id: "negative", label: "All Negative (1–2★)" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === tab.id
                    ? "bg-[#232B24] text-[#A3E635] font-semibold"
                    : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#111511] p-1 rounded-xl border border-[#2C352E]">
            {[
              { id: "pct", label: "Share %" },
              { id: "count", label: "Count" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setUnit(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  unit === tab.id
                    ? "bg-[#232B24] text-[#F5F5F0] font-semibold"
                    : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend & Live Tooltip Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          {[
            { name: "Fashion", color: "#A3E635", denom: fDenom },
            { name: "Footwear", color: "#FF9B54", denom: fwDenom },
          ].map((cat) => {
            const isFocused = focusCategory === cat.name;
            const isDim = focusCategory && !isFocused;
            return (
              <button
                key={cat.name}
                type="button"
                onMouseEnter={() => setFocusCategory(cat.name)}
                onMouseLeave={() => setFocusCategory(null)}
                onClick={() =>
                  setFocusCategory((prev) =>
                    prev === cat.name ? null : cat.name
                  )
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-opacity cursor-pointer ${
                  isFocused ? "bg-[#232B24]" : "hover:bg-[#1A201B]"
                } ${isDim ? "opacity-40" : "opacity-100"}`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-[#F5F5F0] font-medium">{cat.name}</span>
                <span className="font-mono text-[11px] text-[#A7B1A7] tabular-nums">
                  (n={cat.denom})
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-[11px] font-mono tabular-nums text-[#949E94]">
          {hoveredRow ? (
            <span>
              <span className="text-[#F5F5F0] font-semibold">
                {hoveredRow.reason}
              </span>
              {" · "}
              <span className="text-[#A3E635]">
                Fashion {hoveredRow.fashionCount} ({hoveredRow.fashionPct.toFixed(1)}%)
              </span>
              {" · "}
              <span className="text-[#FF9B54]">
                Footwear {hoveredRow.footwearCount} ({hoveredRow.footwearPct.toFixed(1)}%)
              </span>
            </span>
          ) : (
            <span>Click a legend item to isolate a category</span>
          )}
        </div>
      </div>

      {!showReasonData || activeRows.length === 0 ? (
        <EmptyChartNotice
          message="Run Stage 2 AI Analysis to compare Fashion vs Footwear return reasons."
          actionLabel={onRunAnalysis ? "Run AI Analysis" : undefined}
          onAction={onRunAnalysis}
        />
      ) : (
        <div className="space-y-3">
          {/* Chart Rows */}
          <div className="space-y-2.5">
            {activeRows.map((row) => {
              const fVal = unit === "pct" ? row.fashionPct : row.fashionCount;
              const fwVal = unit === "pct" ? row.footwearPct : row.footwearCount;
              const fWidth = maxMetric > 0 ? (fVal / maxMetric) * 100 : 0;
              const fwWidth = maxMetric > 0 ? (fwVal / maxMetric) * 100 : 0;
              const isHovered = hoveredRow?.reason === row.reason;
              const gapPts = row.fashionPct - row.footwearPct;
              const gapText =
                Math.abs(gapPts) < 1
                  ? "Balanced"
                  : gapPts > 0
                  ? `Fashion +${gapPts.toFixed(1)} pts`
                  : `Footwear +${Math.abs(gapPts).toFixed(1)} pts`;

              return (
                <div
                  key={row.reason}
                  tabIndex={0}
                  onMouseEnter={() => setHoveredRow(row)}
                  onMouseLeave={() => setHoveredRow(null)}
                  onFocus={() => setHoveredRow(row)}
                  onBlur={() => setHoveredRow(null)}
                  className={`grid grid-cols-1 md:grid-cols-12 items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors cursor-pointer focus:outline-none ${
                    isHovered
                      ? "bg-[#1E251F] border-[#333E35]"
                      : "bg-[#141915]/60 border-[#232B24] hover:border-[#2C352E]"
                  }`}
                >
                  {/* Reason Name + Skew Note */}
                  <div className="md:col-span-4 flex items-center justify-between md:block gap-2 min-w-0">
                    <div className="text-xs font-medium text-[#F5F5F0] truncate">
                      {row.reason}
                    </div>
                    <div className="text-[11px] font-mono text-[#949E94] tabular-nums mt-0.5">
                      {row.totalCount} total ·{" "}
                      <span
                        className={
                          Math.abs(gapPts) < 1
                            ? "text-[#949E94]"
                            : gapPts > 0
                            ? "text-[#A3E635]"
                            : "text-[#FF9B54]"
                        }
                      >
                        {gapText}
                      </span>
                    </div>
                  </div>

                  {/* Paired Horizontal Bars */}
                  <div className="md:col-span-8 space-y-1.5">
                    {/* Fashion Bar */}
                    <div
                      className={`flex items-center gap-2.5 transition-opacity ${
                        focusCategory === "Footwear" ? "opacity-25" : "opacity-100"
                      }`}
                    >
                      <div className="flex-1 h-2.5 bg-[#111511] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#A3E635] uc-bar-x transition-all duration-300"
                          style={{
                            width: `${fVal > 0 ? Math.max(3, fWidth) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="w-20 text-right font-mono text-[11px] text-[#A3E635] tabular-nums shrink-0">
                        {unit === "pct"
                          ? `${row.fashionPct.toFixed(1)}%`
                          : `${row.fashionCount} rev`}
                      </span>
                    </div>

                    {/* Footwear Bar */}
                    <div
                      className={`flex items-center gap-2.5 transition-opacity ${
                        focusCategory === "Fashion" ? "opacity-25" : "opacity-100"
                      }`}
                    >
                      <div className="flex-1 h-2.5 bg-[#111511] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#FF9B54] uc-bar-x transition-all duration-300"
                          style={{
                            width: `${fwVal > 0 ? Math.max(3, fwWidth) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="w-20 text-right font-mono text-[11px] text-[#FF9B54] tabular-nums shrink-0">
                        {unit === "pct"
                          ? `${row.footwearPct.toFixed(1)}%`
                          : `${row.footwearCount} rev`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* X-axis Reference Scale */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 px-3 pt-1">
            <div className="hidden md:block md:col-span-4" />
            <div className="md:col-span-8 flex items-center justify-between pr-20 text-[10px] font-mono text-[#949E94] tabular-nums">
              {axisTicks.map((t, i) => (
                <span key={i}>{t}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 5. Review Trends — Time-Series Line Chart (rendered ONLY when real date data exists)
 */
export function ReviewTrendsChart({ records = [] }) {
  const [granularity, setGranularity] = useState("auto");
  const [seriesMode, setSeriesMode] = useState("volume"); // 'volume' | 'category'
  const [hoveredPointIdx, setHoveredPointIdx] = useState(null);

  const trend = useMemo(
    () => computeReviewTrends(records, granularity),
    [records, granularity]
  );

  // Strict real-data rule: only render when dataset has >= 2 valid dated time buckets
  if (!trend.hasDates) {
    return null;
  }

  const pts = trend.points;
  const seriesA =
    seriesMode === "volume"
      ? { label: "Total Reviews", color: "#A3E635", key: "total" }
      : { label: "Fashion", color: "#A3E635", key: "fashion" };
  const seriesB =
    seriesMode === "volume"
      ? { label: "Negative (1–2★)", color: "#FF9B54", key: "negative" }
      : { label: "Footwear", color: "#FF9B54", key: "footwear" };

  const maxVal = Math.max(
    4,
    ...pts.map((p) => Math.max(p[seriesA.key], p[seriesB.key]))
  );
  const niceMax = Math.ceil(maxVal * 1.15);

  const chartW = 760;
  const chartH = 225;
  const padL = 38;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const getCoords = (key) =>
    pts.map((p, idx) => {
      const x =
        pts.length === 1
          ? padL + plotW / 2
          : padL + (idx / (pts.length - 1)) * plotW;
      const y = padT + plotH - (p[key] / niceMax) * plotH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), point: p };
    });

  const coordsA = getCoords(seriesA.key);
  const coordsB = getCoords(seriesB.key);

  const polylineA = coordsA.map((c) => `${c.x},${c.y}`).join(" ");
  const polylineB = coordsB.map((c) => `${c.x},${c.y}`).join(" ");
  const areaA = `${coordsA[0].x},${padT + plotH} ${polylineA} ${coordsA[coordsA.length - 1].x},${padT + plotH}`;
  const areaB = `${coordsB[0].x},${padT + plotH} ${polylineB} ${coordsB[coordsB.length - 1].x},${padT + plotH}`;

  // Show up to ~8 clean X-axis tick labels so labels never overlap
  const tickStep = Math.max(1, Math.ceil(pts.length / 8));
  const activePt = hoveredPointIdx !== null ? pts[hoveredPointIdx] : null;
  const tooltipLeftPct =
    hoveredPointIdx !== null
      ? Math.min(
          74,
          Math.max(6, (hoveredPointIdx / Math.max(1, pts.length - 1)) * 100 - 10)
        )
      : 0;

  return (
    <div className="uc-card p-5 lg:p-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F5F5F0]">
            Review Trends Over Time
          </h2>
          <p className="text-xs text-[#A7B1A7] mt-0.5 tabular-nums">
            Aggregated across {trend.validDatedCount} dated records ({pts.length}{" "}
            {trend.activeGranularity} buckets)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 bg-[#111511] p-1 rounded-xl border border-[#2C352E]">
            {[
              { id: "volume", label: "Total vs Negative" },
              { id: "category", label: "Fashion vs Footwear" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSeriesMode(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  seriesMode === tab.id
                    ? "bg-[#232B24] text-[#A3E635] font-semibold"
                    : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#111511] p-1 rounded-xl border border-[#2C352E]">
            {[
              { id: "auto", label: "Auto" },
              { id: "day", label: "Day" },
              { id: "week", label: "Week" },
              { id: "month", label: "Month" },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  granularity === g.id
                    ? "bg-[#232B24] text-[#F5F5F0] font-semibold"
                    : "text-[#A7B1A7] hover:text-[#F5F5F0]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#F5F5F0] font-medium">
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: seriesA.color }}
            />
            {seriesA.label}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#F5F5F0] font-medium">
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: seriesB.color }}
            />
            {seriesB.label}
          </span>
        </div>
        <span className="text-[11px] text-[#949E94]">
          Hover any point for period details
        </span>
      </div>

      {/* Line Chart SVG */}
      <div className="relative w-full">
        {activePt && (
          <div
            className="pointer-events-none absolute top-1 z-20 bg-[#101410]/95 backdrop-blur-sm border border-[#333E35] rounded-xl px-3.5 py-2.5 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] text-xs min-w-[195px] uc-chart-fade"
            style={{ left: `${tooltipLeftPct}%` }}
          >
            <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-[#273028]">
              <span className="font-semibold text-[#F5F5F0]">
                {activePt.label}
              </span>
              <span className="font-mono text-[11px] text-[#A7B1A7] tabular-nums">
                {activePt.avgRating}★ avg
              </span>
            </div>
            <div className="space-y-1 font-mono text-[11px] tabular-nums">
              <div className="flex justify-between gap-4">
                <span className="text-[#A3E635]">{seriesA.label}</span>
                <span className="text-[#F5F5F0]">{activePt[seriesA.key]}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#FF9B54]">{seriesB.label}</span>
                <span className="text-[#F5F5F0]">{activePt[seriesB.key]}</span>
              </div>
              <div className="flex justify-between gap-4 pt-1 border-t border-[#232B24] text-[#949E94]">
                <span>1-Star Count</span>
                <span className="text-[#F5F5F0]">{activePt.oneStar}</span>
              </div>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="w-full h-56 overflow-visible"
          role="img"
          aria-label="Line chart showing review trends over time"
        >
          <defs>
            <linearGradient id="trendGradA" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seriesA.color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={seriesA.color} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="trendGradB" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seriesB.color} stopOpacity="0.18" />
              <stop offset="100%" stopColor={seriesB.color} stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
            const y = padT + plotH * (1 - frac);
            const label = Math.round(niceMax * frac);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke={frac === 0 ? "#333E35" : "#232B24"}
                  strokeDasharray={frac === 0 ? undefined : "3 3"}
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#949E94] text-[10px] font-mono tabular-nums"
                >
                  {label}
                </text>
              </g>
            );
          })}

          <polygon points={areaA} fill="url(#trendGradA)" />
          <polygon points={areaB} fill="url(#trendGradB)" />

          <polyline
            fill="none"
            stroke={seriesA.color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylineA}
          />
          <polyline
            fill="none"
            stroke={seriesB.color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylineB}
          />

          {pts.map((p, idx) => {
            const cA = coordsA[idx];
            const cB = coordsB[idx];
            const isActive = hoveredPointIdx === idx;
            const showXLabel =
              idx === 0 || idx === pts.length - 1 || idx % tickStep === 0;
            const hitW = Math.max(16, plotW / Math.max(1, pts.length));

            return (
              <g
                key={p.key}
                tabIndex={0}
                className="cursor-pointer focus:outline-none"
                onMouseEnter={() => setHoveredPointIdx(idx)}
                onMouseLeave={() => setHoveredPointIdx(null)}
                onFocus={() => setHoveredPointIdx(idx)}
                onBlur={() => setHoveredPointIdx(null)}
              >
                {isActive && (
                  <line
                    x1={cA.x}
                    y1={padT}
                    x2={cA.x}
                    y2={padT + plotH}
                    stroke="#4F5B50"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}

                <circle
                  cx={cA.x}
                  cy={cA.y}
                  r={isActive ? "5" : "3.5"}
                  fill={seriesA.color}
                  stroke="#111511"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cB.x}
                  cy={cB.y}
                  r={isActive ? "5" : "3.5"}
                  fill={seriesB.color}
                  stroke="#111511"
                  strokeWidth="1.5"
                />

                <rect
                  x={cA.x - hitW / 2}
                  y={padT}
                  width={hitW}
                  height={plotH + 20}
                  fill="transparent"
                />

                {showXLabel && (
                  <text
                    x={cA.x}
                    y={chartH - 10}
                    textAnchor="middle"
                    className={`text-[10px] font-mono ${
                      isActive ? "fill-[#F5F5F0] font-semibold" : "fill-[#949E94]"
                    }`}
                  >
                    {p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
