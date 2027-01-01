#!/usr/bin/env node
import { getLogger } from "@logtape/logtape";
import { cli } from "gunshi";
import { mayUseConfiguredBackend, setupUserConfig } from "./config/userConfig";
import { setupLogger } from "./modules/logger";
import * as pkg from "../package.json";
import { collectCommand } from "./modes/collect";
import { bridgeCommand } from "./modes/bridge";
import { dumpCommand } from "./modes/dump";
import { inputCommand } from "./modes/input";
import { openCommand } from "./modes/openEditor";
import { registerCommand } from "./modes/register";
import { resumeCommand } from "./modes/resume";
import { pressCommand } from "./modes/press";
import { stashCommand } from "./modes/stash";
import { pullCommand } from "./modes/pull";
import { toggleCommand } from "./modes/toggle";
import { getArgumentErrorExitCode } from "./utils/cliError";

const argv = process.argv.slice(2);

// Register backends from the configuration file before any command resolves
// --mux or EDITPROMPT_MUX. Skipped when only a built-in backend can be chosen,
// which keeps c12 out of the startup of the common case.
if (mayUseConfiguredBackend(argv)) {
  await setupUserConfig();
}

try {
  await cli(
    argv,
    {
      name: "editprompt",
      description:
        "A CLI tool that lets you write prompts for CLI tools using your favorite text editor",
      args: {},
      async run() {
        setupLogger();
        const logger = getLogger(["editprompt"]);
        // Subcommand is required - show migration guide
        logger.error("Subcommand is required");
        logger.error("");
        logger.error("Migration guide from old to new syntax:");
        logger.error("  editprompt           → editprompt open");
        logger.error("  editprompt --resume  → editprompt resume");
        logger.error('  editprompt -- "text" → editprompt input "text"');
        logger.error("  editprompt --quote   → editprompt collect");
        logger.error("  editprompt --capture → editprompt dump");
        logger.error("");
        logger.error("For details: https://github.com/eetann/editprompt/?tab=readme-ov-file");
        process.exit(1);
      },
    },
    {
      name: "editprompt",
      version: pkg.version,
      subCommands: {
        open: openCommand,
        register: registerCommand,
        resume: resumeCommand,
        toggle: toggleCommand,
        input: inputCommand,
        press: pressCommand,
        collect: collectCommand,
        dump: dumpCommand,
        stash: stashCommand,
        pull: pullCommand,
        bridge: bridgeCommand,
      },
      renderHeader: null,
    },
  );
} catch (error) {
  const exitCode = getArgumentErrorExitCode(error);
  if (exitCode === undefined) {
    throw error;
  }
  process.exitCode = exitCode;
}
