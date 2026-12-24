import { getDatabase, type AudioAssetRecord } from "@/storage/db";
import { StorageError, toErrorMessage } from "@/storage/errors";

export async function saveAudioAsset(record: AudioAssetRecord): Promise<void> {
  try {
    const db = getDatabase();
    const existing = await db.audioAssets.where("projectId").equals(record.projectId).toArray();
    await db.transaction("rw", db.audioAssets, async () => {
      await Promise.all(
        existing
          .filter((entry) => entry.id !== record.id)
          .map((entry) => db.audioAssets.delete(entry.id)),
      );
      await db.audioAssets.put(record);
    });
  } catch (error) {
    throw new StorageError("write-failed", toErrorMessage(error), { cause: error });
  }
}

export async function loadAudioAsset(assetId: string): Promise<AudioAssetRecord | null> {
  try {
    return (await getDatabase().audioAssets.get(assetId)) ?? null;
  } catch (error) {
    throw new StorageError("unavailable", toErrorMessage(error), { cause: error });
  }
}

export async function loadProjectAudio(projectId: string): Promise<AudioAssetRecord | null> {
  try {
    const records = await getDatabase().audioAssets.where("projectId").equals(projectId).toArray();
    return records[0] ?? null;
  } catch (error) {
    throw new StorageError("unavailable", toErrorMessage(error), { cause: error });
  }
}

export async function deleteProjectAudio(projectId: string): Promise<void> {
  try {
    const db = getDatabase();
    const records = await db.audioAssets.where("projectId").equals(projectId).toArray();
    await Promise.all(records.map((record) => db.audioAssets.delete(record.id)));
  } catch (error) {
    throw new StorageError("write-failed", toErrorMessage(error), { cause: error });
  }
}
