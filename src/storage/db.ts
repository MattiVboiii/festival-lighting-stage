import Dexie, { type EntityTable } from "dexie";
import type { SerializedProject } from "@/core/project/types";

export interface ProjectRecord {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  fixtureCount: number;
  payload: SerializedProject;
}

export interface AudioAssetRecord {
  id: string;
  projectId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  blob: Blob;
}

export class FestivalLightingDatabase extends Dexie {
  projects!: EntityTable<ProjectRecord, "id">;
  audioAssets!: EntityTable<AudioAssetRecord, "id">;

  constructor(name = "festival-lighting-studio") {
    super(name);

    this.version(1).stores({
      projects: "id, name, updatedAt",
    });

    this.version(2).stores({
      projects: "id, name, updatedAt",
      audioAssets: "id, projectId",
    });
  }
}

let database: FestivalLightingDatabase | null = null;

export function getDatabase(): FestivalLightingDatabase {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is not available in this environment.");
  }

  if (!database) {
    database = new FestivalLightingDatabase();
  }

  return database;
}

export function resetDatabaseForTests(name?: string): FestivalLightingDatabase {
  database = new FestivalLightingDatabase(name);
  return database;
}
