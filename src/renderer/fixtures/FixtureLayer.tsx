"use client";

import { useProjectStore } from "@/state/projectStore";
import { FixtureNode } from "@/renderer/fixtures/FixtureNode";
import type { Fixture } from "@/lighting/types";

const EMPTY_FIXTURES: Fixture[] = [];

export function FixtureLayer() {
  const fixtures = useProjectStore((state) => state.project?.fixtures ?? EMPTY_FIXTURES);

  return (
    <group>
      {fixtures.map((fixture) => (
        <FixtureNode key={fixture.id} fixtureId={fixture.id} />
      ))}
    </group>
  );
}
