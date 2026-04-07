"use client";

import { useState, useEffect, useRef, FormEvent } from "react";

interface KanbanCard {
  id: string;
  title: string;
  layer: "juice" | "fruit" | "skin";
  column: string;
  assignedTo?: string;
  shippedAt?: string;
}

interface Board {
  next: KanbanCard[];
  now: KanbanCard[];
  shipped: KanbanCard[];
  updatedAt: string;
}

interface Titles {
  pm: string;
  juiceFruit: string;
  skin: string;
}

const LAYER_COLORS: Record<string, string> = {
  juice: "#a855f7",
  fruit: "#22c55e",
  skin: "#3b82f6",
};

function Card({ card }: { card: KanbanCard }) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.04)",
        borderRadius: 8,
        padding: "8px 12px",
        marginBottom: 6,
        borderLeft: `3px solid ${LAYER_COLORS[card.layer]}`,
        fontSize: 13,
        color: "#ccc",
        transition: "background 0.2s",
      }}
    >
      {card.title}
    </div>
  );
}

function Column({
  title,
  cards,
  color,
  subtitle,
}: {
  title: string;
  cards: KanbanCard[];
  color: string;
  subtitle?: string;
}) {
  return (
    <div
      style={{
        flex: 1,
        background: "rgba(255,255,255,0.02)",
        borderRadius: 12,
        padding: 16,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
      }}
    >
      <div
        style={{
          fontSize: 10,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.15em",
          color,
          marginBottom: 4,
        }}
      >
        {title} ({cards.length})
      </div>
      {subtitle && (
        <div style={{ fontSize: 10, color: `${color}66`, marginBottom: 12 }}>
          {subtitle}
        </div>
      )}
      <div style={{ flex: 1, overflowY: "auto", marginTop: 8 }}>
        {cards.length === 0 ? (
          <div style={{ fontSize: 12, color: "#333", padding: "8px 0" }}>
            (empty)
          </div>
        ) : (
          cards.map((card) => <Card key={card.id} card={card} />)
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [board, setBoard] = useState<Board>({
    next: [],
    now: [],
    shipped: [],
    updatedAt: "",
  });
  const [titles, setTitles] = useState<Titles>({
    pm: "",
    juiceFruit: "",
    skin: "",
  });
  const [message, setMessage] = useState("");
  const [pmResponse, setPmResponse] = useState("");
  const [sending, setSending] = useState(false);
  const [vine, setVine] = useState<"dev" | "prod" | "github">("dev");
  const [sprintNum, setSprintNum] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch board state
  useEffect(() => {
    async function fetchBoard() {
      try {
        const res = await fetch("/api/board");
        if (res.ok) {
          const data = await res.json();
          setBoard(data.board);
          setTitles(data.titles);
          setSprintNum(data.sprint);
        }
      } catch {}
    }
    fetchBoard();
    const interval = setInterval(fetchBoard, 3000);
    return () => clearInterval(interval);
  }, []);

  // SSE for real-time events
  useEffect(() => {
    const source = new EventSource("/api/events");
    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "board:update") {
          setBoard(data.board);
        }
      } catch {}
    };
    return () => source.close();
  }, []);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!message.trim() || sending) return;

    setSending(true);
    setPmResponse("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setPmResponse(data.message);
        setBoard(data.board);
      }
    } catch {
      setPmResponse("Connection error");
    }

    setMessage("");
    setSending(false);
    inputRef.current?.focus();
  }

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        padding: 16,
        gap: 12,
        maxWidth: 1200,
        margin: "0 auto",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: "0.05em" }}>
            🍇 GRAPEVINE
          </span>
          <span style={{ fontSize: 11, color: "#666" }}>
            Sprint #{sprintNum}
          </span>
          <span
            style={{
              fontSize: 9,
              background: "#22c55e20",
              color: "#22c55e80",
              padding: "2px 8px",
              borderRadius: 99,
            }}
          >
            live
          </span>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 11, color: "#444" }}>
          {(["dev", "prod", "github"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVine(v)}
              style={{
                background: "none",
                border: "none",
                color: vine === v ? "#888" : "#333",
                textDecoration: vine === v ? "underline" : "none",
                textUnderlineOffset: 3,
                cursor: "pointer",
                fontSize: 11,
              }}
            >
              {v} vine
            </button>
          ))}
        </div>
      </div>

      {/* Kanban Board */}
      <div style={{ flex: 1, display: "flex", gap: 12, minHeight: 0 }}>
        <Column title="Next" cards={board.next} color="#888" />
        <Column
          title="Now"
          cards={board.now}
          color="#f59e0b"
          subtitle={board.now.length > 0 ? "ships soon" : undefined}
        />
        <Column title="Shipped" cards={board.shipped} color="#22c55e" />
      </div>

      {/* PM Response */}
      {pmResponse && (
        <div
          style={{
            fontSize: 12,
            color: "#888",
            background: "rgba(255,255,255,0.03)",
            borderRadius: 8,
            padding: "8px 12px",
            maxHeight: 60,
            overflowY: "auto",
          }}
        >
          <span style={{ color: "#f59e0b80", marginRight: 6 }}>PM:</span>
          {pmResponse}
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSend} style={{ display: "flex", gap: 8 }}>
        <input
          ref={inputRef}
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="message your PM..."
          disabled={sending}
          style={{
            flex: 1,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 99,
            padding: "10px 20px",
            color: "#e5e5e5",
            fontSize: 13,
            outline: "none",
          }}
        />
        <button
          type="submit"
          disabled={sending || !message.trim()}
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "none",
            borderRadius: 99,
            padding: "10px 16px",
            color: "#888",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          {sending ? "..." : "→"}
        </button>
      </form>

      {/* Footer */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 10,
          color: "#333",
        }}
      >
        <div style={{ display: "flex", gap: 12 }}>
          <span>
            <span style={{ color: LAYER_COLORS.juice }}>●</span> juice
          </span>
          <span>
            <span style={{ color: LAYER_COLORS.fruit }}>●</span> fruit
          </span>
          <span>
            <span style={{ color: LAYER_COLORS.skin }}>●</span> skin
          </span>
        </div>
        <div>PM: &quot;{titles.pm}&quot;</div>
      </div>
    </div>
  );
}
