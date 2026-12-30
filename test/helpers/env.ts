/**
 * Remembers the environment variables and returns a function that puts them
 * back. It edits process.env in place: after `process.env = copy`, os.tmpdir()
 * in every later test file would no longer see changes to TMPDIR.
 */
export function snapshotEnv(): () => void {
  const original = { ...process.env };
  return () => {
    for (const name of Object.keys(process.env)) {
      if (!(name in original)) {
        delete process.env[name];
      }
    }
    Object.assign(process.env, original);
  };
}
