import { CATEGORIES, RETURN_REASONS } from "./taxonomy.js";

// Clean RFC-4180 CSV parser
export function parseCsvText(csvText) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function toCsvString(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(row[h])).join(",")
  );
  return [headerLine, ...dataLines].join("\n");
}

export function downloadTextFile(filename, content, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Format raw review text for clean UI display (strips <br> and HTML tags into readable spacing/breaks)
export function formatReadableReviewText(rawText, { preserveNewlines = false } = {}) {
  if (typeof rawText !== "string") return "";
  let text = rawText
    .replace(/<br\s*\/?>/gi, preserveNewlines ? "\n" : " ")
    .replace(/<\/(?:p|div|li)>/gi, preserveNewlines ? "\n" : " ")
    .replace(/<\/?[^>]+(>|$)/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"');

  if (preserveNewlines) {
    return text
      .split("\n")
      .map((line) => line.replace(/\s{2,}/g, " ").trim())
      .filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""))
      .join("\n")
      .trim();
  }

  return text.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

// Parse flexible date formats (YYYY-MM-DD, DD/MM/YYYY, ISO, etc.) safely without timezone drift
export function parseReviewDate(rawValue) {
  if (!rawValue) return null;
  const str = String(rawValue).trim();
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(str);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const dt = new Date(year, month, day);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month &&
      dt.getDate() === day
    ) {
      return dt;
    }
    return null;
  }

  // DD/MM/YYYY or DD-MM-YYYY (common in India)
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(str);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    // If first > 12 it is definitely DD/MM/YYYY; default to DD/MM/YYYY for UrbanCart Mumbai
    const day = first <= 12 && second > 12 ? second : first;
    const month = (first <= 12 && second > 12 ? first : second) - 1;
    const dt = new Date(year, month, day);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month &&
      dt.getDate() === day
    ) {
      return dt;
    }
    return null;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

// Parse & validate uploaded CSV into UrbanCart review records
export function parseUploadedCsv(csvText) {
  const rows = parseCsvText(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      error: "CSV must include a header row and at least one review row.",
      records: [],
      warnings: [],
    };
  }

  const rawHeaders = rows[0].map((h) => h.trim().toLowerCase());
  const findCol = (candidates) =>
    rawHeaders.findIndex((h) => candidates.includes(h));

  const idxId = findCol(["review_id", "id", "reviewid"]);
  const idxText = findCol(["review_text", "review", "text", "comment", "feedback"]);
  const idxCategory = findCol(["category", "product_category", "dept"]);
  const idxRating = findCol(["rating", "star_rating", "stars", "score"]);
  const idxReason = findCol([
    "expected_return_reason",
    "return_reason",
    "reason",
    "label",
  ]);
  const idxProduct = findCol(["product_name", "product", "item"]);
  const idxDate = findCol([
    "review_date",
    "date",
    "created_at",
    "order_date",
    "timestamp",
    "submitted_at",
  ]);

  if (idxText === -1 || idxCategory === -1 || idxRating === -1) {
    return {
      ok: false,
      error:
        "Missing required columns. CSV must include headers for: review_text (or review/text), category (Fashion/Footwear), and rating (1-5).",
      records: [],
      warnings: [],
    };
  }

  const records = [];
  const warnings = [];

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const rowNum = i + 1;
    const review_id =
      idxId !== -1 && cols[idxId]?.trim()
        ? cols[idxId].trim()
        : `CSV${String(i).padStart(3, "0")}`;
    const review_text = (cols[idxText] || "").trim();
    const rawCat = (cols[idxCategory] || "").trim();
    const matchedCat =
      CATEGORIES.find((c) => c.toLowerCase() === rawCat.toLowerCase()) || rawCat;
    const ratingNum = Number((cols[idxRating] || "").trim());
    const expectedReasonRaw = idxReason !== -1 ? (cols[idxReason] || "").trim() : "";
    const matchedReason =
      RETURN_REASONS.find(
        (r) => r.toLowerCase() === expectedReasonRaw.toLowerCase()
      ) || expectedReasonRaw;
    const rawDate = idxDate !== -1 ? (cols[idxDate] || "").trim() : "";

    if (!review_text && !rawCat) {
      warnings.push(`Row ${rowNum}: Empty row skipped.`);
      continue;
    }

    records.push({
      review_id,
      product_name: idxProduct !== -1 ? (cols[idxProduct] || "").trim() : "Uploaded Item",
      category: matchedCat,
      rating: Number.isFinite(ratingNum) ? ratingNum : cols[idxRating],
      review_text,
      expected_return_reason: matchedReason || "",
      review_date: rawDate,
      is_synthetic: false,
      source: "Uploaded CSV",
    });
  }

  if (records.length === 0) {
    return {
      ok: false,
      error: "No review rows could be read from the CSV file.",
      records: [],
      warnings,
    };
  }

  return { ok: true, error: null, records, warnings };
}

