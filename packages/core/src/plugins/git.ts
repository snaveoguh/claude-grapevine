import { GrapevinePlugin, PluginContext } from "../types.js";
import { execSync } from "child_process";

export function gitPlugin(): GrapevinePlugin {
  let projectDir = "";

  return {
    name: "git",
    setup(ctx: PluginContext) {
      projectDir = ctx.projectDir;

      // Auto-commit on sprint end
      ctx.events.on("sprint:end", (data) => {
        try {
          execSync("git add -A", { cwd: projectDir, encoding: "utf-8" });
          const msg = `🍇 Sprint ${data.sprint}: ${data.shipped.join(", ") || "review only"}`;
          execSync(`git commit -m ${JSON.stringify(msg)} --allow-empty`, {
            cwd: projectDir,
            encoding: "utf-8",
          });
        } catch {
          // Git not initialized or nothing to commit
        }
      });

      console.log(`  [git] Auto-commit on sprint end`);
    },
  };
}
