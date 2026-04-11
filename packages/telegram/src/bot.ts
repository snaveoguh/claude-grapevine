import { Bot } from "grammy";
import { Kanban, Vine, AgentOrchestrator, getDailyTitles } from "@grapevine/core";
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

const bot = new Bot(config.telegram.botToken);

// /start command
bot.command("start", async (ctx) => {
  const titles = getDailyTitles();
  await ctx.reply(
    `🍇 Grapevine connected!\n\n` +
    `Your PM: "${titles.pm}"\n` +
    `Agent 1: "${titles.juiceFruit}"\n` +
    `Agent 2: "${titles.skin}"\n\n` +
    `Just send a message to talk to your PM.`
  );
});

// /status command
bot.command("status", async (ctx) => {
  const board = kanban.getBoard();
  const titles = getDailyTitles();
  const latestNode = vine.getLatestNode();
  const sprint = latestNode ? latestNode.sprint + 1 : 1;

  const nextList = board.next.map((c) => `  • ${c.title}`).join("\n") || "  (empty)";
  const nowList = board.now.map((c) => `  • ${c.title}`).join("\n") || "  (empty)";
  const shippedList = board.shipped.map((c) => `  • ${c.title}`).join("\n") || "  (empty)";

  await ctx.reply(
    `🍇 Sprint #${sprint}\n` +
    `PM: "${titles.pm}"\n\n` +
    `📋 NEXT:\n${nextList}\n\n` +
    `⚡ NOW:\n${nowList}\n\n` +
    `✅ SHIPPED:\n${shippedList}`
  );
});

// All other messages go to PM
bot.on("message:text", async (ctx) => {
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
  } catch (err: any) {
    await ctx.reply(`Error: ${err.message}`);
  }
});

// Start polling
console.log("");
console.log("  🍇 Grapevine Telegram bot started");
console.log(`  PM: "${getDailyTitles().pm}"`);
console.log("");

bot.start();
