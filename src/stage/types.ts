import type { Vec3 } from "@/core/math";

export type StageObjectKind =
  | "deck"
  | "led-wall"
  | "side-screen"
  | "dj-platform"
  | "tower"
  | "truss"
  | "ground-element"
  | "pa-wing"
  | "floor"
  | "wall"
  | "ceiling"
  | "pillar"
  | "prop";

export interface StageObject {
  id: string;
  name: string;
  kind: StageObjectKind;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  size: Vec3;
  visible: boolean;
}

export interface Stage {
  id: string;
  name: string;
  templateId: string;
  objects: StageObject[];
}
