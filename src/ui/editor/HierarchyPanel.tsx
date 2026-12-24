"use client";

import { setGroupVisibility } from "@/core/project/mutations";
import { fixtureIdsInGroup } from "@/lighting/groups";
import { fixtureTypeLabel } from "@/lighting/profiles";
import { useEditorStore } from "@/state/editorStore";
import { useProjectStore } from "@/state/projectStore";
import { useSelectionStore } from "@/state/selectionStore";
import { ChevronDown, ChevronRight, Eye, EyeOff } from "lucide-react";
import type { ReactNode } from "react";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const expanded = useEditorStore(
    (state) => state.expandedSections[id] ?? true,
  );
  const toggleSection = useEditorStore((state) => state.toggleSection);

  return (
    <section className="border-b border-zinc-800">
      <button
        type="button"
        className="flex h-7 w-full items-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 hover:bg-zinc-800/60"
        onClick={() => toggleSection(id)}
      >
        {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        {title}
      </button>
      {expanded ? <div className="pb-1">{children}</div> : null}
    </section>
  );
}

export function HierarchyPanel() {
  const project = useProjectStore((state) => state.project);
  const apply = useProjectStore((state) => state.apply);
  const query = useEditorStore((state) => state.hierarchyQuery);
  const selectionKind = useSelectionStore((state) => state.kind);
  const selectedIds = useSelectionStore((state) => state.ids);
  const primaryId = useSelectionStore((state) => state.primaryId);
  const selectFixture = useSelectionStore((state) => state.selectFixture);
  const selectGroup = useSelectionStore((state) => state.selectGroup);
  const selectStageObject = useSelectionStore(
    (state) => state.selectStageObject,
  );

  if (!project) {
    return null;
  }

  const normalized = query.trim().toLowerCase();
  const matches = (value: string) =>
    normalized.length === 0 || value.toLowerCase().includes(normalized);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-zinc-800 p-2">
        <input
          value={query}
          onChange={(event) =>
            useEditorStore.getState().setHierarchyQuery(event.target.value)
          }
          placeholder="Filter hierarchy"
          className="h-6 w-full rounded-sm border border-zinc-700 bg-[#101318] px-2 text-[11px] outline-none focus:border-amber-500/70"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <Section id="stage" title="Stage Objects">
          {project.stage.objects
            .filter((object) => matches(object.name))
            .map((object) => (
              <button
                key={object.id}
                type="button"
                className={`flex h-6 w-full items-center px-3 text-left text-[11px] ${
                  selectionKind === "stage-object" && primaryId === object.id
                    ? "bg-amber-500/15 text-amber-200"
                    : "text-zinc-300 hover:bg-zinc-800/70"
                }`}
                onClick={() => selectStageObject(object.id)}
              >
                {object.name}
              </button>
            ))}
        </Section>

        <Section id="groups" title="Fixture Groups">
          {project.groups
            .filter((group) => matches(group.name))
            .map((group) => {
              const ids = fixtureIdsInGroup(project.fixtures, group.id);
              if (ids.length === 0) {
                return null;
              }
              const selected =
                selectionKind === "group" && primaryId === group.id;
              return (
                <div
                  key={group.id}
                  className={`flex h-6 items-center ${
                    selected
                      ? "bg-amber-500/15 text-amber-200"
                      : "text-zinc-300"
                  }`}
                >
                  <button
                    type="button"
                    className="flex h-6 min-w-0 flex-1 items-center gap-2 px-3 text-left text-[11px] hover:bg-zinc-800/70"
                    onClick={() => selectGroup(group.id, ids)}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: group.color }}
                    />
                    <span className="truncate">{group.name}</span>
                    <span className="ml-auto text-[10px] text-zinc-500">
                      {ids.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="mr-1 flex h-5 w-5 items-center justify-center text-zinc-500 hover:text-zinc-200"
                    onClick={() =>
                      apply((current) =>
                        setGroupVisibility(current, group.id, !group.visible),
                      )
                    }
                    aria-label={
                      group.visible
                        ? `Hide ${group.name}`
                        : `Show ${group.name}`
                    }
                  >
                    {group.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                  </button>
                </div>
              );
            })}
        </Section>

        <Section id="fixtures" title="Fixtures">
          {project.fixtures
            .filter((fixture) => matches(fixture.name))
            .map((fixture) => {
              const selected =
                selectedIds.includes(fixture.id) &&
                selectionKind !== "stage-object";
              return (
                <button
                  key={fixture.id}
                  type="button"
                  className={`flex h-6 w-full items-center justify-between px-3 text-left text-[11px] ${
                    selected
                      ? "bg-amber-500/15 text-amber-200"
                      : "text-zinc-300 hover:bg-zinc-800/70"
                  }`}
                  onClick={(event) => selectFixture(fixture.id, event.shiftKey)}
                >
                  <span className="truncate">{fixture.name}</span>
                  <span className="ml-2 shrink-0 text-[10px] text-zinc-500">
                    {fixtureTypeLabel(fixture.type)}
                  </span>
                </button>
              );
            })}
        </Section>
      </div>
    </div>
  );
}
