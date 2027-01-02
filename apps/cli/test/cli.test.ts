import { describe, expect, test } from "bun:test";
import { $ } from "bun";
import { join } from "node:path";

const ENTRY = join(import.meta.dir, "..", "src", "index.ts");

describe("exit codes for argument errors", () => {
  test("an invalid argument value prints the message and exits 1", async () => {
    const result = await $`bun run ${ENTRY} toggle --pane-rows abc`.nothrow().quiet();

    expect(result.exitCode).toBe(1);
    expect(result.stdout.toString()).toBe("Optional argument '--pane-rows' should be 'number'\n");
    expect(result.stderr.toString()).toBe("");
  });

  test("a missing option value prints the message and exits 1", async () => {
    const result = await $`bun run ${ENTRY} open -m`.nothrow().quiet();

    expect(result.exitCode).toBe(1);
    expect(result.stdout.toString()).toContain("-m");
    expect(result.stderr.toString()).toBe("");
  });

  test("an unknown command prints the message and exits 1", async () => {
    const result = await $`bun run ${ENTRY} nope`.nothrow().quiet();

    expect(result.exitCode).toBe(1);
    expect(result.stdout.toString()).toBe("Command not found: nope\n");
    expect(result.stderr.toString()).toBe("");
  });
});
