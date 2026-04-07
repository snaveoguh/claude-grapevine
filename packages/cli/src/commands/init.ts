import { Vine, GrapevineConfig } from "@grapevine/core";
import { existsSync } from "fs";
import { join } from "path";

export async function initCommand(projectDir: string = process.cwd()): Promise<void> {
  const grapevineDir = join(projectDir, ".grapevine");

  if (existsSync(grapevineDir)) {
    console.log("  .grapevine/ already exists in this directory.");
    console.log("  Use 'grapevine start' to begin sprinting.");
    return;
  }

  const config: GrapevineConfig = {
    projectName: projectDir.split("/").pop() || "my-project",
    vines: {
      dev: { path: ".grapevine" },
    },
    sprintInterval: 60,
    shipWindow: 10,
    model: "claude-sonnet-4-20250514",
  };

  Vine.init(projectDir, config);

  console.log("");
  console.log("  🍇 Grapevine initialized!");
  console.log("");
  console.log("  Created:");
  console.log("    .grapevine/juice.md       — source of truth");
  console.log("    .grapevine/fruit.md       — code state");
  console.log("    .grapevine/skin.md        — frontend state");
  console.log("    .grapevine/kanban.json    — board state");
  console.log("    .grapevine/nodes/         — sprint snapshots");
  console.log("    grapevine.config.json     — configuration");
  console.log("");
  console.log("  Next steps:");
  console.log("    grapevine chat \"add dark mode\"   — talk to your PM");
  console.log("    grapevine status                 — view the kanban board");
  console.log("    grapevine start                  — begin hourly sprints");
  console.log("");
}
