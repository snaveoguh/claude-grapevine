import { AgentIdentity, AgentResponse, CardUpdate, KanbanBoard, LLMProvider, LLMResponse } from "./types.js";
import { createAgentIdentities } from "./titles.js";
import { Kanban } from "./kanban.js";
import { Vine } from "./vine.js";
import { EventBus } from "./events.js";
import { ToolRegistry, createDefaultToolRegistry } from "./plugins/agent-tools.js";
import { AnthropicProvider } from "./plugins/anthropic.js";

// ── System prompts ──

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
[
  {"action": "create", "card": {"title": "...", "layer": "juice|fruit|skin", "description": "..."}},
  {"action": "move", "cardId": "EXACT_ID_FROM_BOARD", "to": "now"},
  {"action": "complete", "cardId": "EXACT_ID_FROM_BOARD"}
]
</card_updates>

CRITICAL: When moving cards, use the EXACT "id" field from the board JSON above (e.g. "j-proto1", "f-init01"). Do NOT invent IDs.
Only move 1-3 cards to "now" at a time — agents work on "now" cards each sprint.
If no card changes needed, just respond conversationally.`;

const SYSTEM_WORKER = (identity: AgentIdentity, task: string, context: string, projectDir: string) =>
  `You are ${identity.title} (${identity.role} agent) in Claude Grapevine — an autonomous AI development pipeline.

You have tools to read/write files and run shell commands. USE THEM to actually implement the work.
The project root is: ${projectDir}

${identity.role === "juice-fruit"
    ? "You handle state management, business logic, APIs, data models, and backend code. You write actual code files, run builds, and verify your work compiles."
    : "You handle UI components, styles, layouts, animations, and frontend code. You write actual component files, install packages, and verify the UI builds."}

Task: ${task}

Context (from the vine — decisions and prior work):
${context}

IMPORTANT RULES:
- Actually create/edit files using your tools. Do NOT just describe what you would do.
- After writing code, run a build or type-check to verify it compiles.
- Work iteratively: write code, check for errors, fix them.
- When done, summarize what files you created/modified and what the changes do.`;

// ── Main orchestrator class ──

export class AgentOrchestrator {
  private llm: LLMProvider;
  private identities: ReturnType<typeof createAgentIdentities>;
  private kanban: Kanban;
  private vine: Vine;
  private events: EventBus;
  private projectDir: string;
  private toolRegistry: ToolRegistry;
  private subAgents: Map<string, AgentIdentity> = new Map();

  constructor(opts: {
    kanban: Kanban;
    vine: Vine;
    events: EventBus;
    projectDir?: string;
    llm?: LLMProvider;
    toolRegistry?: ToolRegistry;
  }) {
    this.kanban = opts.kanban;
    this.vine = opts.vine;
    this.events = opts.events;
    this.projectDir = opts.projectDir || process.cwd();
    this.llm = opts.llm || new AnthropicProvider("claude-sonnet-4-20250514", opts.events);
    this.toolRegistry = opts.toolRegistry || createDefaultToolRegistry();
    this.identities = createAgentIdentities();
  }

  getIdentities() {
    return this.identities;
  }

  getToolRegistry(): ToolRegistry {
    return this.toolRegistry;
  }

  async chatWithPM(userMessage: string): Promise<AgentResponse> {
    const board = this.kanban.getBoard();
    const juice = this.vine.readJuice();

    const response = await this.llm.chat({
      system: SYSTEM_PM(this.identities.pm.title, board, juice),
      messages: [{ role: "user", content: userMessage }],
      maxTokens: 2048,
    });

    // Parse card updates from response
    const cardUpdates = this.parseCardUpdates(response.text);
    const cleanMessage = response.text.replace(/<card_updates>[\s\S]*?<\/card_updates>/g, "").trim();

    // Apply card updates to kanban
    if (cardUpdates.length > 0) {
      this.kanban.applyUpdates(cardUpdates);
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

    await this.events.emit("agent:working", { agentId: identity.id, cardTitle: task });

    // Agentic loop with tool use
    const messages: unknown[] = [
      { role: "user", content: `Execute this task: ${task}` },
    ];

    let finalText = "";
    let iterations = 0;
    const maxIterations = 25;
    const tools = this.toolRegistry.toAnthropicTools();

    while (iterations < maxIterations) {
      iterations++;

      const response = await this.llm.chat({
        system: SYSTEM_WORKER(identity, task, context.slice(-4000), this.projectDir),
        messages,
        tools,
        maxTokens: 4096,
      });

      if (response.text) {
        finalText = response.text;
      }

      // If no tool use, we're done
      if (response.toolCalls.length === 0 || response.stopReason === "end_turn") {
        break;
      }

      // Execute tool calls
      const toolResults = response.toolCalls.map((call) => {
        const result = this.toolRegistry.execute(call.name, call.input, this.projectDir);
        const truncated = result.length > 8000
          ? result.slice(0, 8000) + "\n... (truncated)"
          : result;
        return {
          type: "tool_result" as const,
          tool_use_id: call.id,
          content: truncated,
        };
      });

      messages.push({ role: "assistant", content: response.rawContent });
      messages.push({ role: "user", content: toolResults });
    }

    // Log work to vine
    const summary = finalText.slice(0, 1000) || `Completed task: ${task}`;
    if (agentRole === "juice-fruit") {
      this.vine.appendJuice(`[${identity.title}] ${task}`);
      this.vine.appendFruit(`[${identity.title}] ${summary}`);
    } else {
      this.vine.appendSkin(`[${identity.title}] ${summary}`);
    }

    await this.events.emit("agent:done", { agentId: identity.id, cardTitle: task, message: finalText });

    return {
      agentId: identity.id,
      message: finalText,
    };
  }

  // ── Matryoshka: spawn sub-agents ──

  spawnSubAgent(parentId: string): AgentIdentity {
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
