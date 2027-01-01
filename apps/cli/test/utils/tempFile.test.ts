import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdir, readdir, readFile, utimes, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { createTempFile, getPromptsDir, removeStalePromptFiles } from "../../src/utils/tempFile";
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

      expect(dirname(result)).toBe(join(getPromptsDir(), String(process.pid)));
      expect(basename(result)).toMatch(/^\.editprompt-\d{14}-[0-9a-f]{8}\.md$/);
      expect(await readFile(result, "utf-8")).toBe("");
    });

    test("should create a unique path for each call", async () => {
      const firstPath = await createTempFile();
      const secondPath = await createTempFile();

      expect(firstPath).not.toBe(secondPath);
    });
  });

  describe("getPromptsDir", () => {
    test("uses XDG_STATE_HOME, then ~/.local/state", () => {
      expect(getPromptsDir({ XDG_STATE_HOME: "/state" })).toBe("/state/editprompt/prompts");
      expect(getPromptsDir({})).toBe(join(homedir(), ".local/state/editprompt/prompts"));
    });
  });

  describe("removeStalePromptFiles", () => {
    const PROMPT = ".editprompt-20260101000000-0123abcd.md";

    /** A process ID that was in use a moment ago and no longer is. */
    async function exitedPid(): Promise<string> {
      const child = Bun.spawn(["true"]);
      await child.exited;
      return String(child.pid);
    }

    async function writePrompt(owner: string, ageInDays: number, name = PROMPT): Promise<void> {
      const dir = join(getPromptsDir(), owner);
      await mkdir(dir, { recursive: true });
      const time = new Date(Date.now() - ageInDays * 24 * 60 * 60 * 1000);
      await writeFile(join(dir, name), "draft");
      await utimes(join(dir, name), time, time);
    }

    test("should delete old files of an exited process when a new file is created", async () => {
      const owner = await exitedPid();
      await writePrompt(owner, 31);

      await createTempFile();

      expect(await readdir(getPromptsDir())).toEqual([String(process.pid)]);
    });

    test("should keep old files while their process is running", async () => {
      const owner = String(process.pid);
      await writePrompt(owner, 365);

      await removeStalePromptFiles();

      expect(await readdir(join(getPromptsDir(), owner))).toEqual([PROMPT]);
    });

    test("should keep recent files of an exited process", async () => {
      const owner = await exitedPid();
      await writePrompt(owner, 29);

      await removeStalePromptFiles();

      expect(await readdir(join(getPromptsDir(), owner))).toEqual([PROMPT]);
    });

    test("should keep files that editprompt did not create", async () => {
      const owner = await exitedPid();
      await writePrompt(owner, 365, "notes.md");
      await writePrompt("other", 365);

      await removeStalePromptFiles();

      expect(await readdir(join(getPromptsDir(), owner))).toEqual(["notes.md"]);
      expect(await readdir(join(getPromptsDir(), "other"))).toEqual([PROMPT]);
    });
  });
});
