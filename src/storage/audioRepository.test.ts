import { beforeEach, describe, expect, it } from "vitest";
import { createAndSaveProject, deleteProject } from "@/storage/projectRepository";
import { resetDatabaseForTests } from "@/storage/db";
import { loadProjectAudio, saveAudioAsset } from "@/storage/audioRepository";
import { encodeWavPcm16 } from "@/audio/wav";
import { createClickTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";

describe("audio asset repository", () => {
  beforeEach(async () => {
    const db = resetDatabaseForTests(`fls-audio-${crypto.randomUUID()}`);
    await db.open();
  });

  it("stores and reloads a local audio blob without object URLs", async () => {
    const project = await createAndSaveProject("Audio Persist");
    const wav = encodeWavPcm16(createClickTrack({ durationSeconds: 1 }), TEST_SAMPLE_RATE);
    const blob = new Blob([wav], { type: "audio/wav" });

    await saveAudioAsset({
      id: "audio_test",
      projectId: project.id,
      fileName: "click.wav",
      mimeType: "audio/wav",
      byteSize: blob.size,
      blob,
    });

    const loaded = await loadProjectAudio(project.id);
    expect(loaded?.fileName).toBe("click.wav");
    expect(loaded?.blob.size).toBe(blob.size);

    await deleteProject(project.id);
    expect(await loadProjectAudio(project.id)).toBeNull();
  });
});
