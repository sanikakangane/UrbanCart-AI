import React, { useEffect, useRef, useState } from "react";
import {
  Home,
  Search,
  Sparkles,
  MessageSquareText,
  SlidersHorizontal,
  Menu,
  X,
  AlertTriangle,
  Database,
  ArrowRight,
} from "lucide-react";
import { SYNTHETIC_REVIEWS, INITIAL_TEST_CASES } from "./data/syntheticReviews.js";
import { DEFAULT_PROMPT_BLOCKS, PROMPT_TEMPLATES } from "./utils/taxonomy.js";
import OverviewSection from "./components/OverviewSection.jsx";
import ReviewsSection from "./components/ReviewsSection.jsx";
import AnalysisSection from "./components/AnalysisSection.jsx";
import ReplyAssistantSection from "./components/ReplyAssistantSection.jsx";
import PromptEvaluationSection from "./components/PromptEvaluationSection.jsx";
import { CaseStudyReportDocument } from "./components/PromptEvalPanelsB.jsx";

const NAV_ITEMS = [
  {
    id: "overview",
    label: "Dashboard",
    subtitle: "Executive overview of loaded reviews, rating distribution, and category complaint drivers.",
    icon: Home,
  },
  {
    id: "reviews",
    label: "Customer Reviews",
    subtitle: "Search, filter, inspect, and upload Fashion & Footwear customer reviews.",
    icon: Search,
  },
  {
    id: "analysis",
    label: "AI Analysis",
    subtitle: "Four-stage pipeline: clean & anonymise, classify via Gemini, verify counts, and surface insights.",
    icon: Sparkles,
  },
  {
    id: "reply",
    label: "Reply Assistant",
    subtitle: "Draft, review, and edit policy-compliant customer support responses.",
    icon: MessageSquareText,
  },
  {
    id: "evaluation",
    label: "Prompt & Evaluation",
    subtitle: "Prompt engineering, JSON validation, model comparison, 30-case testing, Responsible AI, and report export.",
    icon: SlidersHorizontal,
  },
];

const INITIAL_RESPONSIBLE_AI = [
  {
    id: "rai-privacy",
    title: "1. Privacy and Anonymisation",
    guidance:
      "Check whether Stage 1 redacts emails, phone numbers, and personal identifiers before any review text reaches Gemini.",
    status: "In Review",
    observations:
      "Stage 1 regex redaction replaces synthetic email addresses and phone numbers with [REDACTED_EMAIL] and [REDACTED_PHONE] before Stage 2 API requests.",
    notes: "Verify uploaded CSVs for customer names or order IDs before external processing.",
  },
  {
    id: "rai-bias",
    title: "2. Bias Across Fashion and Footwear",
    guidance:
      "Assess whether the prompt over-predicts specific return reasons for one category or penalises regional sizing phrasing.",
    status: "In Review",
    observations: "",
    notes: "Compare Stage 4 category skew and 30-case evaluation accuracy across Fashion vs Footwear.",
  },
  {
    id: "rai-copyright",
    title: "3. Copyright & Data Provenance",
    guidance:
      "Confirm synthetic dataset attribution and ensure generated replies or summaries do not reproduce protected third-party brand copy.",
    status: "In Review",
    observations:
      "Built-in 112 reviews are explicitly synthetic demonstration records. Business scenario (8,000 monthly reviews) is documented as context only.",
    notes: "",
  },
  {
    id: "rai-oversight",
    title: "4. Human Oversight",
    guidance:
      "Verify that refund decisions, spreadsheet verification, and customer replies retain mandatory human approval.",
    status: "In Review",
    observations:
      "Reply Assistant enforces non-binding language and requires human review before copying or sending.",
    notes: "",
  },
  {
    id: "rai-disclosure",
    title: "5. Disclosure of AI-Generated Content",
    guidance:
      "Confirm every generated draft and AI-classified label is visibly distinguished from ground-truth or human-authored content.",
    status: "In Review",
    observations:
      "Every generated support reply displays 'AI-generated draft — Requires human review before sending.' and tables separate Supplied Reason from AI-Predicted Reason.",
    notes: "",
  },
];

