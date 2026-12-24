"use client";

import { useEffect } from "react";
import { getPlaybackEngine } from "@/audio/playback/engine";
import { evaluateShowAtTime } from "@/lighting/show/evaluate";
import { setLiveFixtureStates, usePlaybackStore } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";

export function ShowClock() {
  useEffect(() => {
    let frame = 0;
    let lastUiUpdate = 0;

    const tick = (now: number) => {
      const engine = getPlaybackEngine();
      const time = engine.currentTime;
      const project = useProjectStore.getState().project;
      const playback = usePlaybackStore.getState();
      const generated = project?.show.generated ?? null;

      if (generated && project && playback.showPreviewEnabled) {
        setLiveFixtureStates(evaluateShowAtTime(generated, project.fixtures, time, generated.settings));
      }

      if (now - lastUiUpdate > 50) {
        playback.setCurrentTime(time);
        if (!engine.paused && playback.status !== "playing") {
          playback.setStatus("playing");
        }
        lastUiUpdate = now;
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return null;
}
