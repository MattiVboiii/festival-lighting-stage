"use client";

import { useSyncExternalStore } from "react";

const NARROW_QUERY = "(max-width: 900px)";

function subscribeNarrowScreen(listener: () => void): () => void {
  const media = window.matchMedia(NARROW_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function getNarrowScreen(): boolean {
  return window.matchMedia(NARROW_QUERY).matches;
}

function getServerNarrowScreen(): boolean {
  return false;
}

export function DesktopNotice() {
  const narrow = useSyncExternalStore(
    subscribeNarrowScreen,
    getNarrowScreen,
    getServerNarrowScreen,
  );

  if (!narrow) {
    return null;
  }

  return (
    <div className="border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center text-[11px] text-amber-100">
      Festival Lighting Studio is designed for a desktop browser with WebGL.
      The editor will be cramped on a small screen.
    </div>
  );
}