// Stage 1: Deterministic Clean and Anonymise pipeline
export function cleanAndAnonymiseReviews(rawReviews) {
  const seenIds = new Set();
  const seenTexts = new Set();

  const cleanedReviews = [];
  const auditLog = [];

  let validCount = 0;
  let cleanedModifiedCount = 0;
  let duplicateCount = 0;
  let rejectedCount = 0;

  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  const phoneRegex = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{5}[\s.-]?\d{5}\b|\b[6-9]\d{9}\b/g;
  const htmlTagRegex = /<\/?[^>]+(>|$)/g;

  for (const item of rawReviews) {
    const id = String(item.review_id || "").trim();
    const cat = String(item.category || "").trim();
    const rating = Number(item.rating);
    const rawText = typeof item.review_text === "string" ? item.review_text : "";

    // 1. Validate required fields
    if (!id) {
      rejectedCount++;
      auditLog.push({
        review_id: "(missing)",
        status: "Rejected",
        reason: "Missing Review ID.",
        before: rawText,
        after: "",
      });
      continue;
    }

    if (!CATEGORIES.includes(cat)) {
      rejectedCount++;
      auditLog.push({
        review_id: id,
        status: "Rejected",
        reason: `Invalid category "${cat}". Expected Fashion or Footwear.`,
        before: rawText,
        after: "",
      });
      continue;
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      rejectedCount++;
      auditLog.push({
        review_id: id,
        status: "Rejected",
        reason: `Invalid star rating "${item.rating}". Must be integer 1–5.`,
        before: rawText,
        after: "",
      });
      continue;
    }

    if (rawText.trim().length < 5) {
      rejectedCount++;
      auditLog.push({
        review_id: id,
        status: "Rejected",
        reason: "Review text empty or too short (< 5 characters).",
        before: rawText,
        after: "",
      });
      continue;
    }

    // 2. Clean formatting & redact PII
    let cleanedText = rawText
      .replace(htmlTagRegex, " ")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();

    let piiRedacted = false;
    if (emailRegex.test(cleanedText)) {
      piiRedacted = true;
      cleanedText = cleanedText.replace(emailRegex, "[REDACTED_EMAIL]");
    }
    if (phoneRegex.test(cleanedText)) {
      piiRedacted = true;
      cleanedText = cleanedText.replace(phoneRegex, "[REDACTED_PHONE]");
    }

    const formattingCleaned = cleanedText !== rawText.trim();

    // 3. Deduplicate on Review ID or exact normalized text
    const normalizedKey = cleanedText.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    if (seenIds.has(id) || seenTexts.has(normalizedKey)) {
      duplicateCount++;
      auditLog.push({
        review_id: id,
        status: "Duplicate Removed",
        reason: seenIds.has(id)
          ? `Duplicate Review ID (${id}).`
          : "Duplicate review text detected.",
        before: rawText,
        after: "",
      });
      continue;
    }

    seenIds.add(id);
    seenTexts.add(normalizedKey);
    validCount++;

    if (piiRedacted || formattingCleaned) {
      cleanedModifiedCount++;
      auditLog.push({
        review_id: id,
        status: piiRedacted ? "PII Redacted" : "Formatting Cleaned",
        reason: piiRedacted
          ? "Redacted email/phone PII while preserving complaint meaning."
          : "Removed HTML tags and normalized whitespace.",
        before: rawText,
        after: cleanedText,
      });
    }

    cleanedReviews.push({
      ...item,
      review_id: id,
      category: cat,
      rating,
      cleaned_text: cleanedText,
      pii_redacted: piiRedacted,
      formatting_cleaned: formattingCleaned,
    });
  }

  return {
    processedCount: rawReviews.length,
    validCount,
    cleanedModifiedCount,
    duplicateCount,
    rejectedCount,
    cleanedReviews,
    auditLog,
  };
}

