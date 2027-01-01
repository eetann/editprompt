import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import * as childProcess from "node:child_process";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  getEditor,
  launchEditor,
  openEditorAndGetContent,
  readFileContent,
} from "../../src/modules/editor";
import { snapshotEnv } from "../helpers/env";
import { useTempDir } from "../helpers/tempDir";

// A real executable standing in for the user's editor. It records its arguments
// and the EDITPROMPT variable, writes the prepared content (if any) to the
// file it was asked to edit, and exits with the prepared status.
const FAKE_EDITOR = `#!/bin/sh
dir="$(dirname "$0")"
printf '%s\\n' "$@" > "$dir/argv"
printf '%s' "$EDITPROMPT" > "$dir/editprompt-env"
for file in "$@"; do :; done
if [ -f "$dir/content" ]; then cat "$dir/content" > "$file"; fi
if [ -f "$dir/exit" ]; then exit "$(cat "$dir/exit")"; fi
`;

let tempDir: Awaited<ReturnType<typeof useTempDir>>;
let restoreEnv: () => void;
let editorDir: string;
let editor: string;
let promptFile: string;

beforeEach(async () => {
  restoreEnv = snapshotEnv();
  tempDir = await useTempDir();
  editorDir = join(tempDir.dir, "bin");
  await mkdir(editorDir);
  editor = join(editorDir, "fake-editor");
  await writeFile(editor, FAKE_EDITOR);
  await chmod(editor, 0o755);
  promptFile = join(tempDir.dir, "test.md");
});

afterEach(async () => {
  restoreEnv();
  await tempDir.remove();
});

/** Reads the arguments of the last fake editor run, one per line. */
async function editorArgs(): Promise<string[]> {
  return (await readFile(join(editorDir, "argv"), "utf8")).split("\n").slice(0, -1);
}

async function editorEnv(): Promise<string> {
  return readFile(join(editorDir, "editprompt-env"), "utf8");
}

describe("Editor Module", () => {
  describe("getEditor", () => {
    test("should return provided editor option", () => {
      const result = getEditor("nvim");
      expect(result).toBe("nvim");
    });

    test("should return EDITOR environment variable when no option provided", () => {
      process.env.EDITOR = "code";
      const result = getEditor();
      expect(result).toBe("code");
    });

    test("should return default editor when no option or env var", () => {
      delete process.env.EDITOR;
      const result = getEditor();
      expect(result).toBe("vim");
    });

    test("should prioritize option over environment variable", () => {
      process.env.EDITOR = "code";
      const result = getEditor("nvim");
      expect(result).toBe("nvim");
    });
  });

  describe("launchEditor", () => {
    test("should spawn editor process successfully", async () => {
      await launchEditor(editor, promptFile);

      expect(await editorArgs()).toEqual([promptFile]);
      expect(await editorEnv()).toBe("1");
    });

    test("should run the editor through a shell so that it can have arguments", async () => {
      await launchEditor(`${editor} --wait "two words"`, promptFile);

      expect(await editorArgs()).toEqual(["--wait", "two words", promptFile]);
    });

    test("should pass a path with spaces and shell characters as one argument", async () => {
      const path = join(tempDir.dir, 'it\'s a "$HOME" & `true`; prompt.md');

      await launchEditor(editor, path);

      expect(await editorArgs()).toEqual([path]);
    });

    test("should connect the editor to the terminal of editprompt", async () => {
      // cat echoes the prompt file and then its standard input, both of which
      // only work when the editor inherits the streams of its parent.
      await writeFile(promptFile, "from the file\n");
      const child = Bun.spawn(
        [
          process.execPath,
          join(import.meta.dir, "../fixtures/launch-editor.ts"),
          "cat -",
          promptFile,
        ],
        { stdin: new Blob(["from the terminal\n"]), stdout: "pipe" },
      );

      expect(await new Response(child.stdout).text()).toBe("from the terminal\nfrom the file\n");
      expect(await child.exited).toBe(0);
    });

    test("should reject when editor process fails", async () => {
      // The editor runs through a shell, so this happens only when the shell
      // itself cannot start, which a test cannot bring about.
      const failed = new childProcess.ChildProcess();
      // oxlint-disable-next-line landmines/no-test-doubles -- a shell that cannot start cannot be reproduced with a real process
      const spawnSpy = spyOn(childProcess, "spawn").mockReturnValue(failed as never);
      try {
        const result = launchEditor(editor, promptFile).catch((e: unknown) => e);
        failed.emit("error", new Error("Editor not found"));

        expect(await result).toEqual(new Error("Failed to launch editor: Editor not found"));
      } finally {
        spawnSpy.mockRestore();
      }
    });

    test("should reject when the editor does not exist", async () => {
      const missing = join(editorDir, "nonexistent-editor");

      const error = await launchEditor(`${missing} 2>/dev/null`, promptFile).catch(
        (e: unknown) => e,
      );

      expect(error).toEqual(new Error("Editor exited with code: 127"));
    });

    test("should reject when editor exits with non-zero code", async () => {
      await writeFile(join(editorDir, "exit"), "1");

      const error = await launchEditor(editor, promptFile).catch((e: unknown) => e);

      expect(error).toEqual(new Error("Editor exited with code: 1"));
    });
  });

  describe("readFileContent", () => {
    test("should read and trim file content", async () => {
      await writeFile(promptFile, "Hello World\n");

      expect(await readFileContent(promptFile)).toBe("Hello World");
    });

    test("should throw error when file read fails", async () => {
      const error = await readFileContent(join(tempDir.dir, "nonexistent.md")).catch(
        (e: unknown) => e,
      );

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toStartWith("Failed to read file: ENOENT");
    });

    test("should add space when content ends with @-prefixed string", async () => {
      await writeFile(promptFile, "foo\n@path/to/file\n");

      expect(await readFileContent(promptFile)).toBe("foo\n@path/to/file ");
    });

    test("should add space when line ends with @-prefixed string in middle", async () => {
      await writeFile(promptFile, "foo\nbar @path/to/file\n");

      expect(await readFileContent(promptFile)).toBe("foo\nbar @path/to/file ");
    });

    test("should not add space when @ appears in middle lines but not at the end", async () => {
      await writeFile(promptFile, "foo @path/to/file\nbar\n");

      expect(await readFileContent(promptFile)).toBe("foo @path/to/file\nbar");
    });
  });

  describe("openEditorAndGetContent", () => {
    test("should complete full editor workflow successfully", async () => {
      await writeFile(join(editorDir, "content"), "Test content\n");

      expect(await openEditorAndGetContent(editor)).toBe("Test content");

      const args = await editorArgs();
      expect(args).toHaveLength(1);
      expect(dirname(args[0] as string)).toBe(
        join(tempDir.dir, "state", "editprompt", "prompts", String(process.pid)),
      );
      expect(await editorEnv()).toBe("1");
    });

    test("should return an empty string when no content is entered", async () => {
      expect(await openEditorAndGetContent(editor)).toBe("");

      expect(await editorArgs()).toHaveLength(1);
      expect(await editorEnv()).toBe("1");
    });
  });
});
