import { NextRequest, NextResponse } from "next/server";
import { Kanban, Vine, AgentOrchestrator } from "@grapevine/core";
import { join } from "path";
import { readFileSync } from "fs";

function getGrapevineDir(): string {
  return join(process.cwd(), "../../.grapevine");
}

function getConfig() {
  const configPath = join(process.cwd(), "../../grapevine.config.json");
  return JSON.parse(readFileSync(configPath, "utf-8"));
}

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json();
    if (!message) {
      return NextResponse.json({ error: "No message provided" }, { status: 400 });
    }

    const dir = getGrapevineDir();
    const config = getConfig();
    const kanban = new Kanban(dir);
    const vine = new Vine(dir);
    const agents = new AgentOrchestrator(kanban, vine, config.model);

    const response = await agents.chatWithPM(message);

    return NextResponse.json({
      message: response.message,
      cardUpdates: response.cardUpdates,
      board: kanban.getBoard(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}