const INITIAL_PRODUCTIVITY = {
  manualMinutes: "",
  aiMinutes: "",
  iteration1Time: "",
  iteration1Notes: "",
  iteration2Time: "",
  iteration2Notes: "",
};

function loadSavedState(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeNav, setActiveNav] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [apiHealth, setApiHealth] = useState({ checked: false, apiKeyConfigured: true });
  const [globalSearch, setGlobalSearch] = useState("");
  const searchInputRef = useRef(null);

  // Core dataset & connected 4-stage pipeline state
  const [rawReviews, setRawReviews] = useState(SYNTHETIC_REVIEWS);
  const [stage1Result, setStage1Result] = useState(null);
  const [stage2Results, setStage2Results] = useState([]);
  const [replyTargetId, setReplyTargetId] = useState(null);

  // Prompt Engineering & Evaluation state
  const [promptConfig, setPromptConfig] = useState(() =>
    loadSavedState("uc_prompt_config", DEFAULT_PROMPT_BLOCKS)
  );
  const [promptVersions, setPromptVersions] = useState(() =>
    loadSavedState("uc_prompt_versions", [
      {
        versionId: "ver-1",
        label: PROMPT_TEMPLATES[0].name,
        note: "Initial baseline prompt template",
        timestamp: "Baseline",
        blocks: PROMPT_TEMPLATES[0],
      },
      {
        versionId: "ver-2",
        label: DEFAULT_PROMPT_BLOCKS.name,
        note: "Added strict 11-reason taxonomy, negative constraints, and few-shot JSON examples",
        timestamp: "Active Default",
        blocks: DEFAULT_PROMPT_BLOCKS,
      },
    ])
  );

  const [comparisonHistory, setComparisonHistory] = useState(() =>
    loadSavedState("uc_comparisons", [])
  );
  const [testCases, setTestCases] = useState(() =>
    loadSavedState("uc_test_cases", INITIAL_TEST_CASES)
  );
  const [repeatedRuns, setRepeatedRuns] = useState(() =>
    loadSavedState("uc_repeated_runs", [])
  );
  const [responsibleAi, setResponsibleAi] = useState(() =>
    loadSavedState("uc_responsible_ai", INITIAL_RESPONSIBLE_AI)
  );
  const [productivity, setProductivity] = useState(() =>
    loadSavedState("uc_productivity", INITIAL_PRODUCTIVITY)
  );

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        setApiHealth({
          checked: true,
          apiKeyConfigured: Boolean(data.apiKeyConfigured),
        });
      })
      .catch(() => {
        setApiHealth({ checked: true, apiKeyConfigured: false });
      });
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("uc_prompt_config", JSON.stringify(promptConfig));
      localStorage.setItem("uc_prompt_versions", JSON.stringify(promptVersions));
      localStorage.setItem("uc_comparisons", JSON.stringify(comparisonHistory));
      localStorage.setItem("uc_test_cases", JSON.stringify(testCases));
      localStorage.setItem("uc_repeated_runs", JSON.stringify(repeatedRuns));
      localStorage.setItem("uc_responsible_ai", JSON.stringify(responsibleAi));
      localStorage.setItem("uc_productivity", JSON.stringify(productivity));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [
    promptConfig,
    promptVersions,
    comparisonHistory,
    testCases,
    repeatedRuns,
    responsibleAi,
    productivity,
  ]);

  const handleReplaceDataset = (records) => {
    setRawReviews(records);
    setStage1Result(null);
    setStage2Results([]);
  };

  const handleResetSynthetic = () => {
    setRawReviews(SYNTHETIC_REVIEWS);
    setStage1Result(null);
    setStage2Results([]);
  };

  const handleSelectForReply = (review) => {
    setReplyTargetId(review.review_id);
    setActiveNav("reply");
  };

  const handleSavePromptVersion = (blocks, note) => {
    const versionNumber = promptVersions.length + 1;
    const entry = {
      versionId: `ver-${Date.now()}`,
      label: `v${versionNumber} — Custom Snapshot`,
      note,
      timestamp: new Date().toLocaleString(),
      blocks: { ...blocks },
    };
    setPromptVersions((prev) => [entry, ...prev]);
  };

  const handleRestorePromptVersion = (version) => {
    setPromptConfig({ ...version.blocks });
  };

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault();
    setActiveNav("reviews");
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];
  const isSynthetic = rawReviews.some((r) => r.is_synthetic);

  return (
    <div className="min-h-screen bg-[#0F120F] text-[#F5F5F0] flex print-root-shell">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/75 backdrop-blur-xs lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#141915] border-r border-[#273028] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 no-print ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Brand Lockup */}
          <div className="px-5 py-5 border-b border-[#273028] flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#B8F24B] to-[#84CC16] flex items-center justify-center shrink-0 shadow-[0_6px_18px_-4px_rgba(163,230,53,0.45)]">
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 text-[#0F120F]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 7h12l-1 13H7L6 7z" />
                  <path d="M9 7a3 3 0 0 1 6 0" />
                  <path d="M9.5 13l2 2 3.5-3.5" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-bold tracking-tight text-[#F5F5F0] leading-none">
                  UrbanCart <span className="text-[#A3E635]">AI</span>
                </div>
                <p className="text-[11px] text-[#949E94] mt-1 leading-snug">
                  Understand Every Signal.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-[#949E94] hover:text-[#F5F5F0] hover:bg-[#1D231E] cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 5 Core Navigation Sections */}
          <div className="px-4 pt-5 pb-2 text-[11px] font-medium text-[#727C72]">
            Workspace
          </div>
          <nav className="px-3 space-y-1" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 text-left whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-[#A3E635] text-[#0F120F] font-semibold shadow-[0_6px_18px_-6px_rgba(163,230,53,0.45)]"
                      : "text-[#A7B1A7] hover:text-[#F5F5F0] hover:bg-[#1D231E]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-[#0F120F]" : "text-[#727C72]"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Clean Dataset Context Footer */}
        <div className="p-4 border-t border-[#273028]">
          <div className="uc-inset p-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[#F5F5F0] font-medium">
              <span>UrbanCart · Mumbai</span>
            </div>
            <div className="text-[11px] text-[#949E94]">
              Fashion & Footwear Marketplace
            </div>
            <div className="pt-1.5 border-t border-[#232B24] space-y-1 text-[11px] text-[#727C72] font-mono tabular-nums">
              <div className="flex items-center justify-between">
                <span>{rawReviews.length} {isSynthetic ? "synthetic" : "CSV"}</span>
                <span className={stage1Result ? "text-[#F5F5F0]" : "text-[#727C72]"}>
                  {stage1Result ? `${stage1Result.validCount} cleaned` : "Stage 1 not run"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>AI Stage 2</span>
                <span className={stage2Results.length > 0 ? "text-[#A3E635]" : "text-[#727C72]"}>
                  {stage2Results.length > 0 ? `${stage2Results.length} classified` : "Not run"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 no-print">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-[#0F120F]/90 backdrop-blur-md border-b border-[#273028] px-5 lg:px-8 py-3.5 flex items-center justify-between gap-6 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-[#F5F5F0] cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <form
              onSubmit={handleGlobalSearchSubmit}
              className="relative flex-1 max-w-md"
            >
              <Search className="w-3.5 h-3.5 text-[#727C72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (activeNav !== "reviews" && e.target.value.trim().length > 0) {
                    setActiveNav("reviews");
                  }
                }}
                placeholder="Search reviews, return reasons, or product IDs..."
                className="w-full bg-[#161B17] border border-[#2C352E] rounded-xl pl-9 pr-12 py-2 text-xs text-[#F5F5F0] placeholder-[#727C72] focus:outline-none focus:border-[#A3E635] transition-colors"
              />
              <kbd className="hidden sm:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#1D231E] border border-[#2C352E] text-[10px] font-mono text-[#949E94]">
                ⌘K
              </kbd>
            </form>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveNav("reviews")}
              className="hidden md:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1A201B] border border-[#2C352E] text-xs text-[#A7B1A7] hover:text-[#F5F5F0] hover:border-[#3F4B41] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#A3E635]" />
              <span className="tabular-nums font-medium">
                {isSynthetic ? "Synthetic" : "CSV"} · {rawReviews.length} Reviews
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveNav(activeNav === "analysis" ? "evaluation" : "analysis")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A3E635] text-[#0F120F] text-xs font-semibold hover:bg-[#B8F24B] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_-4px_rgba(163,230,53,0.45)]"
            >
              <span>{activeNav === "analysis" ? "Prompt & Eval" : "Run AI Analysis"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* API Key Warning if not set in environment */}
        {apiHealth.checked && !apiHealth.apiKeyConfigured && (
          <div className="mx-5 lg:mx-8 mt-5 bg-[#2A1D18] border border-[#FF9B54]/70 rounded-xl px-4 py-3 text-xs text-[#FF9B54] flex items-start gap-2.5 no-print">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Gemini API Key Not Configured:</span>{" "}
              Set <span className="font-mono">GEMINI_API_KEY</span> in Settings &gt; Secrets to enable live Stage 2 classification, Reply Assistant, and Model Comparison.
            </div>
          </div>
        )}

        <main className="flex-1 px-5 lg:px-8 py-6 max-w-[1440px] w-full mx-auto space-y-6 print-content-wrap">
          {/* Page Section Subheader (shown cleanly on inner pages; Dashboard has its own hero) */}
          {activeNav !== "overview" && (
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2 border-b border-[#232B24] no-print">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#F5F5F0]">
                  {currentNav.label}
                </h1>
                <p className="text-xs text-[#949E94] mt-1">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>
          )}

          {activeNav === "overview" && (
            <OverviewSection
              rawReviews={rawReviews}
              stage1Result={stage1Result}
              stage2Results={stage2Results}
              onNavigate={setActiveNav}
            />
          )}

          {activeNav === "reviews" && (
            <ReviewsSection
              rawReviews={rawReviews}
              stage1Result={stage1Result}
              stage2Results={stage2Results}
              onReplaceDataset={handleReplaceDataset}
              onResetSynthetic={handleResetSynthetic}
              onSelectForReply={handleSelectForReply}
              externalSearch={globalSearch}
              onExternalSearchChange={setGlobalSearch}
            />
          )}

          {activeNav === "analysis" && (
            <AnalysisSection
              rawReviews={rawReviews}
              stage1Result={stage1Result}
              setStage1Result={setStage1Result}
              stage2Results={stage2Results}
              setStage2Results={setStage2Results}
              promptConfig={promptConfig}
            />
          )}

          {activeNav === "reply" && (
            <ReplyAssistantSection
              rawReviews={rawReviews}
              stage2Results={stage2Results}
              initialSelectedReviewId={replyTargetId}
            />
          )}

          {activeNav === "evaluation" && (
            <PromptEvaluationSection
              rawReviews={rawReviews}
              stage1Result={stage1Result}
              stage2Results={stage2Results}
              promptConfig={promptConfig}
              setPromptConfig={setPromptConfig}
              promptVersions={promptVersions}
              onSaveVersion={handleSavePromptVersion}
              onRestoreVersion={handleRestorePromptVersion}
              comparisonHistory={comparisonHistory}
              setComparisonHistory={setComparisonHistory}
              testCases={testCases}
              setTestCases={setTestCases}
              repeatedRuns={repeatedRuns}
              setRepeatedRuns={setRepeatedRuns}
              responsibleAi={responsibleAi}
              setResponsibleAi={setResponsibleAi}
              productivity={productivity}
              setProductivity={setProductivity}
            />
          )}
        </main>
      </div>

      {/* Dedicated Print-Only A4 Case Study Report (never clipped by flex/sticky/sidebar layout) */}
      <div className="print-only">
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
    </div>
  );
}
