import { Bot } from "grammy";
import {
  Kanban, Vine, AgentOrchestrator, Pipeline, EventBus, getDailyTitles,
  AnthropicProvider, TokenTracker, tokenTrackerPlugin, gitPlugin,
  createDefaultToolRegistry, GrapevinePlugin, PluginContext,
} from "@grapevine/core";
import { join } from "path";
import { readFileSync, existsSync } from "fs";

// ── Load config ──

const projectDir = process.env.GRAPEVINE_PROJECT_DIR || process.cwd();
const configPath = join(projectDir, "grapevine.config.json");

if (!existsSync(configPath)) {
  console.error("No grapevine.config.json found. Set GRAPEVINE_PROJECT_DIR or run from project root.");
  process.exit(1);
}

const config = JSON.parse(readFileSync(configPath, "utf-8"));

if (!config.telegram?.botToken) {
  console.error("No telegram.botToken in grapevine.config.json");
  console.error("Get one from @BotFather on Telegram and add it to your config.");
  process.exit(1);
}

// ── Assemble plugins ──

const events = new EventBus();
const grapevineDir = join(projectDir, ".grapevine");
const vine = new Vine(grapevineDir);
const kanban = new Kanban(grapevineDir);
const toolRegistry = createDefaultToolRegistry();
const llm = new AnthropicProvider(config.model, events);

const agents = new AgentOrchestrator({
  kanban, vine, events, projectDir, llm, toolRegistry,
});

const pipeline = new Pipeline({ kanban, vine, agents, events });

// Set up plugin context
const pluginCtx: PluginContext = { vine, kanban, events, config, projectDir };

// Register plugins based on config
const plugins: GrapevinePlugin[] = [];

// Token tracker (on by default)
const tokenPlugin = tokenTrackerPlugin();
if (config.plugins?.tokenTracker !== false) {
  plugins.push(tokenPlugin);
}

// Git (on by default)
if (config.plugins?.git !== false) {
  plugins.push(gitPlugin());
}

// Initialize all plugins
for (const plugin of plugins) {
  plugin.setup(pluginCtx);
}

// ── Telegram bot ──

const bot = new Bot(config.telegram.botToken);
let activeChatId: number | null = null;

async function notify(text: string) {
  if (activeChatId) {
    try {
      await bot.api.sendMessage(activeChatId, text);
    } catch {}
  }
}

// ── Wire events to Telegram notifications ──

events.on("agent:working", async (data) => {
  await notify(`🔨 Working: ${data.cardTitle}`);
});

events.on("agent:done", async (data) => {
  const summary = data.message.length > 1500
    ? data.message.slice(0, 1500) + "\n\n... (truncated)"
    : data.message;
  await notify(`✅ Shipped: ${data.cardTitle}\n\n${summary}`);
});

events.on("agent:failed", async (data) => {
  await notify(`❌ Failed: ${data.cardTitle}\n${data.error}`);
});

events.on("sprint:start", async (data) => {
  const board = kanban.getBoard();
  const count = board.now.length;
  await notify(`⚡ Sprint ${data.sprint} — ${count} agent(s) working...`);
});

events.on("sprint:end", async (data) => {
  const usage = tokenPlugin.tracker.getUsage();
  await notify(
    `🍇 Sprint ${data.sprint} committed to vine\n` +
    `💰 ${tokenPlugin.tracker.formatUsage(usage)}`
  );
});

events.on("pipeline:idle", async () => {
  await notify("🍇 Pipeline idle. Send a message to queue more work.");
});

// ── Bot commands ──

bot.command("start", async (ctx) => {
  activeChatId = ctx.chat.id;
  const titles = getDailyTitles();
  const enabledPlugins = plugins.map((p) => p.name).join(", ");
  await ctx.reply(
    `🍇 Grapevine connected!\n\n` +
    `Your PM: "${titles.pm}"\n` +
    `Agent 1: "${titles.juiceFruit}"\n` +
    `Agent 2: "${titles.skin}"\n` +
    `Plugins: ${enabledPlugins}\n\n` +
    `Send a message to start the pipeline.`
  );
});

bot.command("status", async (ctx) => {
  activeChatId = ctx.chat.id;
  const board = kanban.getBoard();
  const titles = getDailyTitles();

  const dot = (l: string) => l === "juice" ? "🟣" : l === "fruit" ? "🟢" : "🔵";
  const nextList = board.next.map((c) => `  ${dot(c.layer)} ${c.title}`).join("\n") || "  (empty)";
  const nowList = board.now.map((c) => `  ${dot(c.layer)} ${c.title}`).join("\n") || "  (empty)";
  const shippedList = board.shipped.map((c) => `  ${dot(c.layer)} ${c.title}`).join("\n") || "  (empty)";

  const usage = tokenPlugin.tracker.getUsage();
  await ctx.reply(
    `🍇 Sprint #${pipeline.getSprintNumber()}\n` +
    `PM: "${titles.pm}"\n` +
    `Working: ${pipeline.isRunning() ? "yes" : "idle"}\n\n` +
    `📋 NEXT:\n${nextList}\n\n` +
    `⚡ NOW:\n${nowList}\n\n` +
    `✅ SHIPPED:\n${shippedList}\n\n` +
    `💰 ${tokenPlugin.tracker.formatUsage(usage)}`
  );
});

bot.command("plugins", async (ctx) => {
  activeChatId = ctx.chat.id;
  const list = plugins.map((p) => `  ✓ ${p.name}`).join("\n");
  await ctx.reply(`🍇 Active plugins:\n${list}`);
});

bot.command("pause", async (ctx) => {
  activeChatId = ctx.chat.id;
  if (pipeline.isRunning()) {
    pipeline.pause();
    await ctx.reply("🍇 Pipeline will pause after current cards finish.");
  } else {
    await ctx.reply("🍇 Pipeline is already idle.");
  }
});

// ── All other messages go to PM, then auto-start pipeline ──

bot.on("message:text", async (ctx) => {
  activeChatId = ctx.chat.id;
  const userMessage = ctx.message.text;

  if (config.telegram.chatId && String(ctx.chat.id) !== String(config.telegram.chatId)) {
    await ctx.reply("Unauthorized chat. Update telegram.chatId in grapevine.config.json.");
    return;
  }

  await ctx.reply("🍇 PM is thinking...");

  try {
    const response = await agents.chatWithPM(userMessage);

    let reply = response.message;
    if (response.cardUpdates && response.cardUpdates.length > 0) {
      reply += `\n\n📋 ${response.cardUpdates.length} card(s) updated`;
    }

    await ctx.reply(reply);

    // Auto-start pipeline if there's work
    const board = kanban.getBoard();
    if ((board.now.length > 0 || board.next.length > 0) && !pipeline.isRunning()) {
      pipeline.run();
    }
  } catch (err: any) {
    await ctx.reply(`Error: ${err.message}`);
  }
});

// ── Start ──

console.log("");
console.log("  🍇 Grapevine Telegram bot (modular)");
console.log(`  PM: "${getDailyTitles().pm}"`);
console.log(`  Project: ${projectDir}`);
console.log(`  Plugins: ${plugins.map((p) => p.name).join(", ")}`);
console.log("");

bot.start();
