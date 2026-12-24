import { degreesToRadians } from "@/core/math";
import type { StageObject } from "@/stage/types";
import * as THREE from "three";

export interface BeamHit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

const localOrigin = new THREE.Vector3();
const localDir = new THREE.Vector3();
const inverseRotation = new THREE.Quaternion();
const objectRotation = new THREE.Quaternion();
const objectEuler = new THREE.Euler();
const hitNormal = new THREE.Vector3();
const scratchHit: BeamHit = {
  point: new THREE.Vector3(),
  normal: new THREE.Vector3(),
  distance: 0,
};

function intersectLocalBox(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  halfX: number,
  halfY: number,
  halfZ: number,
): { distance: number; normal: THREE.Vector3 } | null {
  let tMin = 0;
  let tMax = Number.POSITIVE_INFINITY;
  let hitAxis = 0;
  let hitSign = 1;

  const axes: Array<[number, number, number]> = [
    [origin.x, direction.x, halfX],
    [origin.y, direction.y, halfY],
    [origin.z, direction.z, halfZ],
  ];

  for (let axis = 0; axis < 3; axis += 1) {
    const [originAxis, directionAxis, half] = axes[axis];
    if (Math.abs(directionAxis) < 1e-8) {
      if (originAxis < -half || originAxis > half) {
        return null;
      }
      continue;
    }

    let t1 = (-half - originAxis) / directionAxis;
    let t2 = (half - originAxis) / directionAxis;
    let sign = -1;
    if (t1 > t2) {
      const swap = t1;
      t1 = t2;
      t2 = swap;
      sign = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = axis;
      hitSign = sign;
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }

  if (tMin <= 1e-4) {
    return null;
  }

  hitNormal.set(0, 0, 0);
  hitNormal.setComponent(hitAxis, hitSign);
  return { distance: tMin, normal: hitNormal };
}

export function findBeamHit(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDistance: number,
  objects: readonly StageObject[],
  floorY: number | null,
  target: BeamHit = scratchHit,
): BeamHit | null {
  let bestDistance = maxDistance;
  let found = false;

  for (const object of objects) {
    if (!object.visible) {
      continue;
    }

    const halfX = Math.abs(object.size.x * object.scale.x) * 0.5;
    const halfY = Math.abs(object.size.y * object.scale.y) * 0.5;
    const halfZ = Math.abs(object.size.z * object.scale.z) * 0.5;
    if (halfX < 1e-4 || halfY < 1e-4 || halfZ < 1e-4) {
      continue;
    }

    objectEuler.set(
      degreesToRadians(object.rotation.x),
      degreesToRadians(object.rotation.y),
      degreesToRadians(object.rotation.z),
    );
    objectRotation.setFromEuler(objectEuler);
    inverseRotation.copy(objectRotation).invert();

    localOrigin.copy(origin).sub(
      localDir.set(object.position.x, object.position.y, object.position.z),
    );
    localOrigin.applyQuaternion(inverseRotation);
    localDir.copy(direction).applyQuaternion(inverseRotation);

    const hit = intersectLocalBox(localOrigin, localDir, halfX, halfY, halfZ);
    if (!hit || hit.distance < 0.7 || hit.distance >= bestDistance) {
      continue;
    }

    bestDistance = hit.distance;
    target.distance = hit.distance;
    target.point.copy(origin).addScaledVector(direction, hit.distance);
    target.normal.copy(hit.normal).applyQuaternion(objectRotation).normalize();
    found = true;
  }

  if (floorY !== null && Math.abs(direction.y) > 1e-5) {
    const floorDistance = (floorY - origin.y) / direction.y;
    if (floorDistance > 1e-4 && floorDistance < bestDistance) {
      bestDistance = floorDistance;
      target.distance = floorDistance;
      target.point.copy(origin).addScaledVector(direction, floorDistance);
      target.normal.set(0, direction.y > 0 ? -1 : 1, 0);
      found = true;
    }
  }

  return found ? target : null;
}
