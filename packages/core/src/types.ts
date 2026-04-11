// ── Kanban ──

export type KanbanColumn = "next" | "now" | "shipped";

export interface KanbanCard {
  id: string;
  title: string;
  description?: string;
  layer: "juice" | "fruit" | "skin";
  column: KanbanColumn;
  assignedTo?: string;
  created: string;
  shippedAt?: string;
}

export interface KanbanBoard {
  next: KanbanCard[];
  now: KanbanCard[];
  shipped: KanbanCard[];
  updatedAt: string;
}

// ── Agents ──

export interface AgentIdentity {
  id: string;
  role: "pm" | "juice-fruit" | "skin";
  title: string; // comedic daily title
  parent?: string; // matryoshka: parent agent id
}

export interface AgentMessage {
  from: string; // agent id or "user"
  to: string;
  content: string;
  timestamp: string;
}

export interface AgentResponse {
  agentId: string;
  message: string;
  cardUpdates?: CardUpdate[];
  spawnSubAgents?: { role: string; task: string }[];
}

export interface CardUpdate {
  action: "create" | "move" | "complete";
  card?: Partial<KanbanCard> & { title: string; layer: KanbanCard["layer"] };
  cardId?: string;
  to?: KanbanColumn;
}

// ── Vine ──

export interface VineNode {
  sprint: number;
  timestamp: string;
  pm: AgentIdentity;
  agents: AgentIdentity[];
  board: KanbanBoard;
  blocked: { cardId: string; reason: string }[];
  juiceDiff: string;
  fruitDiff: string;
  skinDiff: string;
  summary: string;
}

// ── Sprint ──

export interface SprintResult {
  node: VineNode;
  shippedCount: number;
  carriedOver: number;
  nextSprintNumber: number;
}

// ── Config ──

export interface GrapevineConfig {
  projectName: string;
  vines: {
    dev: { path: string };
    prod?: { path: string };
    github?: { repo: string; branch: string };
  };
  telegram?: {
    botToken: string;
    chatId: string;
  };
  plugins?: {
    git?: boolean;
    tokenTracker?: boolean;
    tools?: string[];
    [key: string]: unknown;
  };
  sprintInterval: number; // minutes, default 60
  shipWindow: number; // minutes, default 10
  model: string; // claude model id
}

// ── Plugins ──

import type { EventBus } from "./events.js";
import type { Vine } from "./vine.js";
import type { Kanban } from "./kanban.js";

export interface PluginContext {
  vine: Vine;
  kanban: Kanban;
  events: EventBus;
  config: GrapevineConfig;
  projectDir: string;
}

export interface GrapevinePlugin {
  name: string;
  setup(ctx: PluginContext): void | Promise<void>;
}

// ── Tool System ──

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (input: Record<string, string>, projectDir: string) => string;
}

// ── LLM Provider ──

export interface LLMResponse {
  text: string;
  toolCalls: { id: string; name: string; input: Record<string, string> }[];
  stopReason: string;
  usage: { inputTokens: number; outputTokens: number };
  rawContent: unknown[];
}

export interface LLMProvider {
  chat(opts: {
    system: string;
    messages: unknown[];
    tools?: unknown[];
    maxTokens?: number;
  }): Promise<LLMResponse>;
}

// ── Token Usage ──

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  apiCalls: number;
  estimatedCostUsd: number;
}

// ── Events (for real-time updates) ──

export type GrapevineEvent =
  | { type: "card:created"; card: KanbanCard }
  | { type: "card:moved"; cardId: string; from: KanbanColumn; to: KanbanColumn }
  | { type: "card:completed"; cardId: string }
  | { type: "sprint:started"; sprint: number }
  | { type: "sprint:completed"; node: VineNode }
  | { type: "agent:message"; message: AgentMessage }
  | { type: "agent:spawned"; agent: AgentIdentity }
  | { type: "agent:collapsed"; agentId: string; into: string };
