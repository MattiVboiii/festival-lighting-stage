import { vec3 } from "@/core/math";
import { PERSON_HEIGHT } from "@/lighting/fixtureScale";
import { blueprint, type StageBlueprint } from "@/stage/blueprint";

export { PERSON_HEIGHT };
export const CROWD_BARRIER_HEIGHT = 1.18;
export const CROWD_PIT_DEPTH = 3.2;

export function referencePerson(x: number, z: number): StageBlueprint {
  return blueprint(
    "Reference Person",
    "prop",
    vec3(x, PERSON_HEIGHT / 2, z),
    vec3(0.48, PERSON_HEIGHT, 0.32),
  );
}

export function festivalCrowdControl(options: {
  stageFrontZ: number;
  stageHalfWidth: number;
  stageRearZ: number;
  pitDepth?: number;
  personX: number;
  personZ: number;
}): StageBlueprint[] {
  const pitDepth = options.pitDepth ?? CROWD_PIT_DEPTH;
  const barrierY = CROWD_BARRIER_HEIGHT / 2;
  const frontZ = options.stageFrontZ - pitDepth;
  const frontWidth = options.stageHalfWidth * 2 + 2.4;
  const pitLength = pitDepth + 0.4;
  const pitCenterZ = options.stageFrontZ - pitLength / 2;
  const sideX = options.stageHalfWidth + 0.7;
  const returnLength = Math.max(4, options.stageRearZ - frontZ);

  return [
    blueprint(
      "Crowd Control Floor",
      "floor",
      vec3(0, 0.05, pitCenterZ),
      vec3(frontWidth + 0.8, 0.06, pitLength),
    ),
    blueprint(
      "Front Crowd Barrier",
      "ground-element",
      vec3(0, barrierY, frontZ),
      vec3(frontWidth, CROWD_BARRIER_HEIGHT, 0.16),
    ),
    blueprint(
      "Left Pit Barrier",
      "ground-element",
      vec3(-frontWidth / 2, barrierY, pitCenterZ),
      vec3(0.16, CROWD_BARRIER_HEIGHT, pitLength),
    ),
    blueprint(
      "Right Pit Barrier",
      "ground-element",
      vec3(frontWidth / 2, barrierY, pitCenterZ),
      vec3(0.16, CROWD_BARRIER_HEIGHT, pitLength),
    ),
    blueprint(
      "Left Stage Barrier",
      "ground-element",
      vec3(-sideX, barrierY, (options.stageRearZ + frontZ) / 2),
      vec3(0.16, CROWD_BARRIER_HEIGHT, returnLength),
    ),
    blueprint(
      "Right Stage Barrier",
      "ground-element",
      vec3(sideX, barrierY, (options.stageRearZ + frontZ) / 2),
      vec3(0.16, CROWD_BARRIER_HEIGHT, returnLength),
    ),
    referencePerson(options.personX, options.personZ),
  ];
}
