import { Vine, Kanban, AgentOrchestrator, SprintEngine, getDailyTitles } from "@grapevine/core";
import { join } from "path";
import { existsSync, readFileSync } from "fs";

export async function startCommand(projectDir: string = process.cwd()): Promise<void> {
  const configPath = join(projectDir, "grapevine.config.json");
  if (!existsSync(configPath)) {
    console.error("  No grapevine.config.json found. Run 'grapevine init' first.");
    process.exit(1);
  }

  const config = JSON.parse(readFileSync(configPath, "utf-8"));
  const grapevineDir = join(projectDir, ".grapevine");
  const vine = new Vine(grapevineDir);
  const kanban = new Kanban(grapevineDir);
  const agents = new AgentOrchestrator(kanban, vine, config.model, projectDir);
  const engine = new SprintEngine(kanban, vine, agents, projectDir);

  const titles = getDailyTitles();

  console.log("");
  console.log("  🍇 GRAPEVINE — Sprint Engine");
  console.log("");
  console.log(`  PM: "${titles.pm}"`);
  console.log(`  Agent 1: "${titles.juiceFruit}"`);
  console.log(`  Agent 2: "${titles.skin}"`);
  console.log("");
  console.log(`  Sprint interval: ${config.sprintInterval || 60} minutes`);
  console.log(`  Ship window: ${config.shipWindow || 10} minutes`);
  console.log("");
  console.log("  Starting sprint engine... (Ctrl+C to stop)");
  console.log("");

  engine.onEvent((event) => {
    const time = new Date().toLocaleTimeString();
    switch (event.type) {
      case "sprint:started":
        console.log(`  [${time}] 🏃 Sprint #${event.sprint} started`);
        break;
      case "sprint:completed":
        console.log(`  [${time}] ✅ Sprint #${event.node.sprint} completed`);
        console.log(`           Shipped: ${event.node.board.shipped.length} | Now: ${event.node.board.now.length} | Next: ${event.node.board.next.length}`);
        break;
      case "card:created":
        console.log(`  [${time}] 📋 Card created: ${event.card.title} [${event.card.layer}]`);
        break;
      case "card:moved":
        console.log(`  [${time}] 📦 Card moved: ${event.cardId} → ${event.to}`);
        break;
    }
  });

  engine.start(config.sprintInterval || 60);

  // Keep alive
  process.on("SIGINT", () => {
    engine.stop();
    console.log("\n  🍇 Vine paused. Your board state is saved.\n");
    process.exit(0);
  });

  // Prevent exit
  await new Promise(() => {});
}
