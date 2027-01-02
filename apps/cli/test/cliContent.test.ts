import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ENTRY = join(import.meta.dir, "..", "src", "index.ts");

let dir: string;
let sentLog: string;
let env: Record<string, string | undefined>;

async function run(...args: string[]) {
  const child = Bun.spawn(["bun", "run", ENTRY, ...args], {
    env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  const [exitCode, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { exitCode, stdout, output: stdout + stderr };
}

/** What the configured backend was asked to type or press. */
const sent = () => readFile(sentLog, "utf8");

describe("content passed to the real subcommands", () => {
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "editprompt-test-"));
    sentLog = join(dir, "sent.log");
    await writeFile(
      join(dir, "config.json"),
      JSON.stringify({
        backends: {
          record: {
            currentPane: { env: "RECORD_PANE" },
            paneExists: "true",
            focus: "true",
            sendText: `{ printf 'text:'; cat; printf '\\n'; } >> "$RECORD_LOG"`,
            sendKey: `printf 'key:%s\\n' "$EDITPROMPT_KEY" >> "$RECORD_LOG"`,
          },
        },
      }),
    );
    env = {
      ...process.env,
      EDITPROMPT_CONFIG_DIR: dir,
      EDITPROMPT_MUX: "record",
      EDITPROMPT_ALWAYS_COPY: "0",
      XDG_CONFIG_HOME: join(dir, "config"),
      RECORD_PANE: "editor",
      RECORD_LOG: sentLog,
    };
    const registered = await run("register", "--editor-pane", "editor", "--target-pane", "t1");
    expect(registered.exitCode).toBe(0);
  });

  beforeEach(async () => {
    await writeFile(sentLog, "");
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test.each([
    [["input", "hello world"], "text:hello world\n"],
    [["input", "--", "hello world"], "text:hello world\n"],
    [["press", "Tab"], "key:Tab\n"],
    [["press", "--delay", "0", "Tab"], "key:Tab\n"],
    [["press", "--", "Tab"], "key:Tab\n"],
  ])("%j", async (args, expected) => {
    const result = await run(...args);

    expect(result.exitCode).toBe(0);
    expect(await sent()).toBe(expected);
  });

  test.each([[["hello world"]], [["--", "hello world"]]])("collect %j", async (content) => {
    const result = await run("collect", "-t", "t1", "--output", "stdout", "--no-quote", ...content);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("hello world");
  });

  test.each([
    [["input"], "Content is required for input command"],
    [["input", "--", ""], "Content is required for input command"],
    [["press"], "Key is required for press command"],
    [["collect", "-t", "t1", "--output", "stdout"], "Text content is required for collect mode"],
  ])("%j without content fails", async (args, message) => {
    const result = await run(...args);

    expect(result.exitCode).toBe(1);
    expect(result.output).toContain(message);
    expect(await sent()).toBe("");
  });
});
