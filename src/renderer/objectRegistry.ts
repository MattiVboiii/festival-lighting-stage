import type { Object3D } from "three";

const objects = new Map<string, Object3D>();

export function registerSceneObject(id: string, object: Object3D | null): void {
  if (object) {
    objects.set(id, object);
    return;
  }
  objects.delete(id);
}

export function getSceneObject(id: string): Object3D | undefined {
  return objects.get(id);
}

export function clearSceneObjects(): void {
  objects.clear();
}
