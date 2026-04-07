import { NextRequest } from "next/server";
import { Kanban } from "@grapevine/core";
import { join } from "path";

function getGrapevineDir(): string {
  return join(process.cwd(), "../../.grapevine");
}

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send board state every 3 seconds
      const interval = setInterval(() => {
        try {
          const dir = getGrapevineDir();
          const kanban = new Kanban(dir);
          const board = kanban.getBoard();
          const data = JSON.stringify({ type: "board:update", board });
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch {
          // ignore read errors during polling
        }
      }, 3000);

      // Clean up on close
      req.signal.addEventListener("abort", () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
