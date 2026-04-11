import { Bot } from "grammy";
import { Kanban, Vine, AgentOrchestrator, SprintEngine, getDailyTitles, KanbanCard, VineNode } from "@grapevine/core";
import { join } from "path";
import { readFileSync, existsSync } from "fs";
import { execSync } from "child_process";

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

// ── Eternal pipeline: execute → review → queue next → repeat ──

let working = false;
let sprintNumber = vine.getNextSprintNumber();

async function executeCard(card: KanbanCard, index: number) {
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
    return true;
  } catch (err: any) {
    await notify(`❌ ${subLabel} failed: ${card.title}\n${err.message}`);
    vine.appendJuice(`Card "${card.title}" failed: ${err.message}`);
    return false;
  }
}

function commitToVine(description: string) {
  try {
    execSync("git add -A", { cwd: projectDir, encoding: "utf-8" });
    execSync(`git commit -m ${JSON.stringify(`🍇 ${description}`)} --allow-empty`, {
      cwd: projectDir, encoding: "utf-8",
    });
  } catch {}
}

function saveVineNode(summary: string, shippedCards: KanbanCard[]) {
  const identities = agents.getIdentities();
  const sprintUsage = agents.getSprintUsage();
  const node: VineNode = {
    sprint: sprintNumber,
    timestamp: new Date().toISOString(),
    pm: identities.pm,
    agents: agents.getAllAgents(),
    board: kanban.getBoard(),
    blocked: [],
    juiceDiff: `Sprint ${sprintNumber}: ${shippedCards.length} card(s) shipped`,
    fruitDiff: shippedCards.filter(c => c.layer !== "skin").map(c => c.title).join(", "),
    skinDiff: shippedCards.filter(c => c.layer === "skin").map(c => c.title).join(", "),
    summary: summary + `\n\nTokens: ${sprintUsage.inputTokens.toLocaleString()} in / ${sprintUsage.outputTokens.toLocaleString()} out | ${sprintUsage.apiCalls} API calls | ~$${sprintUsage.estimatedCostUsd.toFixed(2)}`,
  };
  vine.saveNode(node);
  agents.resetSprintUsage();
  sprintNumber++;
}

async function runPipeline() {
  if (working) return;
  working = true;

  try {
    while (true) {
      const board = kanban.getBoard();

      // If nothing in "now", ask PM to review and queue next batch
      if (board.now.length === 0) {
        if (board.next.length === 0) {
          await notify("🍇 All cards shipped! Pipeline idle. Send a message to queue more work.");
          break;
        }

        await notify(`🍇 PM reviewing board... (${board.next.length} cards in next, ${board.shipped.length} shipped)`);

        const shippedTitles = board.shipped.map(c => c.title).join(", ") || "none yet";
        const response = await agents.chatWithPM(
          `Sprint ${sprintNumber} planning. Review the board:\n` +
          `- Shipped so far: ${shippedTitles}\n` +
          `- ${board.next.length} cards remaining in "next"\n\n` +
          `Move the next highest-priority 1-3 cards to "now" for the agents to work on.\n` +
          `If you see gaps in the plan, create new cards to fill them.\n` +
          `Consider what depends on what — don't queue work that depends on unshipped cards.`
        );

        await notify(`🍇 PM: ${response.message.slice(0, 1500)}`);

        // Check if PM actually moved anything to "now"
        const updatedBoard = kanban.getBoard();
        if (updatedBoard.now.length === 0) {
          await notify("🍇 PM didn't queue any cards. Pipeline pausing. Send a message to continue.");
          break;
        }
      }

      // Execute all "now" cards concurrently (matryoshka split)
      const nowBoard = kanban.getBoard();
      const nowCards = [...nowBoard.now]; // snapshot before execution
      const juiceFruitCards = nowCards.filter(c => c.layer !== "skin");
      const skinCards = nowCards.filter(c => c.layer === "skin");

      const agentCount = nowCards.length;
      await notify(
        `⚡ Sprint ${sprintNumber} — splitting into ${agentCount} agent(s)...\n` +
        (juiceFruitCards.length > 0 ? `  🟢 Agent 1 → ${juiceFruitCards.length} sub-agent(s)\n` : "") +
        (skinCards.length > 0 ? `  🔵 Agent 2 → ${skinCards.length} sub-agent(s)` : "")
      );

      // Run ALL cards concurrently
      const allWork = [
        ...juiceFruitCards.map((card, i) => executeCard(card, i)),
        ...skinCards.map((card, i) => executeCard(card, i)),
      ];
      await Promise.all(allWork);

      // Save vine node (grape on the vine)
      const shippedSummary = nowCards.map(c => c.title).join(", ");
      saveVineNode(`Shipped: ${shippedSummary}`, nowCards);

      // Git commit
      commitToVine(`Sprint ${sprintNumber - 1}: ${shippedSummary}`);
      const totalUsage = agents.getUsage();
      await notify(
        `🍇 Sprint ${sprintNumber - 1} committed to vine\n` +
        `💰 Session: ${totalUsage.totalTokens.toLocaleString()} tokens | ${totalUsage.apiCalls} calls | ~$${totalUsage.estimatedCostUsd.toFixed(2)}`
      );

      // Log to juice
      vine.appendJuice(
        `\n---\n## Sprint ${sprintNumber - 1} completed\n` +
        `Shipped: ${shippedSummary}\n`
      );

      // Small pause before next cycle to let things settle
      await new Promise(r => setTimeout(r, 2000));

      // Loop continues — PM will review and queue next batch
    }
  } catch (err: any) {
    await notify(`❌ Pipeline error: ${err.message}`);
  }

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
    `Send a message to start the pipeline. It runs autonomously from there.`
  );
});

