"use client";

import { useEditorStore } from "@/state/editorStore";
import Link from "next/link";

const SHORTCUTS = [
  ["Space", "Play or pause"],
  ["W", "Move selection"],
  ["E", "Rotate selection"],
  ["Esc", "Clear selection"],
  ["Ctrl+Z / Cmd+Z", "Undo"],
  ["Ctrl+Y / Cmd+Shift+Z", "Redo"],
  ["?", "Open this help"],
] as const;

export function HelpDialog() {
  const open = useEditorStore((state) => state.helpOpen);
  const setHelpOpen = useEditorStore((state) => state.setHelpOpen);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-sm border border-zinc-700 bg-[#16191f] p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Editor help</h2>
          <button
            type="button"
            className="text-xs text-zinc-400 hover:text-zinc-200"
            onClick={() => setHelpOpen(false)}
          >
            Close
          </button>
        </div>
        <p className="mt-2 text-xs leading-5 text-zinc-400">
          Load a song, analyze it, generate a show, then press Space to preview.
          Export the fixture cue sheet for a full list of what each fixture does
          and when. Drag section edges on the timeline if the detected song form
          is off.
        </p>
        <ul className="mt-3 space-y-1 text-xs text-zinc-300">
          {SHORTCUTS.map(([keys, action]) => (
            <li
              key={keys}
              className="flex items-center justify-between rounded-sm border border-zinc-800 bg-[#101318] px-2 py-1.5"
            >
              <span className="font-mono text-[11px] text-amber-200">
                {keys}
              </span>
              <span className="text-zinc-400">{action}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] leading-5 text-zinc-500">
          Flashing lights can trigger seizures. Reduce strobe amount in the show
          controls if needed.{" "}
          <Link href="/legal" className="text-amber-400 hover:text-amber-300">
            Safety notes
          </Link>
        </p>
      </div>
    </div>
  );
}
