"use client";

import { formatDuration } from "@/audio/formats";
import { evaluateShowQuality } from "@/lighting/show/score/quality";
import { usePlaybackStore } from "@/state/playbackStore";
import { useProjectStore } from "@/state/projectStore";

export function ChoreographyInspector() {
  const project = useProjectStore((state) => state.project);
  const currentTime = usePlaybackStore((state) => state.currentTime);
  const generated = project?.show.generated ?? null;
  const phrase =
    generated?.phrases?.find(
      (entry) =>
        currentTime >= entry.startSeconds && currentTime < entry.endSeconds,
    ) ?? generated?.phrases?.[0];

  if (!generated || !phrase) {
    return (
      <div className="text-[10px] text-zinc-500">
        Generate a show to inspect phrase choreography.
      </div>
    );
  }

  const quality = project
    ? evaluateShowQuality(generated, project.fixtures)
    : null;

  return (
    <div className="space-y-2 text-[10px] leading-4 text-zinc-400">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        Choreography inspector
      </div>
      <div>
        {formatDuration(phrase.startSeconds)} – {formatDuration(phrase.endSeconds)} ·{" "}
        {phrase.sectionKind}
      </div>
      <div>Motif {phrase.motifId} · appearance {phrase.motifAppearance}</div>
      <div>Movement {phrase.movement}</div>
      <div>
        Color {phrase.colors.color.r.toFixed(2)}, {phrase.colors.color.g.toFixed(2)},{" "}
        {phrase.colors.color.b.toFixed(2)}
      </div>
      <div>
        Energy {phrase.features.energy.toFixed(2)} · slope{" "}
        {(phrase.features.energySlope ?? 0).toFixed(2)} · shape{" "}
        {phrase.features.shape ?? "steady"}
      </div>
      <div>
        Groups{" "}
        {[
          ...new Map(
            phrase.groups
              .filter((group) => group.assignment !== "inactive")
              .map((group) => [`${group.role}:${group.assignment}`, `${group.role}:${group.assignment}`]),
          ).values(),
        ].join(", ") || "none"}
      </div>
      <div>
        Accents{" "}
        {phrase.accents.length === 0
          ? "none"
          : phrase.accents
              .map((accent) => `${accent.kind}@${accent.timeSeconds.toFixed(2)}`)
              .join(", ")}
      </div>
      <div className="space-y-1 text-zinc-500">
        {phrase.reasons.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
      </div>
      {quality ? (
        <div>
          Quality {quality.overall.toFixed(2)} · diversity{" "}
          {quality.phraseDiversity.toFixed(2)} · strobes{" "}
          {quality.strobeDensity.toFixed(2)}
        </div>
      ) : null}
      {generated.songFingerprint ? (
        <div>Fingerprint {generated.songFingerprint}</div>
      ) : null}
    </div>
  );
}
