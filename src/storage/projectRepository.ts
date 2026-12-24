import { nowIso } from "@/core/ids";
import { createLightingProject } from "@/core/project/createProject";
import {
  deserializeProject,
  serializeProject,
  toProjectSummary,
} from "@/core/project/serialize";
import type { LightingProject, ProjectSummary } from "@/core/project/types";
import { deleteProjectAudio } from "@/storage/audioRepository";
import { getDatabase, type ProjectRecord } from "@/storage/db";
import { StorageError, toErrorMessage } from "@/storage/errors";

function toRecord(project: LightingProject): ProjectRecord {
  return {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    fixtureCount: project.fixtures.length,
    payload: serializeProject(project),
  };
}

function parseRecord(record: ProjectRecord): LightingProject {
  const result = deserializeProject(record.payload);
  if (!result.ok) {
    throw new StorageError("corrupt", result.error);
  }
  return result.project;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  try {
    const records = await getDatabase().projects.orderBy("updatedAt").reverse().toArray();
    return records.map((record) => ({
      id: record.id,
      name: record.name,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      fixtureCount: record.fixtureCount,
    }));
  } catch (error) {
    throw new StorageError("unavailable", toErrorMessage(error), { cause: error });
  }
}

export async function loadProject(projectId: string): Promise<LightingProject> {
  try {
    const record = await getDatabase().projects.get(projectId);
    if (!record) {
      throw new StorageError("not-found", `Project "${projectId}" was not found.`);
    }
    return parseRecord(record);
  } catch (error) {
    if (error instanceof StorageError) {
      throw error;
    }
    throw new StorageError("unavailable", toErrorMessage(error), { cause: error });
  }
}

export async function saveProject(project: LightingProject): Promise<LightingProject> {
  const nextProject = { ...project, updatedAt: nowIso() };

  try {
    await getDatabase().projects.put(toRecord(nextProject));
    return nextProject;
  } catch (error) {
    throw new StorageError("write-failed", toErrorMessage(error), { cause: error });
  }
}

export async function createAndSaveProject(
  name: string,
  templateId?: string,
): Promise<LightingProject> {
  const project = createLightingProject(name, templateId);
  return saveProject(project);
}

export async function renameStoredProject(
  projectId: string,
  name: string,
): Promise<ProjectSummary> {
  const project = await loadProject(projectId);
  const nextName = name.trim();
  if (!nextName) {
    throw new StorageError("write-failed", "Project name cannot be empty.");
  }

  const saved = await saveProject({ ...project, name: nextName });
  return toProjectSummary(saved);
}

export async function deleteProject(projectId: string): Promise<void> {
  try {
    await getDatabase().projects.delete(projectId);
    await deleteProjectAudio(projectId);
  } catch (error) {
    throw new StorageError("write-failed", toErrorMessage(error), { cause: error });
  }
}
