"use client";

import dynamic from "next/dynamic";

const ViewportCanvas = dynamic(
  () => import("@/renderer/ViewportCanvas").then((mod) => mod.ViewportCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-[#07080b] text-xs tracking-wide text-zinc-500">
        Loading viewport…
      </div>
    ),
  },
);

export function ViewportLoader() {
  return <ViewportCanvas />;
}
