import Anthropic from "@anthropic-ai/sdk";
import { LLMProvider, LLMResponse, GrapevinePlugin, PluginContext } from "../types.js";
import type { EventBus } from "../events.js";

export class AnthropicProvider implements LLMProvider {
  private client: Anthropic;
  private model: string;
  private events?: EventBus;

  constructor(model = "claude-sonnet-4-20250514", events?: EventBus) {
    this.client = new Anthropic();
    this.model = model;
    this.events = events;
  }

  async chat(opts: {
    system: string;
    messages: unknown[];
    tools?: unknown[];
    maxTokens?: number;
  }): Promise<LLMResponse> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: opts.maxTokens || 4096,
      system: opts.system,
      messages: opts.messages as Anthropic.MessageParam[],
      ...(opts.tools && opts.tools.length > 0 ? { tools: opts.tools as Anthropic.Tool[] } : {}),
    });

    const inputTokens = response.usage?.input_tokens || 0;
    const outputTokens = response.usage?.output_tokens || 0;

    // Emit usage event for token tracker
    if (this.events) {
      await this.events.emit("api:call", {
        model: this.model,
        inputTokens,
        outputTokens,
      });
    }

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    const toolCalls = response.content
      .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
      .map((b) => ({
        id: b.id,
        name: b.name,
        input: b.input as Record<string, string>,
      }));

    return {
      text,
      toolCalls,
      stopReason: response.stop_reason || "end_turn",
      usage: { inputTokens, outputTokens },
      rawContent: response.content,
    };
  }
}

export function anthropicPlugin(): GrapevinePlugin {
  return {
    name: "anthropic",
    setup(ctx: PluginContext) {
      console.log(`  [anthropic] Model: ${ctx.config.model}`);
    },
  };
}
