import {
  Vine, Kanban, AgentOrchestrator, EventBus, getDailyTitles,
  AnthropicProvider, createDefaultToolRegistry,
} from "@grapevine/core";
import { join } from "path";
import { existsSync, readFileSync } from "fs";
import { createInterface } from "readline";

function loadConfig(projectDir: string) {
  const configPath = join(projectDir, "grapevine.config.json");
  if (!existsSync(configPath)) {
    throw new Error("No grapevine.config.json found. Run 'grapevine init' first.");
  }
  return JSON.parse(readFileSync(configPath, "utf-8"));
}

export async function chatCommand(
  message: string | undefined,
  projectDir: string = process.cwd()
): Promise<void> {
  const config = loadConfig(projectDir);
  const grapevineDir = join(projectDir, ".grapevine");
  const events = new EventBus();
  const vine = new Vine(grapevineDir);
  const kanban = new Kanban(grapevineDir);
  const llm = new AnthropicProvider(config.model, events);
  const agents = new AgentOrchestrator({
    kanban, vine, events, projectDir, llm,
    toolRegistry: createDefaultToolRegistry(),
  });

  const titles = getDailyTitles();
  console.log("");
  console.log(`  🍇 PM: "${titles.pm}"`);
  console.log("");

  if (message) {
    const response = await agents.chatWithPM(message);
    console.log(`  ${response.message}`);
    if (response.cardUpdates && response.cardUpdates.length > 0) {
      console.log("");
      console.log(`  📋 ${response.cardUpdates.length} card(s) updated`);
    }
    console.log("");
    return;
  }

  // Interactive mode
  console.log("  Type a message to your PM (Ctrl+C to exit)");
  console.log("");

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "  you > ",
  });

  rl.prompt();

  rl.on("line", async (line) => {
    const input = line.trim();
    if (!input) { rl.prompt(); return; }

    try {
      console.log("");
      console.log("  PM is thinking...");
      const response = await agents.chatWithPM(input);
      console.log("");
      console.log(`  🍇 ${response.message}`);
      if (response.cardUpdates && response.cardUpdates.length > 0) {
        console.log("");
        console.log(`  📋 ${response.cardUpdates.length} card(s) updated`);
      }
      console.log("");
    } catch (err: any) {
      console.error(`  Error: ${err.message}`);
      console.log("");
    }

    rl.prompt();
  });

  rl.on("close", () => {
    console.log("\n  👋 See you on the vine.\n");
    process.exit(0);
  });
}
