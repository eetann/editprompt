import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { registerBackend, unregisterBackend } from "../../src/backends/registry";
import { markAsEditorPane } from "../../src/core/link";
import { runPressMode } from "../../src/modes/press";
import { createFakeBackend, type FakeBackend } from "../helpers/fakeBackend";
import { ExitError, trapExit } from "../helpers/trapExit";

let backend: FakeBackend;
let exitSpy: ReturnType<typeof trapExit>;

describe("runPressMode", () => {
  beforeEach(async () => {
    exitSpy = trapExit();
    backend = createFakeBackend("fake-press");
    registerBackend(backend);
    await markAsEditorPane(backend, "editor", ["t1", "t2"]);

    process.env.EDITPROMPT_MUX = "fake-press";
    process.env.EDITPROMPT_ALWAYS_COPY = "0";
    process.env.EDITPROMPT_SEND_KEY_DELAY = "0";
  });

  afterEach(() => {
    unregisterBackend("fake-press");
    delete process.env.EDITPROMPT_MUX;
    exitSpy.mockRestore();
  });

  test("should exit with error when key is empty", async () => {
    const error = await runPressMode("", 0).catch((e: unknown) => e);

    expect(error).toEqual(new ExitError(1));
    expect(exitSpy.mock.calls).toEqual([[1]]);
    expect(backend.calls).toEqual([]);
  });

  test("should send key to all target panes", async () => {
    await runPressMode("Tab", 0);

    expect(backend.calls).toEqual([
      ["sendKey", "t1", "Tab"],
      ["sendKey", "t2", "Tab"],
    ]);
  });

  test("should exit with error when the current pane is not an editor pane", async () => {
    backend.currentPaneId = "t1";

    const error = await runPressMode("Tab", 0).catch((e: unknown) => e);

    expect(error).toEqual(new ExitError(1));
    expect(exitSpy.mock.calls).toEqual([[1]]);
    expect(backend.calls).toEqual([]);
  });

  test("should exit with error when all panes fail", async () => {
    const failing = createFakeBackend("fake-press-failing", {
      sendKey: async () => {
        throw new Error("pane not found");
      },
    });
    registerBackend(failing);
    await markAsEditorPane(failing, "editor", ["t1", "t2"]);
    process.env.EDITPROMPT_MUX = "fake-press-failing";

    let error: unknown;
    try {
      error = await runPressMode("Tab", 0).catch((e: unknown) => e);
    } finally {
      unregisterBackend("fake-press-failing");
    }

    expect(error).toEqual(new ExitError(1));
    expect(exitSpy.mock.calls).toEqual([[1]]);
  });

  test("should not change focus after sending key", async () => {
    await runPressMode("1", 0);

    expect(backend.calls.some(([method]) => method === "focusPane")).toBe(false);
  });
});
