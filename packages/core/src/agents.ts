import Anthropic from "@anthropic-ai/sdk";
import { AgentIdentity, AgentMessage, AgentResponse, CardUpdate, KanbanBoard } from "./types.js";
import { createAgentIdentities } from "./titles.js";
import { Kanban } from "./kanban.js";
import { Vine } from "./vine.js";

const SYSTEM_PM = (title: string, board: KanbanBoard, juice: string) => `You are the PM agent in Claude Grapevine — an eternal AI development pipeline.

Your current title: "${title}" (changes daily, purely cosmetic)

Your job:
1. LISTEN — take user intent, turn it into kanban cards
2. DELEGATE — assign work to Agent 1 (juice + fruit / backend + logic) and Agent 2 (skin / frontend)
3. REPORT — show the board state, narrate what shipped, flag what's blocked

You respond conversationally to the user. When they request work:
- Break it into cards with a title and layer (juice, fruit, or skin)
- Assign cards to the appropriate agent
- Report back with what you've queued

Current kanban board:
${JSON.stringify(board, null, 2)}

Recent juice (source of truth):
${juice.slice(-2000)}

IMPORTANT: Respond with a JSON block at the end of your message wrapped in <card_updates> tags if you need to create or move cards:
<card_updates>
[{"action": "create", "card": {"title": "...", "layer": "juice|fruit|skin"}}, ...]
</card_updates>

If no card changes needed, just respond conversationally.`;

const SYSTEM_WORKER = (identity: AgentIdentity, task: string, context: string) =>
  `You are ${identity.title} (${identity.role} agent) in Claude Grapevine.

Your job: execute the assigned task and report back with results.
${identity.role === "juice-fruit"
    ? "You handle state management, business logic, APIs, data models, and backend code."
    : "You handle UI components, styles, layouts, animations, and frontend code."}

Task: ${task}

Context:
${context}

Respond with:
1. What you did
2. Any changes to log in ${identity.role === "juice-fruit" ? "juice + fruit" : "skin"}
3. Whether the task is complete or needs more work`;

export class AgentOrchestrator {
  private client: Anthropic;
  private model: string;
  private identities: ReturnType<typeof createAgentIdentities>;
  private kanban: Kanban;
  private vine: Vine;
  private subAgents: Map<string, AgentIdentity> = new Map();

  constructor(kanban: Kanban, vine: Vine, model = "claude-sonnet-4-20250514") {
    this.client = new Anthropic();
    this.model = model;
    this.kanban = kanban;
    this.vine = vine;
    this.identities = createAgentIdentities();
  }

  getIdentities() {
    return this.identities;
  }

  async chatWithPM(userMessage: string): Promise<AgentResponse> {
    const board = this.kanban.getBoard();
    const juice = this.vine.readJuice();

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 2048,
      system: SYSTEM_PM(this.identities.pm.title, board, juice),
      messages: [{ role: "user", content: userMessage }],
    });

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    // Parse card updates from response
    const cardUpdates = this.parseCardUpdates(text);
    const cleanMessage = text.replace(/<card_updates>[\s\S]*?<\/card_updates>/g, "").trim();

    // Apply card updates to kanban
    if (cardUpdates.length > 0) {
      this.kanban.applyUpdates(cardUpdates);
      // Log to juice
      const cardSummary = cardUpdates
        .map((u) => `${u.action}: ${u.card?.title || u.cardId}`)
        .join(", ");
      this.vine.appendJuice(`PM created cards: ${cardSummary}`);
    }

    return {
      agentId: "pm",
      message: cleanMessage,
      cardUpdates,
    };
  }

  async delegateToAgent(
    agentRole: "juice-fruit" | "skin",
    task: string
  ): Promise<AgentResponse> {
    const identity = agentRole === "juice-fruit"
      ? this.identities.juiceFruit
      : this.identities.skin;

    const context = agentRole === "juice-fruit"
      ? this.vine.readJuice() + "\n\n" + this.vine.readFruit()
      : this.vine.readSkin();

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 2048,
      system: SYSTEM_WORKER(identity, task, context.slice(-3000)),
      messages: [{ role: "user", content: `Execute this task: ${task}` }],
    });

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    // Log work to appropriate layer
    if (agentRole === "juice-fruit") {
      this.vine.appendJuice(`[${identity.title}] ${task}`);
      this.vine.appendFruit(`[${identity.title}] ${text.slice(0, 500)}`);
    } else {
      this.vine.appendSkin(`[${identity.title}] ${text.slice(0, 500)}`);
    }

    return {
      agentId: identity.id,
      message: text,
    };
  }

  // ── Matryoshka: spawn sub-agents ──

  spawnSubAgent(parentId: string, role: string, task: string): AgentIdentity {
    const parent = parentId === "agent-1"
      ? this.identities.juiceFruit
      : this.identities.skin;

    const subId = `${parentId}-${this.subAgents.size + 1}`;
    const subAgent: AgentIdentity = {
      id: subId,
      role: parent.role,
      title: `${parent.title} (sub-${this.subAgents.size + 1})`,
      parent: parentId,
    };

    this.subAgents.set(subId, subAgent);
    return subAgent;
  }

  collapseSubAgents(parentId: string): void {
    for (const [id, agent] of this.subAgents) {
      if (agent.parent === parentId) {
        this.subAgents.delete(id);
      }
    }
  }

  getAllAgents(): AgentIdentity[] {
    return [
      this.identities.pm,
      this.identities.juiceFruit,
      this.identities.skin,
      ...this.subAgents.values(),
    ];
  }

  private parseCardUpdates(text: string): CardUpdate[] {
    const match = text.match(/<card_updates>([\s\S]*?)<\/card_updates>/);
    if (!match) return [];
    try {
      return JSON.parse(match[1]);
    } catch {
      return [];
    }
  }
}
