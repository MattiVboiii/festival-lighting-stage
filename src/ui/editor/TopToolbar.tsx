"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  CircleHelp,
  Move,
  Redo2,
  RotateCw,
  Save,
  Settings,
  Undo2,
} from "lucide-react";
import { BetaBadge, BrandMark } from "@/ui/brand/Brand";
import { PRODUCT_NAME } from "@/product/info";
import { formatDuration } from "@/audio/formats";
import { sectionAtTime } from "@/audio/analysis/sections";
import { useEditorStore } from "@/state/editorStore";
import { usePlaybackStore } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";
import { saveNow } from "@/state/persistence";

export function TopToolbar() {
  const projectName = useProjectStore((state) => state.project?.name ?? "Untitled");
  const undo = useProjectStore((state) => state.undo);
  const redo = useProjectStore((state) => state.redo);
  const canUndo = useProjectStore((state) => state.past.length > 0);
  const canRedo = useProjectStore((state) => state.future.length > 0);
  const transformMode = useEditorStore((state) => state.transformMode);
  const setTransformMode = useEditorStore((state) => state.setTransformMode);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const saveError = useEditorStore((state) => state.saveError);
  const setSettingsOpen = useEditorStore((state) => state.setSettingsOpen);
  const setHelpOpen = useEditorStore((state) => state.setHelpOpen);
  const currentTime = usePlaybackStore((state) => state.currentTime);
  const analysis = useProjectStore((state) => state.project?.analysis ?? null);
  const generated = useProjectStore((state) => state.project?.show.generated ?? null);
  const currentSection = analysis ? sectionAtTime(analysis.sections, currentTime) : null;

  const statusLabel =
    saveStatus === "saving"
      ? "Saving…"
      : saveStatus === "saved"
        ? "Saved"
        : saveStatus === "error"
          ? "Save failed"
          : "Unsaved changes";

  return (
    <header className="flex h-10 shrink-0 items-center gap-2 border-b border-zinc-800 bg-[#12151a] px-2">
      <Link href="/" className="flex items-center gap-2 pr-2">
        <BrandMark />
        <span className="hidden text-xs font-semibold tracking-wide text-zinc-100 sm:inline">
          {PRODUCT_NAME}
        </span>
        <span className="hidden sm:inline">
          <BetaBadge />
        </span>
      </Link>

      <div className="h-5 w-px bg-zinc-800" />

      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-zinc-100">{projectName}</div>
        <div
          className={`text-[10px] ${
            saveStatus === "error" ? "text-red-400" : "text-zinc-500"
          }`}
          title={saveError ?? undefined}
        >
          {statusLabel}
        </div>
      </div>

      <ToolbarButton label="Undo" disabled={!canUndo} onClick={undo}>
        <Undo2 size={14} />
      </ToolbarButton>
      <ToolbarButton label="Redo" disabled={!canRedo} onClick={redo}>
        <Redo2 size={14} />
      </ToolbarButton>

      <div className="h-5 w-px bg-zinc-800" />

      <ToolbarButton
        label="Move"
        active={transformMode === "translate"}
        onClick={() => setTransformMode("translate")}
      >
        <Move size={14} />
      </ToolbarButton>
      <ToolbarButton
        label="Rotate"
        active={transformMode === "rotate"}
        onClick={() => setTransformMode("rotate")}
      >
        <RotateCw size={14} />
      </ToolbarButton>

      <div className="h-5 w-px bg-zinc-800" />

      <div className="hidden items-center gap-2 px-2 text-[10px] uppercase tracking-wide text-zinc-500 lg:flex">
        <span>{formatDuration(currentTime)}</span>
        <span>{analysis ? `${analysis.bpm.toFixed(1)} BPM` : "No BPM"}</span>
        <span>{currentSection?.kind ?? "No section"}</span>
        <span>{generated ? "Show ready" : "No show"}</span>
      </div>

      <ToolbarButton label="Save" onClick={() => void saveNow()}>
        <Save size={14} />
      </ToolbarButton>
      <ToolbarButton label="Help" onClick={() => setHelpOpen(true)}>
        <CircleHelp size={14} />
      </ToolbarButton>
      <ToolbarButton label="Settings" onClick={() => setSettingsOpen(true)}>
        <Settings size={14} />
      </ToolbarButton>
    </header>
  );
}

function ToolbarButton({
  label,
  children,
  onClick,
  disabled,
  active,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-7 w-7 items-center justify-center rounded-sm border text-zinc-200 disabled:opacity-35 ${
        active
          ? "border-amber-500/70 bg-amber-500/15 text-amber-200"
          : "border-zinc-700 bg-[#181c22] hover:bg-zinc-800"
      }`}
    >
      {children}
    </button>
  );
}
