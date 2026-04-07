#!/usr/bin/env node

import { initCommand } from "./commands/init.js";
import { chatCommand } from "./commands/chat.js";
import { statusCommand } from "./commands/status.js";
import { startCommand } from "./commands/start.js";

const args = process.argv.slice(2);
const command = args[0];

async function main() {
  switch (command) {
    case "init":
      await initCommand();
      break;

    case "chat":
      await chatCommand(args.slice(1).join(" ") || undefined);
      break;

    case "status":
      await statusCommand();
      break;

    case "start":
      await startCommand();
      break;

    default:
      console.log("");
      console.log("  🍇 Claude Grapevine");
      console.log("  An eternal AI dev pipeline");
      console.log("");
      console.log("  Usage:");
      console.log("    grapevine init                    — initialize a new vine");
      console.log("    grapevine chat [message]          — talk to your PM");
      console.log("    grapevine status                  — view the kanban board");
      console.log("    grapevine start                   — begin hourly sprints");
      console.log("");
      break;
  }
}

main().catch((err) => {
  console.error(`\n  Error: ${err.message}\n`);
  process.exit(1);
});
