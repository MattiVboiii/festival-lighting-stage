"use client";

import { useEditorStore } from "@/state/editorStore";
import { useProjectStore } from "@/state/projectStore";
import { MusicStudio } from "@/ui/editor/music/MusicStudio";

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
        <span>Music / Analysis / Playback · {showName}</span>
        <span>{open ? "Hide" : "Show"}</span>
      </button>
      {open ? <MusicStudio /> : null}
    </section>
  );
}
