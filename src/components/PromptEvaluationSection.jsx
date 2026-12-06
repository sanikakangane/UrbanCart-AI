import React, { useState } from "react";
import {
  PromptEngineeringPanel,
  JsonValidationPanel,
  ModelComparisonPanel,
  ValidationTestingPanel,
} from "./PromptEvalPanelsA.jsx";
import {
  ResponsibleAiPanel,
  ProductivityPanel,
  ReportExportPanel,
} from "./PromptEvalPanelsB.jsx";

const SUB_TABS = [
  { id: "A", label: "A. Prompt Engineering" },
  { id: "B", label: "B. JSON Validation" },
  { id: "C", label: "C. Model Comparison" },
  { id: "D", label: "D. Validation & Testing" },
  { id: "E", label: "E. Responsible AI" },
  { id: "F", label: "F. Productivity" },
  { id: "G", label: "G. Report & Export" },
];

export default function PromptEvaluationSection(props) {
  const [activeSubTab, setActiveSubTab] = useState("A");

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="uc-card p-1.5 overflow-x-auto no-print">
        <div className="flex items-center gap-1 min-w-max">
          {SUB_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === tab.id
                  ? "bg-[#A3E635] text-[#0F120F] font-semibold shadow-[0_4px_14px_-4px_rgba(163,230,53,0.4)]"
                  : "text-[#A7B1A7] hover:text-[#F5F5F0] hover:bg-[#232B24]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeSubTab === "A" && (
        <PromptEngineeringPanel
          promptConfig={props.promptConfig}
          setPromptConfig={props.setPromptConfig}
          promptVersions={props.promptVersions}
          onSaveVersion={props.onSaveVersion}
          onRestoreVersion={props.onRestoreVersion}
          rawReviews={props.rawReviews}
        />
      )}

      {activeSubTab === "B" && (
        <JsonValidationPanel
          rawReviews={props.rawReviews}
          promptConfig={props.promptConfig}
        />
      )}

      {activeSubTab === "C" && (
        <ModelComparisonPanel
          rawReviews={props.rawReviews}
          promptConfig={props.promptConfig}
          comparisonHistory={props.comparisonHistory}
          setComparisonHistory={props.setComparisonHistory}
        />
      )}

      {activeSubTab === "D" && (
        <ValidationTestingPanel
          testCases={props.testCases}
          setTestCases={props.setTestCases}
          repeatedRuns={props.repeatedRuns}
          setRepeatedRuns={props.setRepeatedRuns}
          promptConfig={props.promptConfig}
          rawReviews={props.rawReviews}
        />
      )}

      {activeSubTab === "E" && (
        <ResponsibleAiPanel
          responsibleAi={props.responsibleAi}
          setResponsibleAi={props.setResponsibleAi}
        />
      )}

      {activeSubTab === "F" && (
        <ProductivityPanel
          productivity={props.productivity}
          setProductivity={props.setProductivity}
        />
      )}

      {activeSubTab === "G" && (
        <ReportExportPanel
          rawReviews={props.rawReviews}
          stage1Result={props.stage1Result}
          stage2Results={props.stage2Results}
          comparisonHistory={props.comparisonHistory}
          testCases={props.testCases}
          repeatedRuns={props.repeatedRuns}
          responsibleAi={props.responsibleAi}
          productivity={props.productivity}
          promptVersions={props.promptVersions}
        />
      )}
    </div>
  );
}
