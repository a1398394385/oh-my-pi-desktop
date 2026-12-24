// Run: OMP_PROFILE=omp-desktop-test bun test scripts/incoming-files.test.ts
import "./dom-stub";
import { beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addIncomingFiles, addIncomingPaths } from "../ui-src/lib/incoming-files";
import { useAppStore } from "../ui-src/store";
import { initI18n } from "../ui-src/i18n";
import { generateFileMentionMessages } from "../node_modules/@oh-my-pi/pi-coding-agent/src/utils/file-mentions.ts";

await initI18n("zh-CN");

const emptyZip = Uint8Array.from([
  0x50, 0x4b, 0x05, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
]);

beforeEach(() => {
  useAppStore.setState({ pendingFiles: [], fileSeq: 0, toastMsg: "", toastErr: false });
});

describe("addIncomingFiles", () => {
  test("a pathless zip keeps its chip but only carries the base binary placeholder", async () => {
    const file = new File([emptyZip], "diagnostics.zip", { type: "application/zip" });
    await addIncomingFiles([file]);
    const files = useAppStore.getState().pendingFiles;
    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({ kind: "text", name: "diagnostics.zip" });
    expect(files[0].data).toBe(`(skipped auto-read: binary file, ${emptyZip.byteLength} bytes)`);
  });

  test("plain text remains an inline attachment", async () => {
    await addIncomingFiles([new File(["const answer = 42;\n"], "answer.ts", { type: "text/plain" })]);
    expect(useAppStore.getState().pendingFiles).toHaveLength(1);
    expect(useAppStore.getState().pendingFiles[0]).toMatchObject({
      kind: "text",
      name: "answer.ts",
      data: "const answer = 42;\n",
    });
  });
});

test("a native zip path reaches the base without reading archive bytes", async () => {
  const dir = await mkdtemp(join(tmpdir(), "omp-incoming-files-"));
  const zipPath = join(dir, "diagnostics.zip");
  try {
    await Bun.write(zipPath, emptyZip);
    addIncomingPaths([zipPath]);
    const attachment = useAppStore.getState().pendingFiles[0];
    expect(attachment).toMatchObject({ kind: "path", path: zipPath, name: "diagnostics.zip" });
    const messages = await generateFileMentionMessages([zipPath], dir);
    expect(messages).toHaveLength(1);
    expect(messages[0].files[0]).toMatchObject({ path: zipPath, skippedReason: "binary", byteSize: emptyZip.byteLength });
    expect(messages[0].files[0].content).toBe("(skipped auto-read: binary file, 22B)");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
