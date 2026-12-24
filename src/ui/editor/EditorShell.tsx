"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { PanelLeft, PanelRight } from "lucide-react";
import { loadProject } from "@/storage/projectRepository";
import { toErrorMessage } from "@/storage/errors";
import { flushAutosave, startAutosave } from "@/state/persistence";
import { useEditorStore } from "@/state/editorStore";
import { useProjectStore } from "@/state/projectStore";
import { useSelectionStore } from "@/state/selectionStore";
import { ViewportLoader } from "@/renderer/ViewportLoader";
import { BottomPanel } from "@/ui/editor/BottomPanel";
import { HierarchyPanel } from "@/ui/editor/HierarchyPanel";
import { InspectorPanel } from "@/ui/editor/InspectorPanel";
import { HelpDialog } from "@/ui/editor/HelpDialog";
import { SettingsDialog } from "@/ui/editor/SettingsDialog";
import { TopToolbar } from "@/ui/editor/TopToolbar";
import { ViewportHud } from "@/ui/editor/ViewportHud";
import { ShowClock } from "@/audio/playback/ShowClock";
import { disposeMusicSession, pauseShow, playShow, restoreProjectAudio } from "@/audio/session";
import { usePlaybackStore } from "@/state/playbackStore";

export function EditorShell({ projectId }: { projectId: string }) {
  const project = useProjectStore((state) => state.project);
  const loadError = useProjectStore((state) => state.loadError);
  const setProject = useProjectStore((state) => state.setProject);
  const setLoadError = useProjectStore((state) => state.setLoadError);
  const leftOpen = useEditorStore((state) => state.leftSidebarOpen);
  const rightOpen = useEditorStore((state) => state.rightSidebarOpen);
  const toggleLeft = useEditorStore((state) => state.toggleLeftSidebar);
  const toggleRight = useEditorStore((state) => state.toggleRightSidebar);
  const undo = useProjectStore((state) => state.undo);
  const redo = useProjectStore((state) => state.redo);
  const setTransformMode = useEditorStore((state) => state.setTransformMode);
  const setHelpOpen = useEditorStore((state) => state.setHelpOpen);
  const clearSelection = useSelectionStore((state) => state.clear);

  useEffect(() => {
    let cancelled = false;

    const open = async () => {
      try {
        const loaded = await loadProject(projectId);
        if (!cancelled) {
          setProject(loaded);
          await restoreProjectAudio(loaded.id, loaded.audio);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(toErrorMessage(error));
        }
      }
    };

    void open();

    return () => {
      cancelled = true;
      disposeMusicSession();
    };
  }, [projectId, setLoadError, setProject]);

  const loadedProjectId = project?.id ?? null;

  useEffect(() => {
    if (!loadedProjectId) {
      return;
    }

    const stop = startAutosave();
    return () => {
      void flushAutosave();
      stop();
    };
  }, [loadedProjectId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }

      if (typing) {
        return;
      }

      if (event.key === "w" || event.key === "W") {
        setTransformMode("translate");
      }
      if (event.key === "e" || event.key === "E") {
        setTransformMode("rotate");
      }
      if (event.key === "Escape") {
        clearSelection();
        setHelpOpen(false);
      }
      if (event.key === "?" || (event.shiftKey && event.key === "/")) {
        event.preventDefault();
        setHelpOpen(true);
      }
      if (event.key === " " || event.code === "Space") {
        event.preventDefault();
        if (usePlaybackStore.getState().status === "playing") {
          pauseShow();
        } else {
          void playShow();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearSelection, redo, setHelpOpen, setTransformMode, undo]);

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0d0f13] text-zinc-200">
        <div className="text-sm">Unable to open project</div>
        <p className="max-w-md text-center text-xs text-zinc-500">{loadError}</p>
        <Link href="/" className="text-xs text-amber-400 hover:text-amber-300">
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0f13] text-xs text-zinc-500">
        Loading project…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0d0f13] text-zinc-200">
      <ShowClock />
      <TopToolbar />
      <div className="flex min-h-0 flex-1">
        {leftOpen ? (
          <aside className="flex w-[240px] shrink-0 flex-col border-r border-zinc-800 bg-[#12151a]">
            <PanelHeader title="Hierarchy" onToggle={toggleLeft} icon={<PanelLeft size={13} />} />
            <HierarchyPanel />
          </aside>
        ) : (
          <CollapsedRail onClick={toggleLeft} icon={<PanelLeft size={13} />} />
        )}

        <div className="relative min-w-0 flex-1 bg-[#07080b]">
          <ViewportHud />
          <ViewportLoader />
        </div>

        {rightOpen ? (
          <aside className="flex w-[260px] shrink-0 flex-col border-l border-zinc-800 bg-[#12151a]">
            <PanelHeader title="Inspector" onToggle={toggleRight} icon={<PanelRight size={13} />} />
            <div className="min-h-0 flex-1 overflow-auto">
              <InspectorPanel />
            </div>
          </aside>
        ) : (
          <CollapsedRail onClick={toggleRight} icon={<PanelRight size={13} />} />
        )}
      </div>
      <BottomPanel />
      <SettingsDialog />
      <HelpDialog />
    </div>
  );
}

function PanelHeader({
  title,
  onToggle,
  icon,
}: {
  title: string;
  onToggle: () => void;
  icon: ReactNode;
}) {
  return (
    <div className="flex h-7 items-center justify-between border-b border-zinc-800 px-2">
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        {title}
      </span>
      <button
        type="button"
        className="text-zinc-500 hover:text-zinc-200"
        onClick={onToggle}
        aria-label={`Collapse ${title}`}
      >
        {icon}
      </button>
    </div>
  );
}

function CollapsedRail({
  onClick,
  icon,
}: {
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-7 shrink-0 items-start justify-center border-zinc-800 bg-[#12151a] pt-2 text-zinc-500 hover:text-zinc-200"
    >
      {icon}
    </button>
  );
}
