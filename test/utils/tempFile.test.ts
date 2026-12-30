import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { createTempFile } from "../../src/utils/tempFile";
import { snapshotEnv } from "../helpers/env";
import { useTempDir } from "../helpers/tempDir";

let restoreEnv: () => void;
let tempDir: Awaited<ReturnType<typeof useTempDir>>;

beforeEach(async () => {
  restoreEnv = snapshotEnv();
  tempDir = await useTempDir();
});

afterEach(async () => {
  restoreEnv();
  await tempDir.remove();
});

describe("TempFile Utility", () => {
  describe("createTempFile", () => {
    test("should handle basic functionality", async () => {
      const result = await createTempFile();

      expect(dirname(result)).toBe(join(tempDir.dir, "editprompt-prompts"));
      expect(basename(result)).toMatch(/^\.editprompt-\d{14}-[0-9a-f]{8}\.md$/);
      expect(await readFile(result, "utf-8")).toBe("");
    });

    test("should create a unique path for each call", async () => {
      const firstPath = await createTempFile();
      const secondPath = await createTempFile();

      expect(firstPath).not.toBe(secondPath);
    });
  });
});
