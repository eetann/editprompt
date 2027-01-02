import { randomBytes } from "node:crypto";
import { mkdir, readdir, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { TEMP_FILE_EXTENSION, TEMP_FILE_PREFIX } from "../config/constants";

function getFormattedDateTime(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Where prompt files live: `editprompt/prompts` under `XDG_STATE_HOME`
 * (default `~/.local/state`). The system temporary directory is not an option:
 * macOS and systemd delete files there that nobody has touched for a few days,
 * even while an editor still has them open.
 */
export function getPromptsDir(env: NodeJS.ProcessEnv = process.env): string {
  const stateHome = env.XDG_STATE_HOME?.trim() || join(homedir(), ".local", "state");
  return join(stateHome, "editprompt", "prompts");
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM means that the process exists but belongs to someone else.
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

/**
 * Deletes prompt files that were last written more than 30 days ago and whose
 * editprompt has exited. Age alone is not enough, because an editor can stay
 * open for longer than that.
 */
export async function removeStalePromptFiles(
  promptsDir: string = getPromptsDir(),
  now: number = Date.now(),
): Promise<void> {
  for (const owner of await readdir(promptsDir)) {
    if (!/^[1-9]\d*$/.test(owner) || isProcessAlive(Number(owner))) {
      continue;
    }
    const ownerDir = join(promptsDir, owner);
    try {
      for (const name of await readdir(ownerDir)) {
        if (!name.startsWith(TEMP_FILE_PREFIX) || !name.endsWith(TEMP_FILE_EXTENSION)) {
          continue;
        }
        const filePath = join(ownerDir, name);
        if (now - (await stat(filePath)).mtimeMs > RETENTION_MS) {
          await rm(filePath);
        }
      }
      // Fails while the directory still holds something, which is intended.
      await rmdir(ownerDir);
    } catch {
      // Left for a later run.
    }
  }
}

/**
 * Creates an empty prompt file in a directory named after this process, which
 * is how removeStalePromptFiles tells whether the file is still in use.
 */
export async function createTempFile(): Promise<string> {
  const promptsDir = getPromptsDir();
  const ownerDir = join(promptsDir, String(process.pid));
  await mkdir(ownerDir, { recursive: true, mode: 0o700 });
  try {
    await removeStalePromptFiles(promptsDir);
  } catch {
    // Failing to clean up must not keep the editor from opening.
  }
  const fileName = `${TEMP_FILE_PREFIX}${getFormattedDateTime()}-${randomBytes(4).toString("hex")}${TEMP_FILE_EXTENSION}`;
  const filePath = join(ownerDir, fileName);
  await writeFile(filePath, "", "utf-8");
  return filePath;
}
