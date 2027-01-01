import { afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test";
import { dropStash, getStashContent, getStashList, pushStash } from "../../src/modes/stash";
import { conf } from "../../src/modules/conf";

// Stash keys are timestamps, so the tests move a frozen clock between pushes
// to get distinct, ordered keys.
const START = Date.parse("2026-01-01T00:00:00.000Z");
const LATER = START + 1;

beforeEach(() => {
  conf.clear();
  setSystemTime(START);
});

afterEach(() => {
  setSystemTime();
});

describe("pushStash", () => {
  test("should save content to stash", async () => {
    const mux = "tmux";
    const targetPaneId = "123";
    const content = "test prompt";

    const key = await pushStash(mux, targetPaneId, content);

    const data = conf.get(`${mux}.targetPane.pane_${targetPaneId}.stash`);
    expect(data).toEqual({ [key]: content });
  });

  test("should add to existing stash when pushed multiple times", async () => {
    const mux = "tmux";
    const targetPaneId = "123";
    const content1 = "first prompt";
    const content2 = "second prompt";

    const key1 = await pushStash(mux, targetPaneId, content1);
    setSystemTime(LATER);
    const key2 = await pushStash(mux, targetPaneId, content2);

    const data = conf.get(`${mux}.targetPane.pane_${targetPaneId}.stash`);
    expect(data).toEqual({ [key1]: content1, [key2]: content2 });
  });

  test("should isolate Herdr stashes between sessions", async () => {
    const originalSocketPath = process.env.HERDR_SOCKET_PATH;
    try {
      process.env.HERDR_SOCKET_PATH = "/tmp/herdr-session-a.sock";
      await pushStash("herdr", "w1:p1", "session a");

      process.env.HERDR_SOCKET_PATH = "/tmp/herdr-session-b.sock";
      await pushStash("herdr", "w1:p1", "session b");

      expect(getStashContent("herdr", "w1:p1")).toBe("session b");

      process.env.HERDR_SOCKET_PATH = "/tmp/herdr-session-a.sock";
      expect(getStashContent("herdr", "w1:p1")).toBe("session a");
    } finally {
      if (originalSocketPath === undefined) {
        delete process.env.HERDR_SOCKET_PATH;
      } else {
        process.env.HERDR_SOCKET_PATH = originalSocketPath;
      }
    }
  });
});

describe("getStashList", () => {
  test("should return empty array when no stash exists", () => {
    const mux = "tmux";
    const targetPaneId = "123";

    const result = getStashList(mux, targetPaneId);

    expect(result).toEqual([]);
  });

  test("should return entries sorted by key descending", async () => {
    const mux = "tmux";
    const targetPaneId = "123";

    const key1 = await pushStash(mux, targetPaneId, "first");
    setSystemTime(LATER);
    const key2 = await pushStash(mux, targetPaneId, "second");

    const result = getStashList(mux, targetPaneId);

    expect(result).toEqual([
      { key: key2, content: "second" },
      { key: key1, content: "first" },
    ]);
  });
});

describe("getStashContent", () => {
  test("should return latest entry when key is not specified", async () => {
    const mux = "tmux";
    const targetPaneId = "123";

    await pushStash(mux, targetPaneId, "first");
    setSystemTime(LATER);
    await pushStash(mux, targetPaneId, "second");

    const result = getStashContent(mux, targetPaneId);

    expect(result).toBe("second");
  });

  test("should return specific entry when key is specified", async () => {
    const mux = "tmux";
    const targetPaneId = "123";

    const key1 = await pushStash(mux, targetPaneId, "first");
    setSystemTime(LATER);
    await pushStash(mux, targetPaneId, "second");

    const result = getStashContent(mux, targetPaneId, key1);

    expect(result).toBe("first");
  });

  test("should return empty string when key does not exist", () => {
    const mux = "tmux";
    const targetPaneId = "123";

    const result = getStashContent(mux, targetPaneId, "non-existent-key");

    expect(result).toBe("");
  });
});

describe("dropStash", () => {
  test("should drop latest entry when key is not specified", async () => {
    const mux = "tmux";
    const targetPaneId = "123";

    const key1 = await pushStash(mux, targetPaneId, "first");
    setSystemTime(LATER);
    await pushStash(mux, targetPaneId, "second");

    const result = dropStash(mux, targetPaneId);

    expect(result).toBe(true);
    const list = getStashList(mux, targetPaneId);
    expect(list).toEqual([{ key: key1, content: "first" }]);
  });

  test("should drop specific entry when key is specified", async () => {
    const mux = "tmux";
    const targetPaneId = "123";

    const key1 = await pushStash(mux, targetPaneId, "first");
    setSystemTime(LATER);
    const key2 = await pushStash(mux, targetPaneId, "second");

    const result = dropStash(mux, targetPaneId, key1);

    expect(result).toBe(true);
    const list = getStashList(mux, targetPaneId);
    expect(list).toEqual([{ key: key2, content: "second" }]);
  });

  test("should return false when key does not exist", () => {
    const mux = "tmux";
    const targetPaneId = "123";

    const result = dropStash(mux, targetPaneId, "non-existent-key");

    expect(result).toBe(false);
  });
});
