import { VineNode, SprintResult, GrapevineEvent, KanbanCard } from "./types.js";
import { Kanban } from "./kanban.js";
import { Vine } from "./vine.js";
import { AgentOrchestrator } from "./agents.js";
import { execSync } from "child_process";

export class SprintEngine {
  private kanban: Kanban;
  private vine: Vine;
  private agents: AgentOrchestrator;
  private projectDir: string;
  private interval: ReturnType<typeof setInterval> | null = null;
  private listeners: ((event: GrapevineEvent) => void)[] = [];

  constructor(kanban: Kanban, vine: Vine, agents: AgentOrchestrator, projectDir = process.cwd()) {
    this.kanban = kanban;
    this.vine = vine;
    this.agents = agents;
    this.projectDir = projectDir;
  }

  onEvent(listener: (event: GrapevineEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private emit(event: GrapevineEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  async runSprint(): Promise<SprintResult> {
    const sprintNumber = this.vine.getNextSprintNumber();
    this.emit({ type: "sprint:started", sprint: sprintNumber });

    const board = this.kanban.getBoard();
    const identities = this.agents.getIdentities();

    // Step 1: Ask PM to review the board and move cards to "now"
    const sprintReview = await this.agents.chatWithPM(
      `Sprint ${sprintNumber} starting. Look at the current board and:
      1. Move the highest-priority "next" cards to "now" (pick 1-3 cards that should be worked on this sprint)
      2. If any "now" cards are done, move them to "shipped"
      3. Report what's happening this sprint

      Prioritize foundation cards (account structures, project init) before implementation cards.
      Update the board accordingly.`
    );

    // Step 2: Execute work on all "now" cards
    const updatedBoard = this.kanban.getBoard();
    const nowCards = updatedBoard.now;

    const fruitDiffs: string[] = [];
    const skinDiffs: string[] = [];

    for (const card of nowCards) {
      try {
        const agentRole = card.layer === "skin" ? "skin" as const : "juice-fruit" as const;
        const taskDescription = card.description
          ? `${card.title}: ${card.description}`
          : card.title;

        const result = await this.agents.delegateToAgent(agentRole, taskDescription);

        // Track diffs
        if (agentRole === "juice-fruit") {
          fruitDiffs.push(`[${card.title}] ${result.message.slice(0, 300)}`);
        } else {
          skinDiffs.push(`[${card.title}] ${result.message.slice(0, 300)}`);
        }

        // Move completed card to shipped
        this.kanban.moveCard(card.id, "shipped");
      } catch (err: any) {
        // Card stays in "now" if it fails — will be retried next sprint
        this.vine.appendJuice(`[Sprint ${sprintNumber}] Card "${card.title}" failed: ${err.message}`);
      }
    }

    // Step 3: Build the vine node snapshot
    const node: VineNode = {
      sprint: sprintNumber,
      timestamp: new Date().toISOString(),
      pm: identities.pm,
      agents: this.agents.getAllAgents(),
      board: this.kanban.getBoard(),
      blocked: [],
      juiceDiff: `Sprint ${sprintNumber}: ${nowCards.length} card(s) worked`,
      fruitDiff: fruitDiffs.join("\n\n") || "",
      skinDiff: skinDiffs.join("\n\n") || "",
      summary: sprintReview.message,
    };

    // Save the node to the vine
    this.vine.saveNode(node);
    this.vine.appendJuice(
      `\n---\n## Sprint ${sprintNumber} completed\n` +
      `Cards worked: ${nowCards.length}\n` +
      `Shipped: ${nowCards.map((c) => c.title).join(", ") || "none"}\n`
    );

    // Git commit — each sprint is a grape on the vine
    try {
      execSync("git add -A", { cwd: this.projectDir, encoding: "utf-8" });
      const shipped = nowCards.map((c) => c.title).join(", ");
      const msg = `🍇 Sprint ${sprintNumber}: ${shipped || "review only"}`;
      execSync(`git commit -m "${msg}" --allow-empty`, { cwd: this.projectDir, encoding: "utf-8" });
    } catch {
      // Git not initialized or nothing to commit — that's fine
    }

    const finalBoard = this.kanban.getBoard();
    const result: SprintResult = {
      node,
      shippedCount: finalBoard.shipped.length,
      carriedOver: finalBoard.next.length + finalBoard.now.length,
      nextSprintNumber: sprintNumber + 1,
    };

    this.emit({ type: "sprint:completed", node });
    return result;
  }

  start(intervalMinutes: number): void {
    if (this.interval) return;

    console.log(`Sprint engine started — running every ${intervalMinutes} minutes`);

    // Run first sprint immediately
    this.runSprint().catch(console.error);

    this.interval = setInterval(
      () => this.runSprint().catch(console.error),
      intervalMinutes * 60 * 1000
    );
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
      console.log("Sprint engine stopped");
    }
  }

  isRunning(): boolean {
    return this.interval !== null;
  }
}
