"use client";

import { useEditorStore } from "@/state/editorStore";
import { useViewportStore } from "@/state/viewportStore";

export function SettingsDialog() {
  const open = useEditorStore((state) => state.settingsOpen);
  const setSettingsOpen = useEditorStore((state) => state.setSettingsOpen);
  const snapEnabled = useEditorStore((state) => state.snapEnabled);
  const setSnapEnabled = useEditorStore((state) => state.setSnapEnabled);
  const showGrid = useViewportStore((state) => state.showGrid);
  const showBeams = useViewportStore((state) => state.showBeams);
  const showHaze = useViewportStore((state) => state.showHaze);
  const showAxes = useViewportStore((state) => state.showAxes);
  const setShowGrid = useViewportStore((state) => state.setShowGrid);
  const setShowBeams = useViewportStore((state) => state.setShowBeams);
  const setShowHaze = useViewportStore((state) => state.setShowHaze);
  const setShowAxes = useViewportStore((state) => state.setShowAxes);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-sm border border-zinc-700 bg-[#16191f] p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">
            Editor Settings
          </h2>
          <button
            type="button"
            className="text-xs text-zinc-400 hover:text-zinc-200"
            onClick={() => setSettingsOpen(false)}
          >
            Close
          </button>
        </div>
        <div className="mt-3 space-y-2 text-xs text-zinc-300">
          <Toggle label="Show grid" checked={showGrid} onChange={setShowGrid} />
          <Toggle
            label="Show fixture beams"
            checked={showBeams}
            onChange={setShowBeams}
          />
          <Toggle
            label="Show stage haze"
            checked={showHaze}
            onChange={setShowHaze}
          />
          <Toggle
            label="Show orientation gizmo"
            checked={showAxes}
            onChange={setShowAxes}
          />
          <Toggle
            label="Snap transforms"
            checked={snapEnabled}
            onChange={setSnapEnabled}
          />
        </div>
        <p className="mt-3 text-[11px] leading-5 text-zinc-500">
          World units are meters. X is left/right, Y is up, and the audience
          stands on negative Z.
        </p>
      </div>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between rounded-sm border border-zinc-800 bg-[#101318] px-2 py-1.5">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
