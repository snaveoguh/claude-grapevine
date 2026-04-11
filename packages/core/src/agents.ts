import Anthropic from "@anthropic-ai/sdk";
import { AgentIdentity, AgentMessage, AgentResponse, CardUpdate, KanbanBoard, TokenUsage } from "./types.js";
import { createAgentIdentities } from "./titles.js";
import { Kanban } from "./kanban.js";
import { Vine } from "./vine.js";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "fs";
import { join, dirname } from "path";
import { execSync } from "child_process";

// ── Tool definitions for worker agents ──

const WORKER_TOOLS: Anthropic.Tool[] = [
  {
    name: "read_file",
    description: "Read the contents of a file. Returns the full file content as text.",
    input_schema: {
      type: "object" as const,
      properties: {
        path: { type: "string", description: "Relative or absolute file path to read" },
      },
      required: ["path"],
    },
  },
  {
    name: "write_file",
    description: "Write content to a file. Creates parent directories if needed. Overwrites existing files.",
    input_schema: {
      type: "object" as const,
      properties: {
        path: { type: "string", description: "Relative or absolute file path to write" },
        content: { type: "string", description: "The full file content to write" },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "list_files",
    description: "List files and directories at a path. Returns names with / suffix for directories.",
    input_schema: {
      type: "object" as const,
      properties: {
        path: { type: "string", description: "Directory path to list (default: project root)" },
      },
      required: [],
    },
  },
  {
    name: "run_command",
    description: "Run a shell command and return stdout+stderr. Use for builds, tests, installs, git, etc. Commands run in the project root directory.",
    input_schema: {
      type: "object" as const,
      properties: {
        command: { type: "string", description: "Shell command to execute" },
      },
      required: ["command"],
    },
  },
];

// ── Tool execution ──

function executeTool(name: string, input: Record<string, string>, projectDir: string): string {
  const resolvePath = (p: string) => {
    if (!p) return projectDir;
    return p.startsWith("/") ? p : join(projectDir, p);
  };

  try {
    switch (name) {
      case "read_file": {
        const fullPath = resolvePath(input.path);
        if (!existsSync(fullPath)) return `Error: File not found: ${input.path}`;
        return readFileSync(fullPath, "utf-8");
      }

      case "write_file": {
        const fullPath = resolvePath(input.path);
        mkdirSync(dirname(fullPath), { recursive: true });
        writeFileSync(fullPath, input.content);
        return `File written: ${input.path}`;
      }

      case "list_files": {
        const fullPath = resolvePath(input.path);
        if (!existsSync(fullPath)) return `Error: Directory not found: ${input.path || "."}`;
        const entries = readdirSync(fullPath).map((name) => {
          const stat = statSync(join(fullPath, name));
          return stat.isDirectory() ? `${name}/` : name;
        });
        return entries.join("\n") || "(empty directory)";
      }

      case "run_command": {
        const result = execSync(input.command, {
          cwd: projectDir,
          encoding: "utf-8",
          timeout: 120_000,
          maxBuffer: 1024 * 1024,
          env: { ...process.env },
        });
        return result || "(no output)";
      }

      default:
        return `Error: Unknown tool: ${name}`;
    }
  } catch (err: any) {
    return `Error: ${err.message}`;
  }
}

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

// Model pricing per million tokens (USD)
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "claude-sonnet-4-20250514": { input: 3, output: 15 },
  "claude-opus-4-20250514": { input: 15, output: 75 },
  "claude-haiku-4-5-20251001": { input: 0.80, output: 4 },
};

export class AgentOrchestrator {
  private client: Anthropic;
  private model: string;
  private identities: ReturnType<typeof createAgentIdentities>;
  private kanban: Kanban;
  private vine: Vine;
  private projectDir: string;
  private subAgents: Map<string, AgentIdentity> = new Map();

  // Token tracking
  private totalInputTokens = 0;
  private totalOutputTokens = 0;
  private totalApiCalls = 0;
  private sprintInputTokens = 0;
  private sprintOutputTokens = 0;
  private sprintApiCalls = 0;

  constructor(kanban: Kanban, vine: Vine, model = "claude-sonnet-4-20250514", projectDir = process.cwd()) {
    this.client = new Anthropic();
    this.model = model;
    this.kanban = kanban;
    this.vine = vine;
    this.projectDir = projectDir;
    this.identities = createAgentIdentities();
  }

  private trackUsage(response: Anthropic.Message) {
    const input = response.usage?.input_tokens || 0;
    const output = response.usage?.output_tokens || 0;
    this.totalInputTokens += input;
    this.totalOutputTokens += output;
    this.totalApiCalls++;
    this.sprintInputTokens += input;
    this.sprintOutputTokens += output;
    this.sprintApiCalls++;
  }

  private estimateCost(inputTokens: number, outputTokens: number): number {
    const pricing = MODEL_PRICING[this.model] || MODEL_PRICING["claude-sonnet-4-20250514"];
    return (inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output;
  }

  getUsage(): TokenUsage {
    return {
      inputTokens: this.totalInputTokens,
      outputTokens: this.totalOutputTokens,
      totalTokens: this.totalInputTokens + this.totalOutputTokens,
      apiCalls: this.totalApiCalls,
      estimatedCostUsd: this.estimateCost(this.totalInputTokens, this.totalOutputTokens),
    };
  }

  getSprintUsage(): TokenUsage {
    return {
      inputTokens: this.sprintInputTokens,
      outputTokens: this.sprintOutputTokens,
      totalTokens: this.sprintInputTokens + this.sprintOutputTokens,
      apiCalls: this.sprintApiCalls,
      estimatedCostUsd: this.estimateCost(this.sprintInputTokens, this.sprintOutputTokens),
    };
  }

  resetSprintUsage() {
    this.sprintInputTokens = 0;
    this.sprintOutputTokens = 0;
    this.sprintApiCalls = 0;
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
    this.trackUsage(response);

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

    // Agentic loop with tool use
    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: `Execute this task: ${task}` },
    ];

    let finalText = "";
    let iterations = 0;
    const maxIterations = 25;

    while (iterations < maxIterations) {
      iterations++;

      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 4096,
        system: SYSTEM_WORKER(identity, task, context.slice(-4000), this.projectDir),
        tools: WORKER_TOOLS,
        messages,
      });
      this.trackUsage(response);

      // Collect any text blocks from this response
      const textParts = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text);

      if (textParts.length > 0) {
        finalText = textParts.join("");
      }

      // If no tool use, we're done
      const toolUseBlocks = response.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === "tool_use"
      );

      if (toolUseBlocks.length === 0 || response.stop_reason === "end_turn") {
        break;
      }

      // Execute all tool calls and build tool results
      const toolResults: Anthropic.ToolResultBlockParam[] = toolUseBlocks.map((toolUse) => {
        const result = executeTool(toolUse.name, toolUse.input as Record<string, string>, this.projectDir);
        // Truncate very large outputs
        const truncated = result.length > 8000
          ? result.slice(0, 8000) + "\n... (truncated)"
          : result;
        return {
          type: "tool_result" as const,
          tool_use_id: toolUse.id,
          content: truncated,
        };
      });

      // Add assistant response and tool results to conversation
      messages.push({ role: "assistant", content: response.content });
      messages.push({ role: "user", content: toolResults });
    }

    // Log work to appropriate vine layer
    const summary = finalText.slice(0, 1000) || `Completed task: ${task}`;
    if (agentRole === "juice-fruit") {
      this.vine.appendJuice(`[${identity.title}] ${task}`);
      this.vine.appendFruit(`[${identity.title}] ${summary}`);
    } else {
      this.vine.appendSkin(`[${identity.title}] ${summary}`);
    }

    return {
      agentId: identity.id,
      message: finalText,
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
