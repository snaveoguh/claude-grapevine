import { NextResponse } from "next/server";
import { Kanban, Vine, getDailyTitles } from "@grapevine/core";
import { join } from "path";

function getGrapevineDir(): string {
  return join(process.cwd(), "../../.grapevine");
}

export async function GET() {
  try {
    const dir = getGrapevineDir();
    const kanban = new Kanban(dir);
    const vine = new Vine(dir);
    const titles = getDailyTitles();
    const latestNode = vine.getLatestNode();

    return NextResponse.json({
      board: kanban.getBoard(),
      titles,
      sprint: latestNode ? latestNode.sprint + 1 : 1,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}
