"use client";

import { sectionAtTime } from "@/audio/analysis/sections";
import { formatBytes, formatDuration } from "@/audio/formats";
import {
  analyzeCurrentSong,
  cancelCurrentAnalysis,
  generateShowFromAnalysis,
  importSongFile,
  pauseShow,
  playShow,
  seekShow,
  setShowVolume,
} from "@/audio/session";
import type { SongSectionKind } from "@/audio/types";
import {
  changeSectionKind,
  updateShowSettings,
} from "@/core/project/showMutations";
import {
  exportFixtureCueSheetText,
  fixtureCueSheetFileName,
} from "@/lighting/show/cueSheet";
import { useAnalysisStore } from "@/state/analysisStore";
import { usePlaybackStore } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";
import { AnalysisTimeline } from "@/ui/editor/music/AnalysisTimeline";
import { ChoreographyInspector } from "@/ui/editor/music/ChoreographyInspector";
import { Pause, Play, SkipBack } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";

function downloadTextFile(fileName: string, contents: string): void {
  const blob = new Blob([contents], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

const SECTION_KINDS: SongSectionKind[] = [
  "intro",
  "verse",
  "build-up",
  "break",
  "groove",
  "fake-drop",
  "drop",
  "melodic",
  "outro",
  "unknown",
];

export function MusicStudio() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const project = useProjectStore((state) => state.project);
  const apply = useProjectStore((state) => state.apply);
  const analysisStatus = useAnalysisStore((state) => state.status);
  const analysisMessage = useAnalysisStore((state) => state.message);
  const analysisProgress = useAnalysisStore((state) => state.progress);
  const analysisError = useAnalysisStore((state) => state.error);
  const selectedSectionId = useAnalysisStore(
    (state) => state.selectedSectionId,
  );
  const zoom = useAnalysisStore((state) => state.timelineZoom);
  const scroll = useAnalysisStore((state) => state.timelineScroll);
  const setTimelineZoom = useAnalysisStore((state) => state.setTimelineZoom);
  const setTimelineScroll = useAnalysisStore(
    (state) => state.setTimelineScroll,
  );
  const status = usePlaybackStore((state) => state.status);
  const currentTime = usePlaybackStore((state) => state.currentTime);
  const duration = usePlaybackStore((state) => state.duration);
  const volume = usePlaybackStore((state) => state.volume);

  const audio = project?.audio ?? null;
  const analysis = project?.analysis ?? null;
  const generated = project?.show.generated ?? null;
  const currentSection = analysis
    ? sectionAtTime(analysis.sections, currentTime)
    : null;
  const selectedSection =
    analysis?.sections.find((section) => section.id === selectedSectionId) ??
    currentSection;

  const onFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) {
      void importSongFile(file);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    onFiles(event.dataTransfer.files);
  };

  return (
    <div className="flex h-[392px] flex-col border-t border-zinc-800">
      <div className="flex h-8 items-center gap-1 border-b border-zinc-800 px-2">
        <button
          type="button"
          className="flex h-6 w-6 items-center justify-center rounded-sm border border-zinc-700 text-zinc-200 hover:bg-zinc-800"
          onClick={() => seekShow(0)}
          title="Return to start"
        >
          <SkipBack size={13} />
        </button>
        <button
          type="button"
          className="flex h-6 w-6 items-center justify-center rounded-sm border border-zinc-700 text-zinc-200 hover:bg-zinc-800"
          onClick={() => void playShow()}
          title="Play"
          disabled={!audio}
        >
          <Play size={13} />
        </button>
        <button
          type="button"
          className="flex h-6 w-6 items-center justify-center rounded-sm border border-zinc-700 text-zinc-200 hover:bg-zinc-800"
          onClick={pauseShow}
          title="Pause"
          disabled={!audio}
        >
          <Pause size={13} />
        </button>
        <div className="ml-2 font-mono text-[11px] text-zinc-300">
          {formatDuration(currentTime)}
        </div>
        <div className="text-[11px] text-zinc-500">
          / {formatDuration(duration || audio?.durationSeconds || 0)}
        </div>
        <label className="ml-3 flex items-center gap-1 text-[10px] uppercase tracking-wide text-zinc-500">
          Vol
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => setShowVolume(Number(event.target.value))}
          />
        </label>
        <div className="ml-auto flex items-center gap-3 text-[10px] uppercase tracking-wide text-zinc-500">
          <span>{analysis ? `${analysis.bpm.toFixed(1)} BPM` : "BPM —"}</span>
          <span>{currentSection ? currentSection.kind : "No section"}</span>
          <span>{generated ? `Show seed ${generated.seed}` : "No show"}</span>
          <span>{status}</span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[280px_minmax(0,1fr)_240px]">
        <div
          className={`flex min-h-0 flex-col gap-2 overflow-auto border-r border-zinc-800 p-2 ${dragging ? "bg-amber-500/10" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            Music
          </div>
          <button
            type="button"
            className="rounded-sm border border-dashed border-zinc-700 px-2 py-3 text-left text-[11px] text-zinc-400 hover:border-amber-500/60"
            onClick={() => inputRef.current?.click()}
          >
            Drop MP3, WAV, or FLAC here, or click to browse.
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac"
            className="hidden"
            onChange={(event) => onFiles(event.target.files)}
          />
          {audio ? (
            <div className="space-y-1 text-[11px] text-zinc-400">
              <div className="truncate text-zinc-200">{audio.fileName}</div>
              <div>{formatDuration(audio.durationSeconds)}</div>
              <div>{formatBytes(audio.byteSize)}</div>
              <div>
                {audio.sampleRate} Hz · {audio.channelCount} ch
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-zinc-600">
              No song loaded. Audio stays on this device. Preview can flash
              strobes and lasers.
            </div>
          )}
          <div className="mt-auto flex flex-col gap-1">
            <button
              type="button"
              className="h-7 rounded-sm border border-zinc-700 bg-[#181c22] text-[11px] hover:bg-zinc-800 disabled:opacity-40"
              disabled={
                !audio ||
                analysisStatus === "analyzing" ||
                analysisStatus === "decoding"
              }
              onClick={() => void analyzeCurrentSong()}
            >
              Analyze song
            </button>
            {analysisStatus === "analyzing" ? (
              <button
                type="button"
                className="h-7 rounded-sm border border-zinc-700 text-[11px] hover:bg-zinc-800"
                onClick={() => cancelCurrentAnalysis()}
              >
                Cancel analysis
              </button>
            ) : null}
            <button
              type="button"
              className="h-7 rounded-sm border border-amber-500/50 bg-amber-500/15 text-[11px] text-amber-100 hover:bg-amber-500/25 disabled:opacity-40"
              disabled={!analysis}
              onClick={() => generateShowFromAnalysis()}
            >
              Generate lightshow
            </button>
            <button
              type="button"
              className="h-7 rounded-sm border border-zinc-700 text-[11px] hover:bg-zinc-800 disabled:opacity-40"
              disabled={!generated}
              onClick={() =>
                generateShowFromAnalysis((generated?.seed ?? 1) + 1)
              }
            >
              Regenerate with new seed
            </button>
            <button
              type="button"
              className="h-7 rounded-sm border border-zinc-700 text-[11px] hover:bg-zinc-800 disabled:opacity-40"
              disabled={!generated || !project}
              onClick={() => {
                if (!project) {
                  return;
                }
                const text = exportFixtureCueSheetText(project);
                if (!text) {
                  return;
                }
                downloadTextFile(fixtureCueSheetFileName(project.name), text);
              }}
            >
              Export cue sheet
            </button>
          </div>
          {analysisStatus === "analyzing" || analysisStatus === "decoding" ? (
            <div className="text-[10px] text-amber-200">
              {analysisMessage} · {(analysisProgress * 100).toFixed(0)}%
            </div>
          ) : null}
          {analysisError ? (
            <div className="text-[10px] text-red-400">{analysisError}</div>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex h-7 items-center gap-2 border-b border-zinc-800 px-2 text-[10px] uppercase tracking-wide text-zinc-500">
            <span>Timeline</span>
            <label className="ml-auto flex items-center gap-1">
              Zoom
              <input
                type="range"
                min={1}
                max={16}
                step={0.5}
                value={zoom}
                onChange={(event) =>
                  setTimelineZoom(Number(event.target.value))
                }
              />
            </label>
            <label className="flex items-center gap-1">
              Scroll
              <input
                type="range"
                min={0}
                max={1}
                step={0.001}
                value={scroll}
                onChange={(event) =>
                  setTimelineScroll(Number(event.target.value))
                }
              />
            </label>
          </div>
          <AnalysisTimeline />
          <div className="px-2 text-[10px] text-zinc-500">
            Click to seek. Drag section edges to correct boundaries.
            Double-click to play from a position.
          </div>
        </div>

        <div className="space-y-2 overflow-auto border-l border-zinc-800 p-2 text-[11px] text-zinc-400">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            Show controls
          </div>
          {generated ? (
            <>
              <label className="block">
                Intensity {generated.settings.intensity.toFixed(2)}
                <input
                  className="w-full"
                  type="range"
                  min={0.2}
                  max={1.4}
                  step={0.01}
                  value={generated.settings.intensity}
                  onChange={(event) =>
                    apply((current) =>
                      updateShowSettings(current, {
                        intensity: Number(event.target.value),
                      }),
                    )
                  }
                />
              </label>
              <label className="block">
                Movement {generated.settings.movementScale.toFixed(2)}
                <input
                  className="w-full"
                  type="range"
                  min={0.2}
                  max={1.6}
                  step={0.01}
                  value={generated.settings.movementScale}
                  onChange={(event) =>
                    apply((current) =>
                      updateShowSettings(current, {
                        movementScale: Number(event.target.value),
                      }),
                    )
                  }
                />
              </label>
              <label className="block">
                Strobe {generated.settings.strobeAmount.toFixed(2)}
                <input
                  className="w-full"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={generated.settings.strobeAmount}
                  onChange={(event) =>
                    apply((current) =>
                      updateShowSettings(current, {
                        strobeAmount: Number(event.target.value),
                      }),
                    )
                  }
                />
              </label>
            </>
          ) : (
            <div>Generate a show to preview fixture motion and intensity.</div>
          )}

          {selectedSection ? (
            <label className="block space-y-1">
              <span>Selected section</span>
              <select
                className="h-6 w-full rounded-sm border border-zinc-700 bg-[#101318] px-1"
                value={selectedSection.kind}
                onChange={(event) =>
                  apply((current) =>
                    changeSectionKind(
                      current,
                      selectedSection.id,
                      event.target.value as SongSectionKind,
                    ),
                  )
                }
              >
                {SECTION_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>
              <div>
                {formatDuration(selectedSection.startSeconds)} –{" "}
                {formatDuration(selectedSection.endSeconds)}
              </div>
            </label>
          ) : null}

          <ChoreographyInspector />

          {analysis ? (
            <div className="space-y-1 text-[10px] leading-4 text-zinc-500">
              {analysis.notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
