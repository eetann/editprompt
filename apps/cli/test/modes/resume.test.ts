import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { registerBackend, unregisterBackend } from "../../src/backends/registry";
import type { MuxBackend } from "../../src/backends/types";
import { markAsEditorPane } from "../../src/core/link";
import { runResumeMode } from "../../src/modes/resume";
import { createFakeBackend } from "../helpers/fakeBackend";
import { ExitError, trapExit } from "../helpers/trapExit";

const NAME = "fake-resume";
let exitSpy: ReturnType<typeof trapExit>;

async function setup(overrides: Partial<MuxBackend>) {
  const focusError = new Error("focus failed");
  const backend = createFakeBackend(NAME, {
    focusPane: async () => {
      throw focusError;
    },
    ...overrides,
  });
  registerBackend(backend);
  await markAsEditorPane(backend, "editor", ["t1"]);
  backend.currentPaneId = "t1";
  backend.livePanes.add("editor");
  return focusError;
}

beforeEach(() => {
  exitSpy = trapExit();
});

afterEach(() => {
  unregisterBackend(NAME);
  exitSpy.mockRestore();
});

describe("runResumeMode error handling", () => {
  test("lets the backend's error surface by default (tmux)", async () => {
    const focusError = await setup({});

    const error = await runResumeMode("t1", NAME).catch((e: unknown) => e);

    expect(error).toBe(focusError);
    expect(exitSpy).not.toHaveBeenCalled();
  });

  test("exits 1 quietly on an editor focus failure (WezTerm, niwaterm)", async () => {
    await setup({ quietResumeErrors: "editorFocus" });

    const error = await runResumeMode("t1", NAME).catch((e: unknown) => e);

    expect(error).toEqual(new ExitError(1));
    expect(exitSpy.mock.calls).toEqual([[1]]);
  });

  test("lets other errors surface with editorFocus", async () => {
    const paneError = new Error("no pane");
    await setup({
      quietResumeErrors: "editorFocus",
      getCurrentPaneId: async () => {
        throw paneError;
      },
    });

    expect(await runResumeMode("t1", NAME).catch((e: unknown) => e)).toBe(paneError);
    expect(exitSpy).not.toHaveBeenCalled();
  });

  test("exits 1 quietly on any failure (Herdr, Rex)", async () => {
    await setup({
      quietResumeErrors: "all",
      getCurrentPaneId: async () => {
        throw new Error("no pane");
      },
    });

    const error = await runResumeMode("t1", NAME).catch((e: unknown) => e);

    expect(error).toEqual(new ExitError(1));
    expect(exitSpy.mock.calls).toEqual([[1]]);
  });
});
