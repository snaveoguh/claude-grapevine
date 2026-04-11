import { KanbanCard, VineNode } from "./types.js";
import { Kanban } from "./kanban.js";
import { Vine } from "./vine.js";
import { AgentOrchestrator } from "./agents.js";
import { EventBus } from "./events.js";

export class Pipeline {
  private kanban: Kanban;
  private vine: Vine;
  private agents: AgentOrchestrator;
  private events: EventBus;
  private running = false;
  private paused = false;
  private sprintNumber: number;

  constructor(opts: {
    kanban: Kanban;
    vine: Vine;
    agents: AgentOrchestrator;
    events: EventBus;
  }) {
    this.kanban = opts.kanban;
    this.vine = opts.vine;
    this.agents = opts.agents;
    this.events = opts.events;
    this.sprintNumber = this.vine.getNextSprintNumber();
  }

  isRunning(): boolean {
    return this.running;
  }

  getSprintNumber(): number {
    return this.sprintNumber;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    await this.events.emit("pipeline:running", {});

    try {
      while (!this.paused) {
        const board = this.kanban.getBoard();

        // If nothing in "now", ask PM to review and queue next batch
        if (board.now.length === 0) {
          if (board.next.length === 0) {
            break; // All done
          }

          const shippedTitles = board.shipped.map((c) => c.title).join(", ") || "none yet";
          await this.agents.chatWithPM(
            `Sprint ${this.sprintNumber} planning. Review the board:\n` +
            `- Shipped so far: ${shippedTitles}\n` +
            `- ${board.next.length} cards remaining in "next"\n\n` +
            `Move the next highest-priority 1-3 cards to "now" for the agents to work on.\n` +
            `If you see gaps in the plan, create new cards to fill them.\n` +
            `Consider what depends on what — don't queue work that depends on unshipped cards.`
          );

          const updatedBoard = this.kanban.getBoard();
          if (updatedBoard.now.length === 0) {
            break; // PM didn't queue anything
          }
        }

        // Execute all "now" cards concurrently (matryoshka split)
        const nowBoard = this.kanban.getBoard();
        const nowCards = [...nowBoard.now];

        await this.events.emit("sprint:start", { sprint: this.sprintNumber });

        const allWork = nowCards.map((card, i) => this.executeCard(card, i));
        await Promise.all(allWork);

        // Save vine node
        const shipped = nowCards.map((c) => c.title);
        this.saveVineNode(`Shipped: ${shipped.join(", ")}`, nowCards);

        await this.events.emit("sprint:end", {
          sprint: this.sprintNumber - 1,
          shipped,
          summary: `Sprint ${this.sprintNumber - 1}: ${shipped.join(", ")}`,
        });

        // Log to juice
        this.vine.appendJuice(
          `\n---\n## Sprint ${this.sprintNumber - 1} completed\n` +
          `Shipped: ${shipped.join(", ")}\n`
        );

        // Brief pause between cycles
        await new Promise((r) => setTimeout(r, 2000));
      }
    } finally {
      this.running = false;
      this.paused = false;
      await this.events.emit("pipeline:idle", {});
    }
  }

  private async executeCard(card: KanbanCard, index: number): Promise<void> {
    const agentRole = card.layer === "skin" ? "skin" as const : "juice-fruit" as const;
    const taskDescription = card.description
      ? `${card.title}: ${card.description}`
      : card.title;

    try {
      await this.agents.delegateToAgent(agentRole, taskDescription);
      this.kanban.moveCard(card.id, "shipped");
    } catch (err: any) {
      await this.events.emit("agent:failed", {
        agentId: agentRole === "juice-fruit" ? "agent-1" : "agent-2",
        cardTitle: card.title,
        error: err.message,
      });
      this.vine.appendJuice(`Card "${card.title}" failed: ${err.message}`);
    }
  }

  private saveVineNode(summary: string, shippedCards: KanbanCard[]): void {
    const identities = this.agents.getIdentities();
    const node: VineNode = {
      sprint: this.sprintNumber,
      timestamp: new Date().toISOString(),
      pm: identities.pm,
      agents: this.agents.getAllAgents(),
      board: this.kanban.getBoard(),
      blocked: [],
      juiceDiff: `Sprint ${this.sprintNumber}: ${shippedCards.length} card(s) shipped`,
      fruitDiff: shippedCards.filter((c) => c.layer !== "skin").map((c) => c.title).join(", "),
      skinDiff: shippedCards.filter((c) => c.layer === "skin").map((c) => c.title).join(", "),
      summary,
    };
    this.vine.saveNode(node);
    this.sprintNumber++;
  }
}
