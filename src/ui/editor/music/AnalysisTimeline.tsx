"use client";

import { useEffect, useRef } from "react";
import { sectionAtTime } from "@/audio/analysis/sections";
import { seekShow } from "@/audio/session";
import { moveSectionBoundary } from "@/core/project/showMutations";
import { useAnalysisStore } from "@/state/analysisStore";
import { usePlaybackStore } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";

const SECTION_COLORS: Record<string, string> = {
  intro: "#3b4a63",
  verse: "#3d4f46",
  "build-up": "#6a4b24",
  break: "#3a3f4a",
  "fake-drop": "#5a3344",
  drop: "#6b2f2f",
  melodic: "#2f4d62",
  outro: "#3b3a4a",
  unknown: "#333842",
};

export function AnalysisTimeline() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ sectionId: string; edge: "start" | "end" } | null>(null);
  const project = useProjectStore((state) => state.project);
  const apply = useProjectStore((state) => state.apply);
  const currentTime = usePlaybackStore((state) => state.currentTime);
  const zoom = useAnalysisStore((state) => state.timelineZoom);
  const scroll = useAnalysisStore((state) => state.timelineScroll);
  const selectedSectionId = useAnalysisStore((state) => state.selectedSectionId);
  const setSelectedSectionId = useAnalysisStore((state) => state.setSelectedSectionId);

  const analysis = project?.analysis ?? null;
  const audio = project?.audio ?? null;
  const duration = analysis?.durationSeconds ?? audio?.durationSeconds ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#0e1116";
    context.fillRect(0, 0, width, height);

    if (!audio || duration <= 0) {
      context.fillStyle = "#52525b";
      context.font = "11px sans-serif";
      context.fillText("Upload a song to display the analysis timeline.", 12, 24);
      return;
    }

    const visibleDuration = duration / zoom;
    const startTime = scroll * Math.max(0, duration - visibleDuration);
    const endTime = startTime + visibleDuration;
    const timeToX = (time: number) => ((time - startTime) / visibleDuration) * width;

    analysis?.sections.forEach((section) => {
      const x = timeToX(section.startSeconds);
      const w = Math.max(1, timeToX(section.endSeconds) - x);
      context.fillStyle = SECTION_COLORS[section.kind] ?? "#333842";
      context.globalAlpha = section.id === selectedSectionId ? 0.95 : 0.7;
      context.fillRect(x, 0, w, 18);
      context.globalAlpha = 1;
      if (w > 48) {
        context.fillStyle = "#e4e4e7";
        context.font = "10px sans-serif";
        context.fillText(`${section.kind} ${(section.confidence * 100).toFixed(0)}%`, x + 4, 13);
      }
    });

    const peaks = audio.waveformPeaks;
    context.strokeStyle = "#8aa0b8";
    context.beginPath();
    for (let x = 0; x < width; x += 1) {
      const time = startTime + (x / width) * visibleDuration;
      const peakIndex = Math.min(peaks.length - 1, Math.floor((time / duration) * peaks.length));
      const peak = peaks[peakIndex] ?? 0;
      const y = 70 - peak * 42;
      context.moveTo(x, 70);
      context.lineTo(x, y);
    }
    context.stroke();

    if (analysis) {
      context.strokeStyle = "#f0c36a";
      context.beginPath();
      analysis.dynamicIntensity.values.forEach((value, index) => {
        const time = index * analysis.dynamicIntensity.hopSeconds;
        const x = timeToX(time);
        const y = 118 - value * 28;
        if (index === 0) {
          context.moveTo(x, y);
        } else {
          context.lineTo(x, y);
        }
      });
      context.stroke();

      context.fillStyle = "#5eb0ff";
      analysis.beats.forEach((beat) => {
        if (beat.timeSeconds < startTime || beat.timeSeconds > endTime) {
          return;
        }
        const x = timeToX(beat.timeSeconds);
        context.fillRect(x, 22, 1, 96);
      });

      context.fillStyle = "#f4f4f5";
      analysis.transients.forEach((transient) => {
        if (transient.timeSeconds < startTime || transient.timeSeconds > endTime) {
          return;
        }
        context.fillRect(timeToX(transient.timeSeconds), 96, 1, 10);
      });

      context.fillStyle = "#fb7185";
      analysis.soundEvents
        .filter((event) => event.soundClass === "kick")
        .forEach((event) => {
          if (event.timeSeconds < startTime || event.timeSeconds > endTime) {
            return;
          }
          context.fillRect(timeToX(event.timeSeconds), 108, 2, 8);
        });

      context.fillStyle = "rgba(244, 114, 182, 0.35)";
      analysis.vocalRegions.forEach((region) => {
        const x = timeToX(region.startSeconds);
        const w = Math.max(1, timeToX(region.endSeconds) - x);
        context.fillRect(x, 120, w, 10);
      });
    }

    const playX = timeToX(currentTime);
    context.strokeStyle = "#fbbf24";
    context.beginPath();
    context.moveTo(playX, 0);
    context.lineTo(playX, height);
    context.stroke();
  }, [analysis, audio, currentTime, duration, scroll, selectedSectionId, zoom]);

  const timeFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || duration <= 0) {
      return 0;
    }
    const rect = canvas.getBoundingClientRect();
    const visibleDuration = duration / zoom;
    const startTime = scroll * Math.max(0, duration - visibleDuration);
    const ratio = (event.clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(duration, startTime + ratio * visibleDuration));
  };

  return (
    <canvas
      ref={canvasRef}
      className="h-[148px] w-full cursor-crosshair"
      onPointerDown={(event) => {
        const time = timeFromEvent(event);
        const section = analysis ? sectionAtTime(analysis.sections, time) : null;
        if (section) {
          setSelectedSectionId(section.id);
          const nearStart = Math.abs(time - section.startSeconds) < 0.35 / zoom;
          const nearEnd = Math.abs(time - section.endSeconds) < 0.35 / zoom;
          if (nearStart || nearEnd) {
            dragRef.current = { sectionId: section.id, edge: nearStart ? "start" : "end" };
            useProjectStore.getState().beginGesture();
            return;
          }
        }
        seekShow(time);
      }}
      onPointerMove={(event) => {
        if (!dragRef.current) {
          return;
        }
        const time = timeFromEvent(event);
        const drag = dragRef.current;
        apply((projectState) => moveSectionBoundary(projectState, drag.sectionId, drag.edge, time), {
          recordHistory: false,
        });
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onDoubleClick={(event) => {
        const canvas = canvasRef.current;
        if (!canvas || duration <= 0) {
          return;
        }
        const rect = canvas.getBoundingClientRect();
        const visibleDuration = duration / zoom;
        const startTime = scroll * Math.max(0, duration - visibleDuration);
        const ratio = (event.clientX - rect.left) / rect.width;
        seekShow(Math.max(0, Math.min(duration, startTime + ratio * visibleDuration)));
        void import("@/audio/session").then((mod) => mod.playShow());
      }}
    />
  );
}
