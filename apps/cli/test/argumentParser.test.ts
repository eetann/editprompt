import { describe, expect, test } from "bun:test";
import { $ } from "bun";

describe("extractRawContent (e2e with -- separator)", () => {
  test('test-cli.ts -- "foo --bar" should extract "foo --bar"', async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- -- "foo --bar"`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("foo --bar");
  });

  test("test-cli.ts -- foo --bar should extract foo --bar", async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- -- foo --bar`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("foo --bar");
  });

  test("bun test-cli.ts -- -- foo --bar should extract foo --bar", async () => {
    const result = await $`bun test/fixtures/test-cli.ts -- -- foo --bar`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("foo --bar");
  });

  test('test-cli.ts "hello world" (without -- and no options) should extract first positional', async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- "hello world"`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("hello world");
  });

  test('test-cli.ts "foo --bar" (without --) keeps the quoted argument as content', async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- "foo --bar"`.nothrow();
    const output = result.stdout.toString().trim();

    // A single argument that only contains "--" in the middle is not an option
    expect(output).toBe("foo --bar");
  });

  test("test-cli.ts -- (empty content) should return undefined", async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- --`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("undefined");
  });

  test('test-cli.ts -- "" (empty string) should return undefined', async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- -- ""`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("undefined");
  });

  test('test-cli.ts "" (empty string as positional) should return undefined', async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- ""`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("undefined");
  });

  test('test-cli.ts -- "   " (whitespace only) should return undefined', async () => {
    const result = await $`bun run test/fixtures/test-cli.ts -- -- "   "`.nothrow();
    const output = result.stdout.toString().trim();

    expect(output).toBe("undefined");
  });
});
