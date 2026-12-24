import { vec3, type Vec3 } from "@/core/math";
import {
  EDM_MAINSTAGE_TEMPLATE_ID,
  createEdmMainstage,
} from "@/stage/edmMainstage";
import type { Stage } from "@/stage/types";
import {
  WAREHOUSE_HALL_DEPTH,
  WAREHOUSE_HALL_HEIGHT,
  WAREHOUSE_HALL_WIDTH,
  WAREHOUSE_RAVE_TEMPLATE_ID,
  createWarehouseRave,
} from "@/stage/warehouseRave";

export interface SceneEnvironment {
  indoor: boolean;
  background: string;
  fogColor: string;
  fogDensity: number;
  hazeMin: Vec3;
  hazeMax: Vec3;
  hazeDensity: number;
  groundSize: number;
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
  slot: 1 | 2;
  name: string;
  label: string;
  description: string;
  defaultProjectName: string;
  environment: SceneEnvironment;
  camera: TemplateCamera;
}

export const TEMPLATE_1_ID = EDM_MAINSTAGE_TEMPLATE_ID;
export const TEMPLATE_2_ID = WAREHOUSE_RAVE_TEMPLATE_ID;

export const STAGE_TEMPLATES: readonly StageTemplateDefinition[] = [
  {
    id: TEMPLATE_1_ID,
    slot: 1,
    name: "EDM Mainstage",
    label: "Template 1",
    description:
      "The original outdoor festival mainstage with LED walls, roof trusses, and the 52-fixture rig.",
    defaultProjectName: "Mainstage Show",
    environment: {
      indoor: false,
      background: "#07090e",
      fogColor: "#121820",
      fogDensity: 0.016,
      hazeMin: vec3(-24, 0.05, -20),
      hazeMax: vec3(24, 19.5, 12),
      hazeDensity: 0.12,
      groundSize: 120,
    },
    camera: {
      position: vec3(0, 11.5, -42),
      target: vec3(0, 7.2, 0),
      maxDistance: 90,
      front: vec3(0, 9, -40),
      side: vec3(42, 12, 0),
      top: vec3(0, 48, 0.01),
      topTarget: vec3(0, 7.2, 0),
    },
  },
  {
    id: TEMPLATE_2_ID,
    slot: 2,
    name: "Underground Warehouse Rave",
    label: "Template 2",
    description:
      "A full industrial hall: concrete pillars, steel roof, loading bay, DJ island, flown PA, and lighting through the room.",
    defaultProjectName: "Warehouse Rave",
    environment: {
      indoor: true,
      background: "#050608",
      fogColor: "#14110e",
      fogDensity: 0.022,
      hazeMin: vec3(
        -WAREHOUSE_HALL_WIDTH / 2 + 1.2,
        0.08,
        -WAREHOUSE_HALL_DEPTH / 2 + 1.4,
      ),
      hazeMax: vec3(
        WAREHOUSE_HALL_WIDTH / 2 - 1.2,
        WAREHOUSE_HALL_HEIGHT - 0.4,
        WAREHOUSE_HALL_DEPTH / 2 - 1.4,
      ),
      hazeDensity: 0.16,
      groundSize: 160,
    },
    camera: {
      position: vec3(0, 6.4, -24),
      target: vec3(0, 3.4, 16),
      maxDistance: 150,
      front: vec3(0, 5.8, -26),
      side: vec3(-11.2, 7.6, -14),
      top: vec3(0, 13.1, -22),
      topTarget: vec3(0, 1.2, 10),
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
  return createEdmMainstage();
}

export function isKnownTemplateId(templateId: string): boolean {
  return STAGE_TEMPLATES.some((template) => template.id === templateId);
}
