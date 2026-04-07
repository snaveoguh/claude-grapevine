import { VineNode, SprintResult, GrapevineEvent } from "./types.js";
import { Kanban } from "./kanban.js";
import { Vine } from "./vine.js";
import { AgentOrchestrator } from "./agents.js";

export class SprintEngine {
  private kanban: Kanban;
  private vine: Vine;
  private agents: AgentOrchestrator;
  private interval: ReturnType<typeof setInterval> | null = null;
  private listeners: ((event: GrapevineEvent) => void)[] = [];

  constructor(kanban: Kanban, vine: Vine, agents: AgentOrchestrator) {
    this.kanban = kanban;
    this.vine = vine;
    this.agents = agents;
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

    // Ask the three sprint questions via PM
    const sprintReview = await this.agents.chatWithPM(
      `Sprint ${sprintNumber} review. Look at the current board and answer:
      1. What's done? (move to shipped)
      2. What can ship in 10 minutes? (keep in now)
      3. What can't ship yet? (move to next with reason)

      Update the board accordingly.`
    );

    // Build the vine node
    const node: VineNode = {
      sprint: sprintNumber,
      timestamp: new Date().toISOString(),
      pm: identities.pm,
      agents: this.agents.getAllAgents(),
      board: this.kanban.getBoard(),
      blocked: [],
      juiceDiff: `Sprint ${sprintNumber} completed`,
      fruitDiff: "",
      skinDiff: "",
      summary: sprintReview.message,
    };

    // Save the node to the vine
    this.vine.saveNode(node);
    this.vine.appendJuice(`\n---\n## Sprint ${sprintNumber} completed\n${sprintReview.message}\n`);

    const result: SprintResult = {
      node,
      shippedCount: node.board.shipped.length,
      carriedOver: node.board.next.length + node.board.now.length,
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
