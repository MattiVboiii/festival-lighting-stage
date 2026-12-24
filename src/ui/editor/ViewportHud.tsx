"use client";

import { useViewportStore, type CameraPreset } from "@/state/viewportStore";

const PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: "perspective", label: "Persp" },
  { id: "front", label: "Front" },
  { id: "side", label: "Side" },
  { id: "top", label: "Top" },
  { id: "fit", label: "Fit" },
];

export function ViewportHud() {
  const requestCameraPreset = useViewportStore(
    (state) => state.requestCameraPreset,
  );
  const showGrid = useViewportStore((state) => state.showGrid);
  const setShowGrid = useViewportStore((state) => state.setShowGrid);
  const showHaze = useViewportStore((state) => state.showHaze);
  const setShowHaze = useViewportStore((state) => state.setShowHaze);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-2">
      <div className="pointer-events-auto flex gap-1 rounded-sm border border-zinc-700/80 bg-[#12151a]/90 p-1">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="h-6 rounded-sm px-2 text-[10px] font-medium uppercase tracking-wide text-zinc-300 hover:bg-zinc-800"
            onClick={() => requestCameraPreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="pointer-events-auto flex gap-1">
        <button
          type="button"
          className="h-7 rounded-sm border border-zinc-700/80 bg-[#12151a]/90 px-2 text-[10px] uppercase tracking-wide text-zinc-300 hover:bg-zinc-800"
          onClick={() => setShowHaze(!showHaze)}
        >
          Haze {showHaze ? "On" : "Off"}
        </button>
        <button
          type="button"
          className="h-7 rounded-sm border border-zinc-700/80 bg-[#12151a]/90 px-2 text-[10px] uppercase tracking-wide text-zinc-300 hover:bg-zinc-800"
          onClick={() => setShowGrid(!showGrid)}
        >
          Grid {showGrid ? "On" : "Off"}
        </button>
      </div>
    </div>
  );
}
