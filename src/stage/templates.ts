import { vec3, type Vec3 } from "@/core/math";
import {
  EDM_MAINSTAGE_TEMPLATE_ID,
  createEdmMainstage,
} from "@/stage/edmMainstage";
import {
  ROTTERDAM_DOCK_TEMPLATE_ID,
  createRotterdamDock,
} from "@/stage/rotterdamDock";
import type { Stage } from "@/stage/types";
import {
  WAREHOUSE_RAVE_TEMPLATE_ID,
  createWarehouseRave,
} from "@/stage/warehouseRave";

export interface SceneEnvironment {
  indoor: boolean;
  background: string;
  groundSize: number;
  ceilingY?: number;
  shadowSpan?: number;
}

export interface TemplateCamera {
  position: Vec3;
  target: Vec3;
  maxDistance: number;
  front: Vec3;
  side: Vec3;
  top: Vec3;
  topTarget: Vec3;
}

export interface StageTemplateDefinition {
  id: string;
  slot: 1 | 2 | 3;
  name: string;
  label: string;
  description: string;
  defaultProjectName: string;
  environment: SceneEnvironment;
  camera: TemplateCamera;
}

export const TEMPLATE_1_ID = EDM_MAINSTAGE_TEMPLATE_ID;
export const TEMPLATE_2_ID = WAREHOUSE_RAVE_TEMPLATE_ID;
export const TEMPLATE_3_ID = ROTTERDAM_DOCK_TEMPLATE_ID;

export const STAGE_TEMPLATES: readonly StageTemplateDefinition[] = [
  {
    id: TEMPLATE_1_ID,
    slot: 1,
    name: "EDM Mainstage",
    label: "Template 1",
    description:
      "An outdoor festival mainstage with a raised deck, crowd-control barriers, dancefloor lighting, and delay towers.",
    defaultProjectName: "Mainstage Show",
    environment: {
      indoor: false,
      background: "#07090e",
      groundSize: 120,
    },
    camera: {
      position: vec3(0, 12.4, -48),
      target: vec3(0, 5.4, -8),
      maxDistance: 110,
      front: vec3(0, 9.4, -50),
      side: vec3(46, 13, -8),
      top: vec3(0, 52, -8),
      topTarget: vec3(0, 4.2, -10),
    },
  },
  {
    id: TEMPLATE_2_ID,
    slot: 2,
    name: "Underground Warehouse Rave",
    label: "Template 2",
    description:
      "A full industrial hall: concrete pillars, steel roof, loading bay, raised DJ stage, crowd-control barriers, flown PA, and lighting through the room.",
    defaultProjectName: "Warehouse Rave",
    environment: {
      indoor: true,
      background: "#050608",
      groundSize: 160,
    },
    camera: {
      position: vec3(0, 6.8, -22),
      target: vec3(0, 3.6, 12),
      maxDistance: 150,
      front: vec3(0, 6.2, -26),
      side: vec3(-12.4, 8.2, -10),
      top: vec3(0, 13.1, -18),
      topTarget: vec3(0, 1.4, 6),
    },
  },
  {
    id: TEMPLATE_3_ID,
    slot: 3,
    name: "Rotterdam Dock Hall",
    label: "Template 3",
    description:
      "A high-ceiling Rotterdam dock hall: steel columns, open roof trusses, flown line arrays, vertical LED tubes, and lighting through the crowd.",
    defaultProjectName: "Rotterdam Dock Hall",
    environment: {
      indoor: true,
      background: "#031016",
      groundSize: 200,
      ceilingY: 23.2,
      shadowSpan: 52,
    },
    camera: {
      position: vec3(0, 9.4, -34),
      target: vec3(0, 7.2, 10),
      maxDistance: 190,
      front: vec3(0, 9.2, -38),
      side: vec3(-28, 12.2, -12),
      top: vec3(0, 20.4, -16),
      topTarget: vec3(0, 2.2, 4),
    },
  },
];

export const DEFAULT_CREATE_TEMPLATE_ID = TEMPLATE_2_ID;

export function getStageTemplate(templateId: string): StageTemplateDefinition {
  return (
    STAGE_TEMPLATES.find((template) => template.id === templateId) ??
    STAGE_TEMPLATES[0]!
  );
}

export function createStageFromTemplate(templateId: string): Stage {
  if (templateId === WAREHOUSE_RAVE_TEMPLATE_ID) {
    return createWarehouseRave();
  }
  if (templateId === ROTTERDAM_DOCK_TEMPLATE_ID) {
    return createRotterdamDock();
  }
  return createEdmMainstage();
}

export function isKnownTemplateId(templateId: string): boolean {
  return STAGE_TEMPLATES.some((template) => template.id === templateId);
}
