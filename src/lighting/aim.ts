import {
  degreesToRadians,
  radiansToDegrees,
  type Vec3,
} from "@/core/math";
import type { Fixture } from "@/lighting/types";

export function aimMovingHeadAt(
  fixture: Pick<Fixture, "position" | "rotation">,
  target: Vec3,
): { pan: number; tilt: number } {
  const dx = target.x - fixture.position.x;
  const dy = target.y - fixture.position.y;
  const dz = target.z - fixture.position.z;
  const yaw = degreesToRadians(fixture.rotation.y);
  const cos = Math.cos(-yaw);
  const sin = Math.sin(-yaw);
  const localX = dx * cos + dz * sin;
  const localZ = -dx * sin + dz * cos;
  const horizontal = Math.hypot(localX, localZ);

  return {
    pan: radiansToDegrees(Math.atan2(localX, localZ)),
    tilt: radiansToDegrees(Math.atan2(-dy, Math.max(horizontal, 0.001))),
  };
}
