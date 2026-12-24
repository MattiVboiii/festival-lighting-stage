import { beforeEach, describe, expect, it } from "vitest";
import { resetDatabaseForTests } from "@/storage/db";
import {
  createAndSaveProject,
  deleteProject,
  listProjects,
  loadProject,
  renameStoredProject,
  saveProject,
} from "@/storage/projectRepository";
import { StorageError } from "@/storage/errors";

describe("project repository", () => {
  beforeEach(async () => {
    const db = resetDatabaseForTests(`fls-test-${crypto.randomUUID()}`);
    await db.open();
  });

  it("creates, lists, updates, and reloads a project", async () => {
    const created = await createAndSaveProject("Persistence Test");
    const listed = await listProjects();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.id).toBe(created.id);

    const loaded = await loadProject(created.id);
    expect(loaded.fixtures).toHaveLength(created.fixtures.length);

    const saved = await saveProject({ ...loaded, name: "Renamed In Place" });
    expect(saved.name).toBe("Renamed In Place");

    const renamed = await renameStoredProject(created.id, "Dashboard Rename");
    expect(renamed.name).toBe("Dashboard Rename");
  });

  it("deletes projects and reports missing records", async () => {
    const created = await createAndSaveProject("Delete Test");
    await deleteProject(created.id);
    expect(await listProjects()).toHaveLength(0);
    await expect(loadProject(created.id)).rejects.toBeInstanceOf(StorageError);
  });
});
