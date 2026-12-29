"use client";

import { getProfileById } from "@/lighting/profiles";
import type { FixtureProfile, FixtureType } from "@/lighting/types";
import { toEulerRadians, toTuple } from "@/renderer/coords";
import { LaserFixture } from "@/renderer/fixtures/LaserFixture";
import { MovingHeadFixture } from "@/renderer/fixtures/MovingHeadFixture";
import { StaticFixture } from "@/renderer/fixtures/StaticFixture";
import { registerSceneObject } from "@/renderer/objectRegistry";
import { useProjectStore } from "@/state/projectStore";
import { useSelectionStore } from "@/state/selectionStore";
import { useViewportStore } from "@/state/viewportStore";
import { memo, useCallback, useEffect, useRef } from "react";
import type { Group } from "three";

const EMPTY_PROFILES: FixtureProfile[] = [];

function isMovingHead(type: FixtureType): boolean {
  return (
    type === "moving-head-beam" ||
    type === "moving-head-spot" ||
    type === "moving-head-wash"
  );
}

interface FixtureNodeProps {
  fixtureId: string;
}

function FixtureNodeComponent({ fixtureId }: FixtureNodeProps) {
  const fixture = useProjectStore((state) =>
    state.project?.fixtures.find((entry) => entry.id === fixtureId),
  );
  const profile = useProjectStore((state) =>
    fixture
      ? getProfileById(
          state.project?.profiles ?? EMPTY_PROFILES,
          fixture.profileId,
        )
      : undefined,
  );
  const visible = useProjectStore((state) => {
    if (!fixture || !state.project) {
      return false;
    }
    if (fixture.groupId === null) {
      return true;
    }
    return (
      state.project.groups.find((group) => group.id === fixture.groupId)
        ?.visible ?? true
    );
  });
  const selected = useSelectionStore((state) => state.ids.includes(fixtureId));
  const selectFixture = useSelectionStore((state) => state.selectFixture);
  const showBeams = useViewportStore((state) => state.showBeams);

  const groupRef = useRef<Group>(null);

  useEffect(() => {
    registerSceneObject(fixtureId, groupRef.current);
    return () => registerSceneObject(fixtureId, null);
  }, [fixtureId, fixture, visible]);

  const handleClick = useCallback(
    (event: { stopPropagation: () => void; nativeEvent: MouseEvent }) => {
      event.stopPropagation();
      selectFixture(fixtureId, event.nativeEvent.shiftKey);
    },
    [fixtureId, selectFixture],
  );

  if (!fixture || !profile || !visible) {
    return null;
  }

  return (
    <group
      ref={groupRef}
      position={toTuple(fixture.position)}
      rotation={toEulerRadians(fixture.rotation)}
      onClick={handleClick}
    >
      {isMovingHead(fixture.type) ? (
        <MovingHeadFixture
          fixture={fixture}
          profile={profile}
          showBeam={showBeams}
        />
      ) : fixture.type === "laser" ? (
        <LaserFixture fixture={fixture} />
      ) : (
        <StaticFixture
          fixture={fixture}
          profile={profile}
          showBeam={showBeams}
        />
      )}
      <mesh>
        <boxGeometry
          args={
            fixture.type === "led-strip"
              ? [7.35, 0.42, 0.42]
              : [0.85, 0.85, 0.85]
          }
        />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected ? (
        <mesh>
          <boxGeometry
            args={
              fixture.type === "led-strip"
                ? [7.35, 0.38, 0.38]
                : [0.7, 0.7, 0.7]
            }
          />
          <meshBasicMaterial color="#f0c36a" wireframe />
        </mesh>
      ) : null}
    </group>
  );
}

export const FixtureNode = memo(FixtureNodeComponent);
