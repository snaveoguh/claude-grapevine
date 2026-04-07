import { Kanban, Vine, getDailyTitles, KanbanCard } from "@grapevine/core";
import { join } from "path";

function padRight(str: string, len: number): string {
  return str.length >= len ? str.slice(0, len) : str + " ".repeat(len - str.length);
}

function layerTag(layer: string): string {
  switch (layer) {
    case "juice": return "\x1b[35m●\x1b[0m"; // purple
    case "fruit": return "\x1b[32m●\x1b[0m"; // green
    case "skin":  return "\x1b[34m●\x1b[0m"; // blue
    default:      return "○";
  }
}

function renderColumn(title: string, cards: KanbanCard[], color: string, width: number): string[] {
  const lines: string[] = [];
  const header = `${color}${padRight(` ${title.toUpperCase()} (${cards.length})`, width)}\x1b[0m`;
  lines.push(header);
  lines.push("─".repeat(width));

  if (cards.length === 0) {
    lines.push(padRight("  (empty)", width));
  } else {
    for (const card of cards) {
      const tag = layerTag(card.layer);
      const text = `  ${tag} ${card.title}`;
      lines.push(padRight(text, width));
    }
  }

  // Pad to consistent height
  while (lines.length < 12) {
    lines.push(" ".repeat(width));
  }

  return lines;
}

export async function statusCommand(projectDir: string = process.cwd()): Promise<void> {
  const grapevineDir = join(projectDir, ".grapevine");
  const kanban = new Kanban(grapevineDir);
  const vine = new Vine(grapevineDir);
  const board = kanban.getBoard();
  const titles = getDailyTitles();

  const latestNode = vine.getLatestNode();
  const sprintNum = latestNode ? latestNode.sprint : 0;

  const COL_WIDTH = 28;

  console.log("");
  console.log("  🍇 GRAPEVINE");
  console.log(`  Sprint #${sprintNum + 1} — ${new Date().toLocaleTimeString()}`);
  console.log("");
  console.log(`  PM: "${titles.pm}"`);
  console.log(`  Agent 1: "${titles.juiceFruit}"`);
  console.log(`  Agent 2: "${titles.skin}"`);
  console.log("");

  const nextCol = renderColumn("Next", board.next, "\x1b[37m", COL_WIDTH);
  const nowCol = renderColumn("Now", board.now, "\x1b[33m", COL_WIDTH);
  const shippedCol = renderColumn("Shipped", board.shipped, "\x1b[32m", COL_WIDTH);

  const maxLines = Math.max(nextCol.length, nowCol.length, shippedCol.length);

  // Print columns side by side
  console.log("  ┌" + "─".repeat(COL_WIDTH) + "┬" + "─".repeat(COL_WIDTH) + "┬" + "─".repeat(COL_WIDTH) + "┐");
  for (let i = 0; i < maxLines; i++) {
    const n = nextCol[i] || " ".repeat(COL_WIDTH);
    const o = nowCol[i] || " ".repeat(COL_WIDTH);
    const s = shippedCol[i] || " ".repeat(COL_WIDTH);
    console.log(`  │${n}│${o}│${s}│`);
  }
  console.log("  └" + "─".repeat(COL_WIDTH) + "┴" + "─".repeat(COL_WIDTH) + "┴" + "─".repeat(COL_WIDTH) + "┘");

  console.log("");
  console.log("  \x1b[35m●\x1b[0m juice  \x1b[32m●\x1b[0m fruit  \x1b[34m●\x1b[0m skin");
  console.log("");
}
