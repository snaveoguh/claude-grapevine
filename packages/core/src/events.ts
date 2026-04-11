// ── Grapevine Event Bus ──
// Central pub/sub for all plugin communication

export type GrapevineEventType =
  | "card:created"
  | "card:moved"
  | "card:shipped"
  | "sprint:start"
  | "sprint:end"
  | "agent:working"
  | "agent:done"
  | "agent:failed"
  | "pipeline:idle"
  | "pipeline:running"
  | "api:call";

export interface GrapevineEventData {
  "card:created": { id: string; title: string; layer: string };
  "card:moved": { id: string; from: string; to: string };
  "card:shipped": { id: string; title: string };
  "sprint:start": { sprint: number };
  "sprint:end": { sprint: number; shipped: string[]; summary: string };
  "agent:working": { agentId: string; cardTitle: string };
  "agent:done": { agentId: string; cardTitle: string; message: string };
  "agent:failed": { agentId: string; cardTitle: string; error: string };
  "pipeline:idle": {};
  "pipeline:running": {};
  "api:call": { model: string; inputTokens: number; outputTokens: number };
}

type Listener<T extends GrapevineEventType> = (data: GrapevineEventData[T]) => void | Promise<void>;

export class EventBus {
  private listeners = new Map<string, Set<Function>>();

  on<T extends GrapevineEventType>(event: T, listener: Listener<T>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);

    // Return unsubscribe function
    return () => this.listeners.get(event)?.delete(listener);
  }

  async emit<T extends GrapevineEventType>(event: T, data: GrapevineEventData[T]): Promise<void> {
    const listeners = this.listeners.get(event);
    if (!listeners) return;

    for (const listener of listeners) {
      try {
        await listener(data);
      } catch (err) {
        // Don't let one plugin crash others
        console.error(`[EventBus] Error in ${event} listener:`, err);
      }
    }
  }

  off(event: GrapevineEventType): void {
    this.listeners.delete(event);
  }

  clear(): void {
    this.listeners.clear();
  }
}
