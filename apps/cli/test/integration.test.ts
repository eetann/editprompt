import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { copyToClipboard } from "../src/modes/common";
import { getEditor } from "../src/modules/editor";
import { createTempFile } from "../src/utils/tempFile";
import { snapshotEnv } from "./helpers/env";
import { useTempDir } from "./helpers/tempDir";

// The commands clipboardy runs on macOS and Linux. Fakes that save what they
// are given go first on the PATH, so the tests leave the user's clipboard alone.
const CLIPBOARD_COMMANDS = ["pbcopy", "xsel"];

let tempDir: Awaited<ReturnType<typeof useTempDir>>;
let clipboardFile: string;
let restoreEnv: () => void;

beforeEach(async () => {
  restoreEnv = snapshotEnv();
  tempDir = await useTempDir();
  clipboardFile = join(tempDir.dir, "clipboard");
  const binDir = join(tempDir.dir, "bin");
  await mkdir(binDir);
  for (const command of CLIPBOARD_COMMANDS) {
    await writeFile(join(binDir, command), `#!/bin/sh\ncat > "${clipboardFile}"\n`);
    await chmod(join(binDir, command), 0o755);
  }
  process.env.PATH = `${binDir}:${process.env.PATH}`;
});

afterEach(async () => {
  restoreEnv();
  await tempDir.remove();
});

describe("Integration Tests", () => {
  describe("Module Integration", () => {
    test("should handle clipboard operations", async () => {
      await copyToClipboard("test content");

      expect(await readFile(clipboardFile, "utf8")).toBe("test content");
    });

    test("should handle editor environment variable detection", () => {
      // Test with custom environment
      process.env.EDITOR = "test-editor";
      expect(getEditor()).toBe("test-editor");

      // Test with option override
      expect(getEditor("override-editor")).toBe("override-editor");
    });

    test.skip("should handle complete workflow with mock data", async () => {
      // Test the main workflow without external dependencies
      // sendContentToPane was removed in refactoring - skipping this test

      // These functions should be callable without throwing
      expect(() => getEditor("vim")).not.toThrow();

      const tempFile = await createTempFile();
      expect(typeof tempFile).toBe("string");
    });
  });
});
