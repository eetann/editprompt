import { spyOn } from "bun:test";

/** Thrown in place of ending the process, so that code after the exit does not run. */
export class ExitError extends Error {
  constructor(readonly exitCode: unknown) {
    super(`process.exit(${String(exitCode)})`);
  }
}

/**
 * Turns process.exit() into a thrown ExitError and records its calls. Call
 * mockRestore() on the returned spy when the test ends.
 */
export function trapExit() {
  // oxlint-disable-next-line landmines/no-test-doubles -- the real process.exit would end the test runner
  return spyOn(process, "exit").mockImplementation((exitCode) => {
    throw new ExitError(exitCode);
  });
}
