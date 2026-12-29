import { vec3, type Vec3 } from "@/core/math";
import { EDM_MAINSTAGE_TEMPLATE_ID } from "@/stage/edmMainstage";
import {
  ROTTERDAM_DOCK_TEMPLATE_ID,
  ROTTERDAM_STAGE_TOP,
  ROTTERDAM_STAGE_Z,
} from "@/stage/rotterdamDock";
import {
  WAREHOUSE_BOOTH_Z,
  WAREHOUSE_RAVE_TEMPLATE_ID,
  WAREHOUSE_STAGE_TOP,
} from "@/stage/warehouseRave";

export function boothAimTarget(templateId: string): Vec3 {
  if (templateId === WAREHOUSE_RAVE_TEMPLATE_ID) {
    return vec3(0, WAREHOUSE_STAGE_TOP + 1.05, WAREHOUSE_BOOTH_Z - 0.15);
  }
  if (templateId === ROTTERDAM_DOCK_TEMPLATE_ID) {
    return vec3(0, ROTTERDAM_STAGE_TOP + 1.15, ROTTERDAM_STAGE_Z - 2.6);
  }
  if (templateId === EDM_MAINSTAGE_TEMPLATE_ID) {
    return vec3(0, 3.05, 1.7);
  }
  return vec3(0, 3.05, 1.7);
}
