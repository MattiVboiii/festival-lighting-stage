"use client";

import { useEffect } from "react";
import { getPlaybackEngine } from "@/audio/playback/engine";
import { evaluateShowAtTime } from "@/lighting/show/evaluate";
import {
  applyFollowedAim,
  createMotionFollowState,
  followFixtureMotion,
  SEEK_SNAP_SECONDS,
  type MotionFollowState,
} from "@/lighting/show/motion";
import type { FixtureState } from "@/lighting/types";
import { setLiveFixtureStates, usePlaybackStore } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";

export function ShowClock() {
  useEffect(() => {
    let frame = 0;
    let lastUiUpdate = 0;
    let lastFrameTime = 0;
    let lastShowTime = 0;
    let previewEnabled = false;
    const followed = new Map<string, MotionFollowState>();

    const tick = (now: number) => {
      const engine = getPlaybackEngine();
      const time = engine.currentTime;
      const project = useProjectStore.getState().project;
      const playback = usePlaybackStore.getState();
      const generated = project?.show.generated ?? null;
      const dt = lastFrameTime === 0 ? 0 : Math.min(0.05, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      if (generated && project && playback.showPreviewEnabled) {
        const targets = evaluateShowAtTime(generated, project.fixtures, time, generated.settings);
        const jumped =
          !previewEnabled ||
          Math.abs(time - lastShowTime) > SEEK_SNAP_SECONDS ||
          time + 0.001 < lastShowTime;
        const live: Record<string, FixtureState> = {};

        for (const fixture of project.fixtures) {
          const target = targets[fixture.id];
          if (!target) {
            continue;
          }
          const current = followed.get(fixture.id) ?? createMotionFollowState(target);
          const next = followFixtureMotion(current, target, dt, jumped || dt === 0);
          followed.set(fixture.id, next);
          live[fixture.id] = applyFollowedAim(target, next, fixture);
        }

        setLiveFixtureStates(live);
        previewEnabled = true;
        lastShowTime = time;
      } else {
        previewEnabled = false;
        followed.clear();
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
