"use client";

import { clamp01 } from "@/core/math";
import {
  setFixtureGroup,
  setFixtureName,
  setFixtureState,
  setFixtureTransform,
  setStageObjectName,
  setStageObjectTransform,
} from "@/core/project/mutations";
import { fixtureTypeLabel, getProfileById } from "@/lighting/profiles";
import { useProjectStore } from "@/state/projectStore";
import { useSelectionStore } from "@/state/selectionStore";
import { NumberField } from "@/ui/shared/NumberField";
import { Vec3Fields } from "@/ui/shared/Vec3Fields";

export function InspectorPanel() {
  const project = useProjectStore((state) => state.project);
  const apply = useProjectStore((state) => state.apply);
  const kind = useSelectionStore((state) => state.kind);
  const ids = useSelectionStore((state) => state.ids);
  const primaryId = useSelectionStore((state) => state.primaryId);

  if (!project) {
    return <EmptyInspector message="No project loaded." />;
  }

  if (!kind || !primaryId) {
    return <EmptyInspector message="Select a fixture, group, or stage object." />;
  }

  if (kind === "stage-object") {
    const object = project.stage.objects.find((entry) => entry.id === primaryId);
    if (!object) {
      return <EmptyInspector message="Selected stage object is missing." />;
    }

    return (
      <div className="space-y-3 p-2">
        <Header title={object.name} subtitle={object.kind} />
        <label className="block space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            Name
          </span>
          <input
            value={object.name}
            onChange={(event) =>
              apply((current) => setStageObjectName(current, object.id, event.target.value))
            }
            className="h-6 w-full rounded-sm border border-zinc-700 bg-[#101318] px-2 text-[11px] outline-none"
          />
        </label>
        <Vec3Fields
          label="Position"
          value={object.position}
          onChange={(position) =>
            apply((current) =>
              setStageObjectTransform(current, object.id, position, object.rotation, object.scale),
            )
          }
        />
        <Vec3Fields
          label="Rotation"
          value={object.rotation}
          step={1}
          onChange={(rotation) =>
            apply((current) =>
              setStageObjectTransform(current, object.id, object.position, rotation, object.scale),
            )
          }
        />
        <Vec3Fields
          label="Scale"
          value={object.scale}
          onChange={(scale) =>
            apply((current) =>
              setStageObjectTransform(current, object.id, object.position, object.rotation, scale),
            )
          }
        />
      </div>
    );
  }

  const fixtureId = kind === "fixture" ? primaryId : ids[0];
  const fixture = project.fixtures.find((entry) => entry.id === fixtureId);
  if (!fixture) {
    return <EmptyInspector message="Selected fixture is missing." />;
  }

  const profile = getProfileById(project.profiles, fixture.profileId);
  const group = project.groups.find((entry) => entry.id === fixture.groupId);

  return (
    <div className="space-y-3 overflow-auto p-2">
      <Header
        title={kind === "group" ? `${ids.length} fixtures selected` : fixture.name}
        subtitle={fixtureTypeLabel(fixture.type)}
      />

      {kind === "fixture" && ids.length > 1 ? (
        <p className="text-[11px] text-zinc-500">
          Editing the primary fixture. Group assignment applies to the whole selection.
        </p>
      ) : null}

      <label className="block space-y-1">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
          Name
        </span>
        <input
          value={fixture.name}
          onChange={(event) =>
            apply((current) => setFixtureName(current, fixture.id, event.target.value))
          }
          className="h-6 w-full rounded-sm border border-zinc-700 bg-[#101318] px-2 text-[11px] outline-none"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
          Group
        </span>
        <select
          value={fixture.groupId ?? ""}
          onChange={(event) =>
            apply((current) =>
              setFixtureGroup(
                current,
                kind === "group" || ids.length > 1 ? ids : [fixture.id],
                event.target.value || null,
              ),
            )
          }
          className="h-6 w-full rounded-sm border border-zinc-700 bg-[#101318] px-1 text-[11px] outline-none"
        >
          <option value="">Ungrouped</option>
          {project.groups.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>

      <Vec3Fields
        label="Position"
        value={fixture.position}
        onChange={(position) =>
          apply((current) =>
            setFixtureTransform(current, fixture.id, position, fixture.rotation),
          )
        }
      />
      <Vec3Fields
        label="Rotation"
        value={fixture.rotation}
        step={1}
        onChange={(rotation) =>
          apply((current) =>
            setFixtureTransform(current, fixture.id, fixture.position, rotation),
          )
        }
      />

      {profile?.hasPanTilt ? (
        <div className="grid grid-cols-2 gap-1">
          <NumberField
            label="P"
            value={fixture.state.pan}
            step={1}
            onChange={(pan) =>
              apply((current) => setFixtureState(current, fixture.id, { pan }))
            }
          />
          <NumberField
            label="T"
            value={fixture.state.tilt}
            step={1}
            onChange={(tilt) =>
              apply((current) => setFixtureState(current, fixture.id, { tilt }))
            }
          />
        </div>
      ) : null}

      <NumberField
        label="D"
        value={fixture.state.dimmer}
        step={0.01}
        min={0}
        max={1}
        onChange={(dimmer) =>
          apply((current) =>
            setFixtureState(current, fixture.id, { dimmer: clamp01(dimmer) }),
          )
        }
      />

      <div className="space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
          Color
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(["r", "g", "b"] as const).map((channel) => (
            <NumberField
              key={channel}
              label={channel.toUpperCase()}
              value={fixture.state.color[channel]}
              step={0.01}
              min={0}
              max={1}
              onChange={(value) =>
                apply((current) =>
                  setFixtureState(current, fixture.id, {
                    color: { ...fixture.state.color, [channel]: clamp01(value) },
                  }),
                )
              }
            />
          ))}
        </div>
      </div>

      <div className="rounded-sm border border-zinc-800 bg-[#101318] p-2 text-[11px] text-zinc-400">
        <div>Profile: {profile?.name ?? fixture.profileId}</div>
        <div>Group: {group?.name ?? "Ungrouped"}</div>
        <div>ID: {fixture.id}</div>
      </div>
    </div>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <div className="text-xs font-semibold text-zinc-100">{title}</div>
      <div className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">{subtitle}</div>
    </div>
  );
}

function EmptyInspector({ message }: { message: string }) {
  return <div className="p-3 text-[11px] leading-5 text-zinc-500">{message}</div>;
}