// /status command
bot.command("status", async (ctx) => {
  activeChatId = ctx.chat.id;
  const board = kanban.getBoard();
  const titles = getDailyTitles();

  const layerDot = (l: string) => l === "juice" ? "🟣" : l === "fruit" ? "🟢" : "🔵";
  const nextList = board.next.map((c) => `  ${layerDot(c.layer)} ${c.title}`).join("\n") || "  (empty)";
  const nowList = board.now.map((c) => `  ${layerDot(c.layer)} ${c.title}`).join("\n") || "  (empty)";
  const shippedList = board.shipped.map((c) => `  ${layerDot(c.layer)} ${c.title}`).join("\n") || "  (empty)";

  const usage = agents.getUsage();
  await ctx.reply(
    `🍇 Sprint #${sprintNumber}\n` +
    `PM: "${titles.pm}"\n` +
    `Working: ${working ? "yes" : "idle"}\n\n` +
    `📋 NEXT:\n${nextList}\n\n` +
    `⚡ NOW:\n${nowList}\n\n` +
    `✅ SHIPPED:\n${shippedList}\n\n` +
    `💰 ${usage.totalTokens.toLocaleString()} tokens | ${usage.apiCalls} calls | ~$${usage.estimatedCostUsd.toFixed(2)}`
  );
});

// /pause command — stop the pipeline
bot.command("pause", async (ctx) => {
  activeChatId = ctx.chat.id;
  if (working) {
    // Will stop after current batch finishes
    await ctx.reply("🍇 Pipeline will pause after current cards finish.");
  } else {
    await ctx.reply("🍇 Pipeline is already idle.");
  }
});

// All other messages go to PM, then auto-start pipeline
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

    // Auto-start the pipeline if there's work to do
    const board = kanban.getBoard();
    if ((board.now.length > 0 || board.next.length > 0) && !working) {
      runPipeline();
    }
  } catch (err: any) {
    await ctx.reply(`Error: ${err.message}`);
  }
});

// Start polling
console.log("");
console.log("  🍇 Grapevine Telegram bot started (eternal mode)");
console.log(`  PM: "${getDailyTitles().pm}"`);
console.log(`  Project: ${projectDir}`);
console.log("");

bot.start();
