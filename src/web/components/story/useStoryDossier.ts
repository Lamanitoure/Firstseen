import { useEffect, useMemo, useState } from "react";
import type { ExportedTrendPayload } from "../../types";
import type { StoryPresetKey } from "../CypherExplorer";
import {
  filterStorySteps,
  resolveAdjacentStepId,
} from "./storyUtils";

export type VisualizationTab = "timeline" | "graph" | "map";

export function useStoryDossier(
  trend: ExportedTrendPayload | null
) {
  const [activeTab, setActiveTab] = useState<VisualizationTab>("timeline");
  const [activeCountry, setActiveCountry] = useState<string | null>(null);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [focusedStepId, setFocusedStepId] = useState<string | null>(null);
  const [timelineMode, setTimelineMode] = useState<"focus" | "all">("focus");
  const [isPlayingTrace, setIsPlayingTrace] = useState(false);
  const [syncedRule, setSyncedRule] = useState<StoryPresetKey | null>(null);

  useEffect(() => {
    setActiveCountry(null);
    setSelectedStepId(null);
    setFocusedStepId(null);
    setIsPlayingTrace(false);
    setSyncedRule(null);

    setFocusedStepId(trend?.first_seen?.id ?? trend?.journey[0]?.id ?? null);
  }, [trend?.id, trend?.first_seen?.id, trend?.journey]);

  const countries = useMemo(
    () => (trend ? Object.keys(trend.confidence_by_country) : []),
    [trend]
  );

  const activeConfidence = useMemo(
    () =>
      trend && activeCountry
        ? (trend.confidence_by_country[activeCountry] ?? null)
        : null,
    [trend, activeCountry]
  );

  const highlightedChain = useMemo(
    () => (activeConfidence ? new Set(activeConfidence.chain) : new Set<string>()),
    [activeConfidence]
  );

  const visibleSteps = useMemo(
    () =>
      trend
        ? filterStorySteps(
            trend.journey,
            activeTab,
            selectedStepId,
            activeCountry,
            highlightedChain
          )
        : [],
    [trend, activeTab, selectedStepId, activeCountry, highlightedChain]
  );

  const scrubberSteps = useMemo(
    () =>
      trend
        ? filterStorySteps(
            trend.journey,
            "timeline",
            null,
            activeCountry,
            highlightedChain
          )
        : [],
    [trend, activeCountry, highlightedChain]
  );

  useEffect(() => {
    if (!isPlayingTrace || scrubberSteps.length <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setFocusedStepId((prev) => resolveAdjacentStepId(scrubberSteps, prev, 1));
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isPlayingTrace, scrubberSteps]);

  const handleSelectStep = (stepId: string) => {
    setIsPlayingTrace(false);
    setFocusedStepId(stepId);
    if (activeTab !== "timeline") {
      setSelectedStepId(stepId);
    }
  };

  const handleStepDelta = (delta: 1 | -1) => {
    setIsPlayingTrace(false);
    const nextId = resolveAdjacentStepId(scrubberSteps, focusedStepId, delta);
    if (nextId) {
      setFocusedStepId(nextId);
      if (activeTab !== "timeline" && selectedStepId !== null) {
        setSelectedStepId(nextId);
      }
    }
  };

  const handleSelectCountry = (code: string | null) => {
    setIsPlayingTrace(false);
    setActiveCountry(code);
    setSyncedRule(code ? "path_to_country" : "first_seen");
    if (code && trend) {
      const match = trend.journey.find((s) => s.country?.toUpperCase() === code);
      if (match) setFocusedStepId(match.id);
    }
  };

  const focusedStep = useMemo(
    () => trend?.journey.find((s) => s.id === focusedStepId) ?? null,
    [trend, focusedStepId]
  );

  return {
    activeTab,
    setActiveTab,
    activeCountry,
    selectedStepId,
    setSelectedStepId,
    focusedStepId,
    setFocusedStepId,
    focusedStep,
    timelineMode,
    setTimelineMode,
    isPlayingTrace,
    setIsPlayingTrace,
    syncedRule,
    setSyncedRule,
    countries,
    activeConfidence,
    highlightedChain,
    visibleSteps,
    scrubberSteps,
    handleSelectStep,
    handleStepDelta,
    handleSelectCountry,
  };
}
