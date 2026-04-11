import { ToolDefinition, GrapevinePlugin, PluginContext } from "../types.js";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "fs";
import { join, dirname } from "path";
import { execSync } from "child_process";

export class ToolRegistry {
  private tools = new Map<string, ToolDefinition>();

  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  unregister(name: string): void {
    this.tools.delete(name);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  getAll(): ToolDefinition[] {
    return [...this.tools.values()];
  }

  // Convert to Anthropic tool format
  toAnthropicTools(): unknown[] {
    return this.getAll().map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema,
    }));
  }

  execute(name: string, input: Record<string, string>, projectDir: string): string {
    const tool = this.tools.get(name);
    if (!tool) return `Error: Unknown tool: ${name}`;
    try {
      return tool.handler(input, projectDir);
    } catch (err: any) {
      return `Error: ${err.message}`;
    }
  }
}

// ── Built-in tool definitions ──

function resolvePath(path: string, projectDir: string): string {
  if (!path) return projectDir;
  return path.startsWith("/") ? path : join(projectDir, path);
}

export const readFileTool: ToolDefinition = {
  name: "read_file",
  description: "Read the contents of a file. Returns the full file content as text.",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Relative or absolute file path to read" },
    },
    required: ["path"],
  },
  handler: (input, projectDir) => {
    const fullPath = resolvePath(input.path, projectDir);
    if (!existsSync(fullPath)) return `Error: File not found: ${input.path}`;
    return readFileSync(fullPath, "utf-8");
  },
};

export const writeFileTool: ToolDefinition = {
  name: "write_file",
  description: "Write content to a file. Creates parent directories if needed. Overwrites existing files.",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Relative or absolute file path to write" },
      content: { type: "string", description: "The full file content to write" },
    },
    required: ["path", "content"],
  },
  handler: (input, projectDir) => {
    const fullPath = resolvePath(input.path, projectDir);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, input.content);
    return `File written: ${input.path}`;
  },
};

export const listFilesTool: ToolDefinition = {
  name: "list_files",
  description: "List files and directories at a path. Returns names with / suffix for directories.",
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Directory path to list (default: project root)" },
    },
    required: [],
  },
  handler: (input, projectDir) => {
    const fullPath = resolvePath(input.path, projectDir);
    if (!existsSync(fullPath)) return `Error: Directory not found: ${input.path || "."}`;
    const entries = readdirSync(fullPath).map((name) => {
      const stat = statSync(join(fullPath, name));
      return stat.isDirectory() ? `${name}/` : name;
    });
    return entries.join("\n") || "(empty directory)";
  },
};

export const runCommandTool: ToolDefinition = {
  name: "run_command",
  description: "Run a shell command and return stdout+stderr. Commands run in the project root directory.",
  inputSchema: {
    type: "object",
    properties: {
      command: { type: "string", description: "Shell command to execute" },
    },
    required: ["command"],
  },
  handler: (input, projectDir) => {
    const result = execSync(input.command, {
      cwd: projectDir,
      encoding: "utf-8",
      timeout: 120_000,
      maxBuffer: 1024 * 1024,
      env: { ...process.env },
    });
    return result || "(no output)";
  },
};

// ── Default tool set ──

export function createDefaultToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry();
  registry.register(readFileTool);
  registry.register(writeFileTool);
  registry.register(listFilesTool);
  registry.register(runCommandTool);
  return registry;
}

// ── Plugin wrapper ──

export function agentToolsPlugin(customTools?: ToolDefinition[]): GrapevinePlugin {
  return {
    name: "agent-tools",
    setup(ctx: PluginContext) {
      // Tools are registered via the ToolRegistry, not events
      // This plugin just validates config
      const allowedTools = ctx.config.plugins?.tools as string[] | undefined;
      if (allowedTools) {
        // Config can restrict which tools are available
        console.log(`  [agent-tools] Enabled: ${allowedTools.join(", ")}`);
      }
    },
  };
}
