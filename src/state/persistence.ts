import { saveProject } from "@/storage/projectRepository";
import { toErrorMessage } from "@/storage/errors";
import { useEditorStore } from "@/state/editorStore";
import { useProjectStore } from "@/state/projectStore";

const AUTOSAVE_DELAY_MS = 700;

let timer: ReturnType<typeof setTimeout> | null = null;
let unsubscribe: (() => void) | null = null;
let lastSavedUpdatedAt: string | null = null;

async function persistCurrentProject(): Promise<void> {
  const project = useProjectStore.getState().project;
  if (!project) {
    return;
  }

  useEditorStore.getState().setSaveStatus("saving");

  try {
    const saved = await saveProject(project);
    lastSavedUpdatedAt = saved.updatedAt;
    const current = useProjectStore.getState().project;
    if (current && current.id === saved.id && current.updatedAt === project.updatedAt) {
      useProjectStore.setState({ project: { ...current, updatedAt: saved.updatedAt } });
    }
    useEditorStore.getState().setSaveStatus("saved");
  } catch (error) {
    useEditorStore.getState().setSaveStatus("error", toErrorMessage(error));
  }
}

export function startAutosave(): () => void {
  stopAutosave();

  lastSavedUpdatedAt = useProjectStore.getState().project?.updatedAt ?? null;
  useEditorStore.getState().setSaveStatus("saved");

  unsubscribe = useProjectStore.subscribe((state, previous) => {
    if (!state.project || state.project === previous.project) {
      return;
    }

    if (state.project.updatedAt === lastSavedUpdatedAt) {
      return;
    }

    useEditorStore.getState().setSaveStatus("idle");

    if (timer) {
      clearTimeout(timer);
    }

    timer = setTimeout(() => {
      void persistCurrentProject();
    }, AUTOSAVE_DELAY_MS);
  });

  return stopAutosave;
}

export function stopAutosave(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}

export async function saveNow(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  await persistCurrentProject();
}

export async function flushAutosave(): Promise<void> {
  const project = useProjectStore.getState().project;
  if (!project) {
    return;
  }

  if (project.updatedAt === lastSavedUpdatedAt) {
    return;
  }

  await persistCurrentProject();
}
