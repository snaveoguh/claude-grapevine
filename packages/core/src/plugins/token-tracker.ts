import { TokenUsage, GrapevinePlugin, PluginContext } from "../types.js";

// Model pricing per million tokens (USD)
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "claude-sonnet-4-20250514": { input: 3, output: 15 },
  "claude-opus-4-20250514": { input: 15, output: 75 },
  "claude-haiku-4-5-20251001": { input: 0.80, output: 4 },
};

export class TokenTracker {
  private totalInput = 0;
  private totalOutput = 0;
  private totalCalls = 0;
  private sprintInput = 0;
  private sprintOutput = 0;
  private sprintCalls = 0;
  private model: string;

  constructor(model = "claude-sonnet-4-20250514") {
    this.model = model;
  }

  track(inputTokens: number, outputTokens: number): void {
    this.totalInput += inputTokens;
    this.totalOutput += outputTokens;
    this.totalCalls++;
    this.sprintInput += inputTokens;
    this.sprintOutput += outputTokens;
    this.sprintCalls++;
  }

  private estimateCost(input: number, output: number): number {
    const pricing = MODEL_PRICING[this.model] || MODEL_PRICING["claude-sonnet-4-20250514"];
    return (input / 1_000_000) * pricing.input + (output / 1_000_000) * pricing.output;
  }

  getUsage(): TokenUsage {
    return {
      inputTokens: this.totalInput,
      outputTokens: this.totalOutput,
      totalTokens: this.totalInput + this.totalOutput,
      apiCalls: this.totalCalls,
      estimatedCostUsd: this.estimateCost(this.totalInput, this.totalOutput),
    };
  }

  getSprintUsage(): TokenUsage {
    return {
      inputTokens: this.sprintInput,
      outputTokens: this.sprintOutput,
      totalTokens: this.sprintInput + this.sprintOutput,
      apiCalls: this.sprintCalls,
      estimatedCostUsd: this.estimateCost(this.sprintInput, this.sprintOutput),
    };
  }

  resetSprint(): void {
    this.sprintInput = 0;
    this.sprintOutput = 0;
    this.sprintCalls = 0;
  }

  formatUsage(usage?: TokenUsage): string {
    const u = usage || this.getUsage();
    return `${u.totalTokens.toLocaleString()} tokens | ${u.apiCalls} calls | ~$${u.estimatedCostUsd.toFixed(2)}`;
  }
}

export function tokenTrackerPlugin(): GrapevinePlugin & { tracker: TokenTracker } {
  const tracker = new TokenTracker();

  return {
    name: "token-tracker",
    tracker,
    setup(ctx: PluginContext) {
      tracker["model"] = ctx.config.model;

      // Listen for API calls and track usage
      ctx.events.on("api:call", (data) => {
        tracker.track(data.inputTokens, data.outputTokens);
      });

      // Reset sprint usage on sprint start
      ctx.events.on("sprint:start", () => {
        tracker.resetSprint();
      });

      console.log(`  [token-tracker] Enabled`);
    },
  };
}