// Stage 3 & Stage 4: Independent deterministic count calculation & category intelligence
export function computeVerifiedCounts(analyzedReviews) {
  const total = analyzedReviews.length;
  const byCategory = { Fashion: 0, Footwear: 0 };
  const byRating = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const fashionByRating = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const footwearByRating = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const byReason = {};
  const oneStarByReason = {};
  const fashionOneStarByReason = {};
  const footwearOneStarByReason = {};
  const fashionNegativeByReason = {};
  const footwearNegativeByReason = {};

  for (const r of RETURN_REASONS) {
    byReason[r] = 0;
    oneStarByReason[r] = 0;
    fashionOneStarByReason[r] = 0;
    footwearOneStarByReason[r] = 0;
    fashionNegativeByReason[r] = 0;
    footwearNegativeByReason[r] = 0;
  }

  let totalOneStar = 0;
  let fashionOneStarTotal = 0;
  let footwearOneStarTotal = 0;
  let totalNegative = 0;
  let fashionNegativeTotal = 0;
  let footwearNegativeTotal = 0;

  for (const item of analyzedReviews) {
    const cat = item.category;
    const rating = Number(item.rating);
    const reason = RETURN_REASONS.includes(item.return_reason)
      ? item.return_reason
      : "Other / Unclear";

    if (cat === "Fashion") byCategory.Fashion++;
    if (cat === "Footwear") byCategory.Footwear++;

    if (rating >= 1 && rating <= 5) {
      byRating[rating]++;
      if (cat === "Fashion") fashionByRating[rating]++;
      if (cat === "Footwear") footwearByRating[rating]++;
    }

    byReason[reason] = (byReason[reason] || 0) + 1;

    if (rating === 1) {
      totalOneStar++;
      oneStarByReason[reason] = (oneStarByReason[reason] || 0) + 1;
      if (cat === "Fashion") {
        fashionOneStarTotal++;
        fashionOneStarByReason[reason] = (fashionOneStarByReason[reason] || 0) + 1;
      } else if (cat === "Footwear") {
        footwearOneStarTotal++;
        footwearOneStarByReason[reason] = (footwearOneStarByReason[reason] || 0) + 1;
      }
    }

    if (rating <= 2) {
      totalNegative++;
      if (cat === "Fashion") {
        fashionNegativeTotal++;
        fashionNegativeByReason[reason] = (fashionNegativeByReason[reason] || 0) + 1;
      } else if (cat === "Footwear") {
        footwearNegativeTotal++;
        footwearNegativeByReason[reason] = (footwearNegativeByReason[reason] || 0) + 1;
      }
    }
  }

  const rankedAllReasons = RETURN_REASONS.map((reason) => ({
    reason,
    count: byReason[reason] || 0,
    sharePct: total > 0 ? ((byReason[reason] || 0) / total) * 100 : 0,
  }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  const rankedOneStarReasons = RETURN_REASONS.map((reason) => {
    const fashionCount = fashionOneStarByReason[reason] || 0;
    const footwearCount = footwearOneStarByReason[reason] || 0;
    const totalCount = fashionCount + footwearCount;
    return {
      reason,
      fashionCount,
      fashionPct:
        fashionOneStarTotal > 0 ? (fashionCount / fashionOneStarTotal) * 100 : 0,
      footwearCount,
      footwearPct:
        footwearOneStarTotal > 0 ? (footwearCount / footwearOneStarTotal) * 100 : 0,
      totalCount,
      totalPct: totalOneStar > 0 ? (totalCount / totalOneStar) * 100 : 0,
      dominantCategory:
        fashionCount === footwearCount
          ? "Balanced"
          : fashionCount > footwearCount
          ? "Fashion"
          : "Footwear",
    };
  })
    .filter((r) => r.totalCount > 0 || r.fashionCount > 0 || r.footwearCount > 0)
    .sort((a, b) => b.totalCount - a.totalCount);

  const rankedNegativeReasons = RETURN_REASONS.map((reason) => {
    const fashionCount = fashionNegativeByReason[reason] || 0;
    const footwearCount = footwearNegativeByReason[reason] || 0;
    const totalCount = fashionCount + footwearCount;
    return {
      reason,
      fashionCount,
      fashionPct:
        fashionNegativeTotal > 0 ? (fashionCount / fashionNegativeTotal) * 100 : 0,
      footwearCount,
      footwearPct:
        footwearNegativeTotal > 0 ? (footwearCount / footwearNegativeTotal) * 100 : 0,
      totalCount,
      totalPct: totalNegative > 0 ? (totalCount / totalNegative) * 100 : 0,
      dominantCategory:
        fashionCount === footwearCount
          ? "Balanced"
          : fashionCount > footwearCount
          ? "Fashion"
          : "Footwear",
    };
  })
    .filter((r) => r.totalCount > 0 || r.fashionCount > 0 || r.footwearCount > 0)
    .sort((a, b) => b.totalCount - a.totalCount);

  return {
    total,
    totalOneStar,
    fashionOneStarTotal,
    footwearOneStarTotal,
    totalNegative,
    fashionNegativeTotal,
    footwearNegativeTotal,
    byCategory,
    byRating,
    fashionByRating,
    footwearByRating,
    byReason,
    oneStarByReason,
    fashionOneStarByReason,
    footwearOneStarByReason,
    fashionNegativeByReason,
    footwearNegativeByReason,
    rankedAllReasons,
    rankedOneStarReasons,
    rankedNegativeReasons,
  };
}

// Compute time-series trend buckets ONLY from records containing valid parseable dates
export function computeReviewTrends(records, requestedGranularity = "auto") {
  const dated = [];
  for (const r of records || []) {
    const raw = r.review_date || r.date || r.created_at || r.timestamp;
    const dt = parseReviewDate(raw);
    if (dt) {
      dated.push({ ...r, _parsedDate: dt });
    }
  }

  if (dated.length < 2) {
    return {
      hasDates: false,
      validDatedCount: dated.length,
      autoGranularity: "day",
      activeGranularity: "day",
      points: [],
    };
  }

  const timestamps = dated.map((d) => d._parsedDate.getTime());
  const minMs = Math.min(...timestamps);
  const maxMs = Math.max(...timestamps);
  const spanDays = (maxMs - minMs) / (1000 * 60 * 60 * 24);

  const autoGranularity =
    spanDays <= 35 ? "day" : spanDays <= 160 ? "week" : "month";
  const activeGranularity =
    requestedGranularity === "auto" ? autoGranularity : requestedGranularity;

  const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const getBucketMeta = (dt) => {
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const day = dt.getDate();

    if (activeGranularity === "month") {
      const sortDate = new Date(y, m, 1);
      return {
        key: `${y}-${String(m + 1).padStart(2, "0")}`,
        label: `${MONTHS[m]} ${y}`,
        sortMs: sortDate.getTime(),
      };
    }

    if (activeGranularity === "week") {
      // Monday-start week
      const d = new Date(y, m, day);
      const dayOfWeek = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - dayOfWeek);
      const wy = d.getFullYear();
      const wm = d.getMonth();
      const wd = d.getDate();
      return {
        key: `${wy}-${String(wm + 1).padStart(2, "0")}-${String(wd).padStart(2, "0")}`,
        label: `${wd} ${MONTHS[wm]}`,
        sortMs: d.getTime(),
      };
    }

    // day
    const sortDate = new Date(y, m, day);
    return {
      key: `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      label: `${day} ${MONTHS[m]}`,
      sortMs: sortDate.getTime(),
    };
  };

  const buckets = new Map();
  for (const item of dated) {
    const meta = getBucketMeta(item._parsedDate);
    if (!buckets.has(meta.key)) {
      buckets.set(meta.key, {
        key: meta.key,
        label: meta.label,
        sortMs: meta.sortMs,
        total: 0,
        negative: 0,
        oneStar: 0,
        fashion: 0,
        footwear: 0,
        ratingSum: 0,
      });
    }
    const b = buckets.get(meta.key);
    const rating = Number(item.rating) || 0;
    b.total += 1;
    b.ratingSum += rating;
    if (rating <= 2) b.negative += 1;
    if (rating === 1) b.oneStar += 1;
    if (item.category === "Fashion") b.fashion += 1;
    if (item.category === "Footwear") b.footwear += 1;
  }

  const points = Array.from(buckets.values())
    .sort((a, b) => a.sortMs - b.sortMs)
    .map((b) => ({
      ...b,
      avgRating: b.total > 0 ? Number((b.ratingSum / b.total).toFixed(2)) : 0,
    }));

  return {
    hasDates: points.length >= 2,
    validDatedCount: dated.length,
    autoGranularity,
    activeGranularity,
    points,
  };
}
