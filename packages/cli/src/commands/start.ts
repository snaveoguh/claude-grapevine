import {
  Vine, Kanban, AgentOrchestrator, Pipeline, EventBus, getDailyTitles,
  AnthropicProvider, tokenTrackerPlugin, gitPlugin, createDefaultToolRegistry,
  GrapevinePlugin, PluginContext,
} from "@grapevine/core";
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

  // Assemble
  const events = new EventBus();
  const vine = new Vine(grapevineDir);
  const kanban = new Kanban(grapevineDir);
  const llm = new AnthropicProvider(config.model, events);
  const toolRegistry = createDefaultToolRegistry();

  const agents = new AgentOrchestrator({
    kanban, vine, events, projectDir, llm, toolRegistry,
  });

  const pipeline = new Pipeline({ kanban, vine, agents, events });

  // Plugins
  const pluginCtx: PluginContext = { vine, kanban, events, config, projectDir };
  const plugins: GrapevinePlugin[] = [];

  const tokenPlugin = tokenTrackerPlugin();
  if (config.plugins?.tokenTracker !== false) plugins.push(tokenPlugin);
  if (config.plugins?.git !== false) plugins.push(gitPlugin());

  for (const plugin of plugins) plugin.setup(pluginCtx);

  const titles = getDailyTitles();

  console.log("");
  console.log("  🍇 GRAPEVINE — Pipeline");
  console.log("");
  console.log(`  PM: "${titles.pm}"`);
  console.log(`  Agent 1: "${titles.juiceFruit}"`);
  console.log(`  Agent 2: "${titles.skin}"`);
  console.log(`  Plugins: ${plugins.map((p) => p.name).join(", ")}`);
  console.log("");
  console.log("  Starting pipeline... (Ctrl+C to stop)");
  console.log("");

  // Wire events to console
  events.on("sprint:start", (data) => {
    console.log(`  [${new Date().toLocaleTimeString()}] 🏃 Sprint #${data.sprint} started`);
  });

  events.on("sprint:end", (data) => {
    const usage = tokenPlugin.tracker.formatUsage();
    console.log(`  [${new Date().toLocaleTimeString()}] ✅ Sprint #${data.sprint} completed (${usage})`);
  });

  events.on("agent:working", (data) => {
    console.log(`  [${new Date().toLocaleTimeString()}] 🔨 ${data.cardTitle}`);
  });

  // Run
  await pipeline.run();

  // Keep alive
  process.on("SIGINT", () => {
    pipeline.pause();
    console.log("\n  🍇 Vine paused. Your board state is saved.\n");
    process.exit(0);
  });

  await new Promise(() => {});
}
