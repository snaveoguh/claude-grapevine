import { KanbanBoard, KanbanCard, KanbanColumn, CardUpdate, GrapevineEvent } from "./types.js";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";

export class Kanban {
  private board: KanbanBoard;
  private filePath: string;
  private listeners: ((event: GrapevineEvent) => void)[] = [];

  constructor(grapevineDir: string) {
    this.filePath = join(grapevineDir, "kanban.json");
    this.board = this.load();
  }

  private load(): KanbanBoard {
    if (existsSync(this.filePath)) {
      return JSON.parse(readFileSync(this.filePath, "utf-8"));
    }
    return { next: [], now: [], shipped: [], updatedAt: new Date().toISOString() };
  }

  private save(): void {
    this.board.updatedAt = new Date().toISOString();
    writeFileSync(this.filePath, JSON.stringify(this.board, null, 2));
  }

  private emit(event: GrapevineEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  onEvent(listener: (event: GrapevineEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  getBoard(): KanbanBoard {
    return structuredClone(this.board);
  }

  addCard(title: string, layer: KanbanCard["layer"], description?: string): KanbanCard {
    const card: KanbanCard = {
      id: randomUUID().slice(0, 8),
      title,
      layer,
      description,
      column: "next",
      created: new Date().toISOString(),
    };
    this.board.next.push(card);
    this.save();
    this.emit({ type: "card:created", card });
    return card;
  }

  moveCard(cardId: string, to: KanbanColumn): KanbanCard | null {
    for (const col of ["next", "now", "shipped"] as KanbanColumn[]) {
      const idx = this.board[col].findIndex((c) => c.id === cardId);
      if (idx !== -1) {
        const [card] = this.board[col].splice(idx, 1);
        const from = card.column;
        card.column = to;
        if (to === "shipped") card.shippedAt = new Date().toISOString();
        this.board[to].push(card);
        this.save();
        this.emit({ type: "card:moved", cardId, from, to });
        return card;
      }
    }
    return null;
  }

  assignCard(cardId: string, agentId: string): void {
    const card = this.findCard(cardId);
    if (card) {
      card.assignedTo = agentId;
      this.save();
    }
  }

  findCard(cardId: string): KanbanCard | null {
    for (const col of ["next", "now", "shipped"] as KanbanColumn[]) {
      const card = this.board[col].find((c) => c.id === cardId);
      if (card) return card;
    }
    return null;
  }

  applyUpdates(updates: CardUpdate[]): void {
    for (const update of updates) {
      switch (update.action) {
        case "create":
          if (update.card) this.addCard(update.card.title, update.card.layer, update.card.description);
          break;
        case "move":
          if (update.cardId && update.to) this.moveCard(update.cardId, update.to);
          break;
        case "complete":
          if (update.cardId) this.moveCard(update.cardId, "shipped");
          break;
      }
    }
  }

  // Sprint helpers
  getShippable(shipWindowMinutes: number): KanbanCard[] {
    // Cards in "now" that could ship within the window
    return this.board.now.filter((card) => {
      // All "now" cards are candidates for shipping
      return true;
    });
  }

  clearShipped(): KanbanCard[] {
    const shipped = [...this.board.shipped];
    this.board.shipped = [];
    this.save();
    return shipped;
  }
}
