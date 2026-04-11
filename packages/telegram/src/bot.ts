import { Bot } from "grammy";
import { Kanban, Vine, AgentOrchestrator, SprintEngine, getDailyTitles } from "@grapevine/core";
import { join } from "path";
import { readFileSync, existsSync } from "fs";

// Load config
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

const grapevineDir = join(projectDir, ".grapevine");
const vine = new Vine(grapevineDir);
const kanban = new Kanban(grapevineDir);
const agents = new AgentOrchestrator(kanban, vine, config.model, projectDir);
const engine = new SprintEngine(kanban, vine, agents, projectDir);

// Track the Telegram chat ID so the bot can send updates proactively
let activeChatId: number | null = null;

const bot = new Bot(config.telegram.botToken);

// Helper: send a message to the active chat if we have one
async function notify(text: string) {
  if (activeChatId) {
    try {
      await bot.api.sendMessage(activeChatId, text);
    } catch {}
  }
}

// ── Work runner: splits agents and executes all "now" cards concurrently ──

let working = false;

async function executeNowCards() {
  const board = kanban.getBoard();
  if (board.now.length === 0 || working) return;

  working = true;

  // Split cards by agent role
  const juiceFruitCards = board.now.filter((c) => c.layer !== "skin");
  const skinCards = board.now.filter((c) => c.layer === "skin");

  const agentCount = juiceFruitCards.length + skinCards.length;
  await notify(
    `⚡ Splitting into ${agentCount} agent(s)...\n` +
    (juiceFruitCards.length > 0 ? `  🟢 Agent 1 → ${juiceFruitCards.length} sub-agent(s)\n` : "") +
    (skinCards.length > 0 ? `  🔵 Agent 2 → ${skinCards.length} sub-agent(s)` : "")
  );

  // Execute a single card with a sub-agent
  async function executeCard(card: typeof board.now[0], index: number) {
    const agentRole = card.layer === "skin" ? "skin" as const : "juice-fruit" as const;
    const agentNum = agentRole === "juice-fruit" ? 1 : 2;
    const subLabel = `Agent ${agentNum}.${index + 1}`;
    const taskDescription = card.description
      ? `${card.title}: ${card.description}`
      : card.title;

    await notify(`🔨 ${subLabel} working: ${card.title}`);

    try {
      const result = await agents.delegateToAgent(agentRole, taskDescription);
      kanban.moveCard(card.id, "shipped");

      const summary = result.message.length > 1500
        ? result.message.slice(0, 1500) + "\n\n... (truncated)"
        : result.message;
      await notify(`✅ ${subLabel} shipped: ${card.title}\n\n${summary}`);
    } catch (err: any) {
      await notify(`❌ ${subLabel} failed: ${card.title}\n${err.message}`);
      vine.appendJuice(`Card "${card.title}" failed: ${err.message}`);
    }
  }

  // Run ALL cards concurrently — each gets its own sub-agent
  const allWork = [
    ...juiceFruitCards.map((card, i) => executeCard(card, i)),
    ...skinCards.map((card, i) => executeCard(card, i)),
  ];

  await Promise.all(allWork);

  // Git commit the sprint's work
  try {
    const { execSync } = await import("child_process");
    execSync("git add -A", { cwd: projectDir, encoding: "utf-8" });
    const shipped = board.now.map((c) => c.title).join(", ");
    const msg = `🍇 ${shipped}`;
    execSync(`git commit -m ${JSON.stringify(msg)} --allow-empty`, { cwd: projectDir, encoding: "utf-8" });
    await notify(`🍇 Committed to vine`);
  } catch {}

  working = false;
}

// /start command
bot.command("start", async (ctx) => {
  activeChatId = ctx.chat.id;
  const titles = getDailyTitles();
  await ctx.reply(
    `🍇 Grapevine connected!\n\n` +
    `Your PM: "${titles.pm}"\n` +
    `Agent 1: "${titles.juiceFruit}"\n` +
    `Agent 2: "${titles.skin}"\n\n` +
    `Just send a message to talk to your PM.\n` +
    `Cards moved to "now" will be worked on automatically.`
  );
});

// /status command
bot.command("status", async (ctx) => {
  activeChatId = ctx.chat.id;
  const board = kanban.getBoard();
  const titles = getDailyTitles();
  const latestNode = vine.getLatestNode();
  const sprint = latestNode ? latestNode.sprint + 1 : 1;

  const layerDot = (l: string) => l === "juice" ? "🟣" : l === "fruit" ? "🟢" : "🔵";
  const nextList = board.next.map((c) => `  ${layerDot(c.layer)} ${c.title}`).join("\n") || "  (empty)";
  const nowList = board.now.map((c) => `  ${layerDot(c.layer)} ${c.title}`).join("\n") || "  (empty)";
  const shippedList = board.shipped.map((c) => `  ${layerDot(c.layer)} ${c.title}`).join("\n") || "  (empty)";

  await ctx.reply(
    `🍇 Sprint #${sprint}\n` +
    `PM: "${titles.pm}"\n\n` +
    `📋 NEXT:\n${nextList}\n\n` +
    `⚡ NOW:\n${nowList}\n\n` +
    `✅ SHIPPED:\n${shippedList}`
  );
});

// All other messages go to PM, then auto-execute any "now" cards
bot.on("message:text", async (ctx) => {
  activeChatId = ctx.chat.id;
  const userMessage = ctx.message.text;

  // Optional: restrict to specific chat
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

    // If cards were moved to "now", execute them immediately
    const board = kanban.getBoard();
    if (board.now.length > 0 && !working) {
      executeNowCards();
    }
  } catch (err: any) {
    await ctx.reply(`Error: ${err.message}`);
  }
});

// Start polling
console.log("");
console.log("  🍇 Grapevine Telegram bot started");
console.log(`  PM: "${getDailyTitles().pm}"`);
console.log(`  Project: ${projectDir}`);
console.log("");

bot.start();
