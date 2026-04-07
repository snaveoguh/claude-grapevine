import { VineNode, GrapevineConfig } from "./types.js";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "fs";
import { join } from "path";

const DEFAULT_JUICE = `# Juice — Source of Truth

> Every decision, state change, and mutation is logged here.
> This is the single source that everything else derives from.

## Log

`;

const DEFAULT_FRUIT = `# Fruit — Code State

> All code changes, inline with the juice that motivated them.
> Every function traces back to a decision in the juice.

## Changes

`;

const DEFAULT_SKIN = `# Skin — Frontend State

> UI state, components, styles, interactions.
> Always aligned with the fruit underneath.

## Changes

`;

export class Vine {
  private dir: string;

  constructor(grapevineDir: string) {
    this.dir = grapevineDir;
  }

  static init(projectDir: string, config: GrapevineConfig): Vine {
    const dir = join(projectDir, ".grapevine");
    mkdirSync(dir, { recursive: true });
    mkdirSync(join(dir, "nodes"), { recursive: true });

    writeFileSync(join(dir, "juice.md"), DEFAULT_JUICE);
    writeFileSync(join(dir, "fruit.md"), DEFAULT_FRUIT);
    writeFileSync(join(dir, "skin.md"), DEFAULT_SKIN);
    writeFileSync(join(dir, "kanban.json"), JSON.stringify({
      next: [], now: [], shipped: [], updatedAt: new Date().toISOString(),
    }, null, 2));

    writeFileSync(
      join(projectDir, "grapevine.config.json"),
      JSON.stringify(config, null, 2)
    );

    return new Vine(dir);
  }

  exists(): boolean {
    return existsSync(this.dir) && existsSync(join(this.dir, "juice.md"));
  }

  // ── Layer read/write ──

  readJuice(): string {
    return readFileSync(join(this.dir, "juice.md"), "utf-8");
  }

  readFruit(): string {
    return readFileSync(join(this.dir, "fruit.md"), "utf-8");
  }

  readSkin(): string {
    return readFileSync(join(this.dir, "skin.md"), "utf-8");
  }

  appendJuice(entry: string): void {
    const current = this.readJuice();
    const timestamp = new Date().toISOString();
    writeFileSync(
      join(this.dir, "juice.md"),
      current + `\n### ${timestamp}\n${entry}\n`
    );
  }

  appendFruit(entry: string): void {
    const current = this.readFruit();
    const timestamp = new Date().toISOString();
    writeFileSync(
      join(this.dir, "fruit.md"),
      current + `\n### ${timestamp}\n${entry}\n`
    );
  }

  appendSkin(entry: string): void {
    const current = this.readSkin();
    const timestamp = new Date().toISOString();
    writeFileSync(
      join(this.dir, "skin.md"),
      current + `\n### ${timestamp}\n${entry}\n`
    );
  }

  // ── Nodes ──

  saveNode(node: VineNode): void {
    const filename = `sprint-${String(node.sprint).padStart(3, "0")}.json`;
    writeFileSync(
      join(this.dir, "nodes", filename),
      JSON.stringify(node, null, 2)
    );
  }

  getLatestNode(): VineNode | null {
    const nodesDir = join(this.dir, "nodes");
    if (!existsSync(nodesDir)) return null;

    const files = readdirSync(nodesDir)
      .filter((f) => f.endsWith(".json"))
      .sort();

    if (files.length === 0) return null;

    const latest = files[files.length - 1];
    return JSON.parse(readFileSync(join(nodesDir, latest), "utf-8"));
  }

  getNextSprintNumber(): number {
    const latest = this.getLatestNode();
    return latest ? latest.sprint + 1 : 1;
  }

  getAllNodes(): VineNode[] {
    const nodesDir = join(this.dir, "nodes");
    if (!existsSync(nodesDir)) return [];

    return readdirSync(nodesDir)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => JSON.parse(readFileSync(join(nodesDir, f), "utf-8")));
  }

  getDir(): string {
    return this.dir;
  }
}
