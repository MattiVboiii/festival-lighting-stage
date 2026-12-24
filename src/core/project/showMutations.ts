import { nowIso } from "@/core/ids";
import type { AudioAnalysis, AudioAsset, SongSectionKind } from "@/audio/types";
import { replaceSectionBoundary, setSectionKind } from "@/audio/analysis/sections";
import type { LightingProject } from "@/core/project/types";
import { cuesFromGeneratedShow, generateLightingShow } from "@/lighting/show/generate";
import type { ShowGenerationSettings } from "@/lighting/show/types";

function touch(project: LightingProject): LightingProject {
  return { ...project, updatedAt: nowIso() };
}

export function setProjectAudio(
  project: LightingProject,
  audio: AudioAsset | null,
): LightingProject {
  return touch({
    ...project,
    audio,
    analysis: null,
    show: {
      ...project.show,
      cues: [],
      generated: null,
    },
  });
}

export function setProjectAnalysis(
  project: LightingProject,
  analysis: AudioAnalysis | null,
): LightingProject {
  return touch({
    ...project,
    analysis,
    show: {
      ...project.show,
      generated: null,
      cues: [],
    },
  });
}

export function updateAnalysisSections(
  project: LightingProject,
  updater: (analysis: AudioAnalysis) => AudioAnalysis,
): LightingProject {
  if (!project.analysis) {
    return project;
  }
  return touch({
    ...project,
    analysis: updater(project.analysis),
  });
}

export function moveSectionBoundary(
  project: LightingProject,
  sectionId: string,
  edge: "start" | "end",
  timeSeconds: number,
): LightingProject {
  return updateAnalysisSections(project, (analysis) => ({
    ...analysis,
    sections: replaceSectionBoundary(
      analysis.sections,
      sectionId,
      edge,
      timeSeconds,
      analysis.durationSeconds,
    ),
  }));
}

export function changeSectionKind(
  project: LightingProject,
  sectionId: string,
  kind: SongSectionKind,
): LightingProject {
  return updateAnalysisSections(project, (analysis) => ({
    ...analysis,
    sections: setSectionKind(analysis.sections, sectionId, kind),
  }));
}

export function generateProjectShow(
  project: LightingProject,
  settings: ShowGenerationSettings,
): LightingProject {
  if (!project.analysis) {
    return project;
  }

  const generated = generateLightingShow({
    analysis: project.analysis,
    fixtures: project.fixtures,
    groups: project.groups,
    settings,
  });

  return touch({
    ...project,
    show: {
      ...project.show,
      generated,
      cues: cuesFromGeneratedShow(generated, project.analysis.sections),
    },
  });
}

export function updateShowSettings(
  project: LightingProject,
  patch: Partial<ShowGenerationSettings>,
): LightingProject {
  if (!project.show.generated) {
    return project;
  }

  return touch({
    ...project,
    show: {
      ...project.show,
      generated: {
        ...project.show.generated,
        settings: {
          ...project.show.generated.settings,
          ...patch,
        },
      },
    },
  });
}
