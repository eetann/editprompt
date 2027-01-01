import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Creates a directory and makes it the system temporary directory and the
 * state directory, so that a test never touches the prompt files of an editprompt the user is running.
 * Restore the environment (see snapshotEnv) before removing it.
 */
export async function useTempDir(): Promise<{ dir: string; remove: () => Promise<void> }> {
  const dir = await mkdtemp(join(tmpdir(), "editprompt-test-"));
  process.env.TMPDIR = dir;
  process.env.XDG_STATE_HOME = join(dir, "state");
  return { dir, remove: () => rm(dir, { recursive: true, force: true }) };
}
