"use client";

import type { ReactNode } from "react";
import { Pause, Play, SkipBack } from "lucide-react";
import { useEditorStore } from "@/state/editorStore";
import { useProjectStore } from "@/state/projectStore";

export function BottomPanel() {
  const open = useEditorStore((state) => state.bottomPanelOpen);
  const toggleBottomPanel = useEditorStore((state) => state.toggleBottomPanel);
  const showName = useProjectStore((state) => state.project?.show.name ?? "Main Show");

  return (
    <section className="shrink-0 border-t border-zinc-800 bg-[#12151a]">
      <button
        type="button"
        className="flex h-6 w-full items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 hover:bg-zinc-800/50"
        onClick={toggleBottomPanel}
      >
        <span>Playback / Timeline</span>
        <span>{open ? "Hide" : "Show"}</span>
      </button>
      {open ? (
        <div className="flex h-[108px] flex-col border-t border-zinc-800">
          <div className="flex h-8 items-center gap-1 border-b border-zinc-800 px-2">
            <DisabledControl label="Return to start">
              <SkipBack size={13} />
            </DisabledControl>
            <DisabledControl label="Play">
              <Play size={13} />
            </DisabledControl>
            <DisabledControl label="Pause">
              <Pause size={13} />
            </DisabledControl>
            <div className="ml-2 font-mono text-[11px] text-zinc-400">00:00:00:00</div>
            <div className="ml-auto text-[10px] uppercase tracking-wide text-zinc-500">
              {showName} · Phase 2
            </div>
          </div>
          <div className="flex flex-1 items-center justify-center bg-[#0e1116] text-[11px] text-zinc-600">
            Timeline reserved for cue editing. Playback is not part of Phase 1.
          </div>
        </div>
      ) : null}
    </section>
  );
}

function DisabledControl({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={`${label} available in a later phase`}
      disabled
      className="flex h-6 w-6 items-center justify-center rounded-sm border border-zinc-800 text-zinc-600"
    >
      {children}
    </button>
  );
}
