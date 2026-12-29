import type {
  GeneratedLightingShow,
  LightingEffect,
} from "@/lighting/show/types";
import type { Fixture } from "@/lighting/types";

export interface CompiledEffect {
  effect: LightingEffect;
  ordered: Fixture[];
  indexById: Map<string, number>;
  startSeconds: number;
  endSeconds: number;
}

export interface CompiledShow {
  fixtures: readonly Fixture[];
  fixtureById: Map<string, Fixture>;
  drivenIds: Set<string>;
  orderedByEffect: Map<string, Fixture[]>;
  effectsByStart: CompiledEffect[];
  effectsByFixture: Map<string, CompiledEffect[]>;
}

function fixtureOrder(fixtures: readonly Fixture[], fixtureIds: string[]): Fixture[] {
  const selected = new Set(fixtureIds);
  return fixtures
    .filter((fixture) => selected.has(fixture.id))
    .sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z);
}

function fixturesKey(fixtures: readonly Fixture[]): string {
  return fixtures
    .map(
      (fixture) =>
        `${fixture.id}:${fixture.position.x}:${fixture.position.z}:${fixture.type}`,
    )
    .join("|");
}

const compiledCache = new WeakMap<
  GeneratedLightingShow,
  { key: string; compiled: CompiledShow }
>();

export function compileShow(
  show: GeneratedLightingShow,
  fixtures: readonly Fixture[],
): CompiledShow {
  const key = `${show.schemaVersion}:${show.effects.length}:${fixturesKey(fixtures)}`;
  const cached = compiledCache.get(show);
  if (cached && cached.key === key) {
    return cached.compiled;
  }

  const fixtureById = new Map(fixtures.map((fixture) => [fixture.id, fixture]));
  const drivenIds = new Set<string>();
  const orderedByEffect = new Map<string, Fixture[]>();
  const effectsByStart: CompiledEffect[] = [];
  const effectsByFixture = new Map<string, CompiledEffect[]>();

  for (const fixture of fixtures) {
    effectsByFixture.set(fixture.id, []);
  }

  for (const effect of show.effects) {
    const ordered = fixtureOrder(fixtures, effect.fixtureIds);
    orderedByEffect.set(effect.id, ordered);
    const compiled: CompiledEffect = {
      effect,
      ordered,
      indexById: new Map(ordered.map((fixture, index) => [fixture.id, index])),
      startSeconds: effect.startSeconds,
      endSeconds: effect.startSeconds + effect.durationSeconds,
    };
    effectsByStart.push(compiled);
    for (const fixture of ordered) {
      drivenIds.add(fixture.id);
      effectsByFixture.get(fixture.id)?.push(compiled);
    }
  }

  effectsByStart.sort((a, b) => a.startSeconds - b.startSeconds);
  const compiled: CompiledShow = {
    fixtures,
    fixtureById,
    drivenIds,
    orderedByEffect,
    effectsByStart,
    effectsByFixture,
  };
  compiledCache.set(show, { key, compiled });
  return compiled;
}

export function activeCompiledEffects(
  compiled: CompiledShow,
  timeSeconds: number,
): CompiledEffect[] {
  const active: CompiledEffect[] = [];
  for (const entry of compiled.effectsByStart) {
    if (entry.startSeconds > timeSeconds) {
      break;
    }
    if (timeSeconds < entry.endSeconds) {
      active.push(entry);
    }
  }
  return active;
}

export function activeEffectsForFixture(
  compiled: CompiledShow,
  fixtureId: string,
  timeSeconds: number,
): CompiledEffect[] {
  const list = compiled.effectsByFixture.get(fixtureId) ?? [];
  return list.filter(
    (entry) => timeSeconds >= entry.startSeconds && timeSeconds < entry.endSeconds,
  );
}
