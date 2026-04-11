"use client";

import { useState, useEffect } from "react";

// ── Interactive Demo State ──

interface DemoCard {
  id: string;
  title: string;
  layer: "juice" | "fruit" | "skin";
}

const DEMO_SEQUENCE: { action: string; card: DemoCard; delay: number }[] = [
  { action: "next", card: { id: "1", title: "dark mode tokens", layer: "juice" }, delay: 0 },
  { action: "next", card: { id: "2", title: "theme context provider", layer: "fruit" }, delay: 400 },
  { action: "next", card: { id: "3", title: "toggle component", layer: "skin" }, delay: 800 },
  { action: "now", card: { id: "1", title: "dark mode tokens", layer: "juice" }, delay: 2000 },
  { action: "now", card: { id: "2", title: "theme context provider", layer: "fruit" }, delay: 2400 },
  { action: "shipped", card: { id: "1", title: "dark mode tokens", layer: "juice" }, delay: 4000 },
  { action: "now", card: { id: "3", title: "toggle component", layer: "skin" }, delay: 4400 },
  { action: "shipped", card: { id: "2", title: "theme context provider", layer: "fruit" }, delay: 5500 },
  { action: "shipped", card: { id: "3", title: "toggle component", layer: "skin" }, delay: 6800 },
];

const LAYER_COLORS: Record<string, string> = {
  juice: "#a855f7",
  fruit: "#22c55e",
  skin: "#3b82f6",
};

const PM_TITLES = [
  "Chief Narrative Officer",
  "Director of Saying Things Twice",
  "VP of Vibes & Velocity",
  "Head of Productive Anxiety",
  "Senior Alignment Whisperer",
  "Principal Scope Creep Wrangler",
];

function DemoKanban() {
  const [next, setNext] = useState<DemoCard[]>([]);
  const [now, setNow] = useState<DemoCard[]>([]);
  const [shipped, setShipped] = useState<DemoCard[]>([]);
  const [sprint, setSprint] = useState(47);
  const [pmTitle, setPmTitle] = useState(PM_TITLES[0]);
  const [isRunning, setIsRunning] = useState(false);
  const [chatMsg, setChatMsg] = useState("");
  const [pmReply, setPmReply] = useState("");

  function reset() {
    setNext([]);
    setNow([]);
    setShipped([]);
    setChatMsg("");
    setPmReply("");
  }

  function runDemo() {
    if (isRunning) return;
    setIsRunning(true);
    reset();
    setSprint((s) => s + 1);
    setPmTitle(PM_TITLES[Math.floor(Math.random() * PM_TITLES.length)]);

    // Simulate typing
    const msg = "I need dark mode for the settings page";
    let i = 0;
    const typeInterval = setInterval(() => {
      setChatMsg(msg.slice(0, i + 1));
      i++;
      if (i >= msg.length) clearInterval(typeInterval);
    }, 30);

    // PM reply after typing
    setTimeout(() => {
      setPmReply("On it. Breaking this into 3 cards — tokens (juice), context provider (fruit), and toggle component (skin). Assigning to agents now.");
    }, 1400);

    // Run card animations
    for (const step of DEMO_SEQUENCE) {
      setTimeout(() => {
        if (step.action === "next") {
          setNext((prev) => [...prev, step.card]);
        } else if (step.action === "now") {
          setNext((prev) => prev.filter((c) => c.id !== step.card.id));
          setNow((prev) => [...prev, step.card]);
        } else if (step.action === "shipped") {
          setNow((prev) => prev.filter((c) => c.id !== step.card.id));
          setShipped((prev) => [...prev, step.card]);
        }
      }, step.delay + 2000);
    }

    setTimeout(() => setIsRunning(false), 9000);
  }

  function DemoCard({ card }: { card: DemoCard }) {
    return (
      <div
        style={{
          background: "rgba(255,255,255,0.04)",
          borderRadius: 6,
          padding: "6px 10px",
          marginBottom: 4,
          borderLeft: `2px solid ${LAYER_COLORS[card.layer]}`,
          fontSize: 11,
          color: "#aaa",
          transition: "all 0.3s ease",
        }}
      >
        {card.title}
      </div>
    );
  }

  return (
    <div
      style={{
        background: "#0a0a0a",
        borderRadius: 16,
        border: "1px solid #1a1a1a",
        padding: 20,
        maxWidth: 720,
        margin: "0 auto",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "#888" }}>🍇 GRAPEVINE</span>
          <span style={{ fontSize: 10, color: "#444" }}>Sprint #{sprint}</span>
          <span className="live-dot" style={{ fontSize: 8, color: "#e84393" }}>●</span>
        </div>
        <button
          onClick={runDemo}
          disabled={isRunning}
          style={{
            background: isRunning ? "#111" : "#e8439315",
            border: "1px solid #e8439330",
            color: isRunning ? "#444" : "#e84393",
            borderRadius: 99,
            padding: "5px 14px",
            fontSize: 11,
            cursor: isRunning ? "default" : "pointer",
            transition: "all 0.2s",
          }}
        >
          {isRunning ? "running..." : "run demo"}
        </button>
      </div>

      {/* Kanban */}
      <div style={{ display: "flex", gap: 10, marginBottom: 14, minHeight: 140 }}>
        {[
          { title: "Next", cards: next, color: "#666" },
          { title: "Now", cards: now, color: "#f59e0b" },
          { title: "Shipped", cards: shipped, color: "#22c55e" },
        ].map((col) => (
          <div
            key={col.title}
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.015)",
              borderRadius: 10,
              padding: 12,
            }}
          >
            <div style={{ fontSize: 9, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.15em", color: col.color, marginBottom: 8 }}>
              {col.title} ({col.cards.length})
            </div>
            {col.cards.map((c) => (
              <DemoCard key={c.id + col.title} card={c} />
            ))}
          </div>
        ))}
      </div>

      {/* PM Reply */}
      {pmReply && (
        <div style={{ fontSize: 11, color: "#777", background: "rgba(255,255,255,0.02)", borderRadius: 8, padding: "8px 12px", marginBottom: 10 }}>
          <span style={{ color: "#f59e0b80", marginRight: 4 }}>PM:</span>{pmReply}
        </div>
      )}

      {/* Chat Input */}
      <div style={{ display: "flex", gap: 6 }}>
        <div style={{ flex: 1, background: "rgba(255,255,255,0.04)", borderRadius: 99, padding: "8px 16px", fontSize: 12, color: chatMsg ? "#ccc" : "#333", minHeight: 36, display: "flex", alignItems: "center" }}>
          {chatMsg || "message your PM..."}
        </div>
        <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 99, padding: "8px 12px", fontSize: 12, color: "#444", display: "flex", alignItems: "center" }}>→</div>
      </div>

      {/* Footer */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 9, color: "#333" }}>
        <div style={{ display: "flex", gap: 10 }}>
          <span><span style={{ color: LAYER_COLORS.juice }}>●</span> juice</span>
          <span><span style={{ color: LAYER_COLORS.fruit }}>●</span> fruit</span>
          <span><span style={{ color: LAYER_COLORS.skin }}>●</span> skin</span>
        </div>
        <div>PM: &quot;{pmTitle}&quot;</div>
      </div>
    </div>
  );
}

// ── Main Page ──

export default function GrapevineSite() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      {/* Nav */}
      <nav
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          padding: "16px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: scrolled ? "rgba(5,5,5,0.9)" : "transparent",
          backdropFilter: scrolled ? "blur(12px)" : "none",
          borderBottom: scrolled ? "1px solid #111" : "none",
          transition: "all 0.3s",
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.04em" }}>
          🍇 grapevine
        </span>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <a href="#how" style={{ fontSize: 13, color: "#888" }}>How it works</a>
          <a href="#architecture" style={{ fontSize: 13, color: "#888" }}>Architecture</a>
          <a href="#pricing" style={{ fontSize: 13, color: "#888" }}>Pricing</a>
          <a
            href="https://github.com/snaveoguh/claude-grapevine"
            target="_blank"
            rel="noopener"
            style={{ fontSize: 13, color: "#888" }}
          >
            GitHub
          </a>
        </div>
      </nav>

      {/* Hero */}
      <section style={{ minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", padding: "120px 24px 80px" }}>
        <div className="animate-in">
          <div style={{ fontSize: 11, color: "#e8439380", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: 20 }}>
            Open Source &middot; Self-Hostable &middot; Built on Claude
          </div>
        </div>
        <h1 className="animate-in delay-1" style={{ fontSize: "clamp(40px, 8vw, 80px)", fontWeight: 700, lineHeight: 1.0, letterSpacing: "-0.03em", maxWidth: 800 }}>
          Text one PM.<br />
          <span style={{ background: "linear-gradient(90deg, #e84393, #22c55e)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Ship every hour.</span>
        </h1>
        <p className="animate-in delay-2" style={{ fontSize: "clamp(16px, 2vw, 20px)", color: "#666", lineHeight: 1.6, maxWidth: 560, marginTop: 24 }}>
          An eternal AI dev pipeline. Matryoshka agents scale themselves
          up and down. You watch cards move on a live kanban board. Your
          app ships in 10-minute increments, forever.
        </p>
        <div className="animate-in delay-3" style={{ display: "flex", gap: 12, marginTop: 40 }}>
          <a href="#pricing" className="btn-primary">
            <span>Get Started</span>
          </a>
          <a
            href="https://github.com/snaveoguh/claude-grapevine"
            target="_blank"
            rel="noopener"
            className="btn-secondary"
          >
            Star on GitHub
          </a>
        </div>

        {/* Demo */}
        <div className="animate-in delay-5" style={{ marginTop: 64, width: "100%", maxWidth: 800 }}>
          <DemoKanban />
        </div>
      </section>

      {/* How It Works */}
      <section id="how" style={{ padding: "120px 24px", maxWidth: 900, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 80 }}>
          <p style={{ fontSize: 11, color: "#e8439380", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: 12 }}>How It Works</p>
          <h2 style={{ fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
            One conversation.<br />Three layers. Zero context loss.
          </h2>
        </div>

        {/* Steps */}
        <div style={{ display: "grid", gap: 48, maxWidth: 640, margin: "0 auto" }}>
          {[
            {
              num: "01",
              title: "You text your PM",
              body: "Over iMessage, WhatsApp, Telegram, Slack — whatever messenger you already use. \"I need dark mode for the settings page.\" Done. The PM handles the rest.",
            },
            {
              num: "02",
              title: "PM breaks it into cards",
              body: "Each card is tagged as juice (state/decisions), fruit (code/logic), or skin (UI/frontend). The PM assigns cards to background agents. You never think about routing.",
            },
            {
              num: "03",
              title: "Matryoshka agents write real code",
              body: "Agents don't just plan — they have tools: read files, write files, run shell commands. 3 cards in \"now\" = 3 parallel agents writing code simultaneously. They build, test, fix errors, and iterate until it compiles.",
            },
            {
              num: "04",
              title: "The pipeline runs forever",
              body: "Agents ship cards, PM reviews what shipped, creates follow-up cards, queues the next batch, agents execute again. Each cycle saves a vine node — a full snapshot you can roll back to. Git commits every sprint. You watch from Telegram.",
            },
          ].map((step) => (
            <div key={step.num} style={{ display: "flex", gap: 20 }}>
              <div style={{ fontSize: 48, fontWeight: 800, color: "#111", lineHeight: 1, minWidth: 60 }}>
                {step.num}
              </div>
              <div>
                <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>{step.title}</h3>
                <p style={{ fontSize: 15, color: "#777", lineHeight: 1.7 }}>{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Three Layers */}
      <section style={{ padding: "80px 24px 120px", maxWidth: 900, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
          {[
            { name: "Juice", color: "#a855f7", desc: "Source of truth. Every decision, state change, and mutation logged. The single record everything derives from." },
            { name: "Fruit", color: "#22c55e", desc: "The code. All inline with the juice that motivated it. Every function traces back to a decision." },
            { name: "Skin", color: "#3b82f6", desc: "Frontend. Pixel-aligned with the fruit underneath. Components, styles, interactions — always verified." },
          ].map((layer) => (
            <div
              key={layer.name}
              style={{
                background: "#0a0a0a",
                border: "1px solid #1a1a1a",
                borderRadius: 16,
                padding: 24,
                borderTop: `2px solid ${layer.color}`,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.15em", color: layer.color, marginBottom: 12 }}>
                {layer.name}
              </div>
              <p style={{ fontSize: 14, color: "#777", lineHeight: 1.7 }}>{layer.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture */}
      <section id="architecture" style={{ padding: "120px 24px", maxWidth: 900, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 80 }}>
          <p style={{ fontSize: 11, color: "#e8439380", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: 12 }}>Architecture</p>
          <h2 style={{ fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
            Under the hood
          </h2>
        </div>

        {/* Vine diagram */}
        <div style={{ background: "#0a0a0a", borderRadius: 16, border: "1px solid #1a1a1a", padding: "32px", fontFamily: "monospace", fontSize: 13, color: "#666", lineHeight: 2, marginBottom: 48, overflowX: "auto" }}>
          <div style={{ color: "#333", marginBottom: 8 }}>{"// the vine — memory backbone"}</div>
          <div>
            <span style={{ color: "#e8439380" }}>YOU</span>
            <span style={{ color: "#333" }}> ─── messenger (iMessage / WhatsApp / Telegram / Slack)</span>
          </div>
          <div style={{ color: "#333" }}>{"  │"}</div>
          <div>
            <span style={{ color: "#333" }}>{"  └─ "}</span>
            <span style={{ color: "#f59e0b80" }}>PM</span>
            <span style={{ color: "#333" }}> ─── user-facing agent, always exactly one</span>
          </div>
          <div style={{ color: "#333" }}>{"     ├──────────────┐"}</div>
          <div>
            <span style={{ color: "#333" }}>{"     │              │"}</span>
          </div>
          <div>
            <span style={{ color: "#333" }}>{"     "}</span>
            <span style={{ color: "#a855f780" }}>JUICE+FRUIT</span>
            <span style={{ color: "#333" }}>{"      "}</span>
            <span style={{ color: "#3b82f680" }}>SKIN</span>
          </div>
          <div>
            <span style={{ color: "#333" }}>{"     ├─ 🪆          ├─ 🪆"}</span>
            <span style={{ color: "#333" }}> ─── matryoshka sub-agents</span>
          </div>
          <div>
            <span style={{ color: "#333" }}>{"     ├─ 🪆          └─ 🪆"}</span>
            <span style={{ color: "#333" }}> ─── spawn on complexity</span>
          </div>
          <div>
            <span style={{ color: "#333" }}>{"     └─ 🪆..."}</span>
            <span style={{ color: "#333" }}>{"           "}</span>
            <span style={{ color: "#333" }}> ─── collapse when done</span>
          </div>
          <div style={{ color: "#333", marginTop: 16 }}>{"// eternal loop: execute → review → queue → execute → ..."}</div>
          <div style={{ color: "#333" }}>{"// each cycle: vine node saved + git commit (rollback to any grape)"}</div>
        </div>

        {/* Architecture details */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {[
            { title: "Autonomous Pipeline", desc: "Tell the PM once. Agents ship cards, PM reviews, queues next batch, agents execute again. Loop runs until the board is empty. You intervene only when you want to." },
            { title: "Vine Nodes", desc: "Each sprint saves a snapshot — board state, agent identities, diffs across juice/fruit/skin, git commit. Roll back to any node. Context is never lost." },
            { title: "Matryoshka Splitting", desc: "Every card gets its own sub-agent running in parallel. 3 cards = 3 concurrent agents writing code. They split indefinitely and collapse when done." },
            { title: "Real Tool Use", desc: "Agents don't just describe code — they write files, run builds, fix errors, and iterate. Each agent has read_file, write_file, list_files, run_command tools in an agentic loop." },
            { title: "Telegram-First", desc: "Your PM lives in Telegram. Text it, get updates, watch cards ship — all from your phone. Pipeline runs autonomously between your messages." },
            { title: "Git-Backed Memory", desc: "Every sprint auto-commits to git. .grapevine/ directory is human-readable, grep-able, and version-controlled. Each commit is a grape on the vine." },
          ].map((item) => (
            <div
              key={item.title}
              style={{
                background: "#0a0a0a",
                border: "1px solid #1a1a1a",
                borderRadius: 12,
                padding: 20,
              }}
            >
              <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{item.title}</h3>
              <p style={{ fontSize: 13, color: "#777", lineHeight: 1.7 }}>{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Sprint node example */}
        <div style={{ background: "#0a0a0a", borderRadius: 16, border: "1px solid #1a1a1a", padding: "32px", fontFamily: "monospace", fontSize: 12, color: "#555", lineHeight: 1.8, marginTop: 48 }}>
          <div style={{ color: "#333", marginBottom: 8 }}>{"// .grapevine/nodes/sprint-003.json"}</div>
          <div>{"{"}</div>
          <div>{"  "}<span style={{ color: "#888" }}>&quot;sprint&quot;</span>: 3,</div>
          <div>{"  "}<span style={{ color: "#888" }}>&quot;timestamp&quot;</span>: &quot;2026-04-10T19:30:00Z&quot;,</div>
          <div>{"  "}<span style={{ color: "#888" }}>&quot;pm&quot;</span>: {"{ "}<span style={{ color: "#f59e0b60" }}>&quot;title&quot;: &quot;Chief Standup Comedian&quot;</span>{" }"},</div>
          <div>{"  "}<span style={{ color: "#888" }}>&quot;agents&quot;</span>: [</div>
          <div>{"    { "}<span style={{ color: "#a855f760" }}>&quot;role&quot;: &quot;juice-fruit&quot;, &quot;title&quot;: &quot;Senior Bug Archaeologist&quot;</span>{" }"},</div>
          <div>{"    { "}<span style={{ color: "#3b82f660" }}>&quot;role&quot;: &quot;skin&quot;, &quot;title&quot;: &quot;Chief Gradient Sommelier&quot;</span>{" }"}</div>
          <div>{"  ],"}  </div>
          <div>{"  "}<span style={{ color: "#22c55e60" }}>&quot;shipped&quot;</span>: [&quot;ProtocolConfig account&quot;, &quot;CollateralConfig for SOL&quot;, &quot;Anchor monorepo init&quot;],</div>
          <div>{"  "}<span style={{ color: "#f59e0b60" }}>&quot;now&quot;</span>: [&quot;open_vault instruction&quot;, &quot;fixed-point math utils&quot;],</div>
          <div>{"  "}<span style={{ color: "#888" }}>&quot;next&quot;</span>: [&quot;mint_dai2&quot;, &quot;repay_dai2&quot;, &quot;close_vault&quot;, &quot;integration tests&quot;],</div>
          <div>{"  "}<span style={{ color: "#888" }}>&quot;fruitDiff&quot;</span>: <span style={{ color: "#22c55e40" }}>&quot;+10 .rs files, +1,247 lines&quot;</span>,</div>
          <div>{"  "}<span style={{ color: "#888" }}>&quot;summary&quot;</span>: <span style={{ color: "#666" }}>&quot;Core account structures defined. Anchor workspace compiling.&quot;</span></div>
          <div>{"}"}</div>
        </div>
      </section>

      {/* Live Vine — Real Output */}
      <section id="vine" style={{ padding: "120px 24px", maxWidth: 900, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 80 }}>
          <p style={{ fontSize: 11, color: "#e8439380", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: 12 }}>Real Output</p>
          <h2 style={{ fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
            Agents write real code
          </h2>
          <p style={{ fontSize: 16, color: "#666", marginTop: 16, maxWidth: 560, margin: "16px auto 0" }}>
            This is actual Rust code written by a Grapevine agent building a DeFi protocol on Solana. No human touched it.
          </p>
        </div>

        {/* Real code output */}
        <div style={{ background: "#0a0a0a", borderRadius: 16, border: "1px solid #1a1a1a", padding: "32px", fontFamily: "monospace", fontSize: 12, lineHeight: 1.8, marginBottom: 24, overflowX: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
            <span style={{ color: "#333" }}>{"// programs/dai2-core/src/state/protocol_config.rs"}</span>
            <span style={{ fontSize: 10, color: "#22c55e40", border: "1px solid #22c55e20", borderRadius: 99, padding: "2px 8px" }}>written by Agent 1.1</span>
          </div>
          <div style={{ color: "#666" }}>
            <div><span style={{ color: "#c678dd" }}>use</span> <span style={{ color: "#e5c07b" }}>anchor_lang</span>::prelude::*;</div>
            <div style={{ color: "#333", marginTop: 8 }}>{"/// Protocol-wide configuration and state"}</div>
            <div style={{ color: "#333" }}>{"/// PDA seeds: [b\"protocol\"]"}</div>
            <div><span style={{ color: "#c678dd" }}>#[account]</span></div>
            <div><span style={{ color: "#c678dd" }}>pub struct</span> <span style={{ color: "#e5c07b" }}>ProtocolConfig</span> {"{"}</div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> bump: <span style={{ color: "#e5c07b" }}>u8</span>,</div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> dai2_mint: <span style={{ color: "#e5c07b" }}>Pubkey</span>,</div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> base_rate: <span style={{ color: "#e5c07b" }}>u64</span>,            <span style={{ color: "#333" }}>{"// scaled 1e18, 12h half-life decay"}</span></div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> recovery_mode_tcr: <span style={{ color: "#e5c07b" }}>u64</span>,   <span style={{ color: "#333" }}>{"// 150% = 1.5e18"}</span></div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> min_net_debt: <span style={{ color: "#e5c07b" }}>u64</span>,</div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> borrowing_fee_floor: <span style={{ color: "#e5c07b" }}>u64</span>, <span style={{ color: "#333" }}>{"// 0.5% = 5e15"}</span></div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> total_dai2_supply: <span style={{ color: "#e5c07b" }}>u64</span>,</div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> admin: <span style={{ color: "#e5c07b" }}>Pubkey</span>,</div>
            <div>{"    "}<span style={{ color: "#c678dd" }}>pub</span> _reserved: [<span style={{ color: "#e5c07b" }}>u8</span>; <span style={{ color: "#d19a66" }}>64</span>],</div>
            <div>{"}"}</div>
          </div>
        </div>

        {/* Vine timeline */}
        <div style={{ background: "#0a0a0a", borderRadius: 16, border: "1px solid #1a1a1a", padding: "32px" }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.15em", color: "#333", marginBottom: 24 }}>
            Vine Timeline
          </div>
          {[
            { sprint: 3, time: "19:30", shipped: ["open_vault instruction", "fixed-point math utils"], commit: "a3f7c21", lines: "+892" },
            { sprint: 2, time: "18:45", shipped: ["ProtocolConfig account", "CollateralConfig for SOL", "Anchor monorepo init"], commit: "d48445c", lines: "+1,247" },
            { sprint: 1, time: "18:00", shipped: ["Project genesis", "Kanban seeded with 16 Phase 1 cards"], commit: "f2e9b31", lines: "+402" },
          ].map((node, i) => (
            <div key={node.sprint} style={{ display: "flex", gap: 16, marginBottom: i < 2 ? 20 : 0 }}>
              {/* Vine line */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 20 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: i === 0 ? "#e84393" : "#333", border: `2px solid ${i === 0 ? "#e84393" : "#222"}` }} />
                {i < 2 && <div style={{ width: 1, flex: 1, background: "#1a1a1a" }} />}
              </div>
              {/* Node content */}
              <div style={{ flex: 1, paddingBottom: i < 2 ? 0 : 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#888" }}>Sprint #{node.sprint}</span>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 10, color: "#22c55e40", fontFamily: "monospace" }}>{node.lines}</span>
                    <span style={{ fontSize: 10, color: "#333", fontFamily: "monospace" }}>{node.commit}</span>
                    <span style={{ fontSize: 10, color: "#444" }}>{node.time}</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {node.shipped.map((s) => (
                    <span key={s} style={{ fontSize: 11, color: "#22c55e60", background: "#22c55e08", border: "1px solid #22c55e15", borderRadius: 4, padding: "2px 8px" }}>
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CLI Preview */}
      <section style={{ padding: "80px 24px 120px", maxWidth: 900, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <p style={{ fontSize: 11, color: "#e8439380", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: 12 }}>Get Started in 30 Seconds</p>
          <h2 style={{ fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 700, lineHeight: 1.2 }}>
            Three commands. That&apos;s it.
          </h2>
        </div>

        <div style={{ background: "#0a0a0a", borderRadius: 16, border: "1px solid #1a1a1a", padding: "24px 32px", fontFamily: "monospace", fontSize: 14, color: "#666", lineHeight: 2.2, maxWidth: 560, margin: "0 auto" }}>
          <div><span style={{ color: "#e8439380" }}>$</span> npx claude-grapevine init</div>
          <div><span style={{ color: "#e8439380" }}>$</span> npx claude-grapevine chat &quot;build me a todo app&quot;</div>
          <div><span style={{ color: "#e8439380" }}>$</span> npx claude-grapevine start</div>
          <div style={{ color: "#333", marginTop: 8 }}>{"// that's it. hourly sprints are running."}</div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" style={{ padding: "120px 24px", maxWidth: 900, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 64 }}>
          <p style={{ fontSize: 11, color: "#e8439380", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: 12 }}>Pricing</p>
          <h2 style={{ fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
            Open source. Always.
          </h2>
          <p style={{ fontSize: 16, color: "#666", marginTop: 16, maxWidth: 480, margin: "16px auto 0" }}>
            Self-host for free. Or let us run it for you.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, maxWidth: 700, margin: "0 auto" }}>
          {/* Free */}
          <div style={{ background: "#0a0a0a", border: "1px solid #1a1a1a", borderRadius: 16, padding: 32 }}>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.15em", color: "#888", marginBottom: 8 }}>
              Self-Hosted
            </div>
            <div style={{ fontSize: 40, fontWeight: 700, marginBottom: 4 }}>Free</div>
            <div style={{ fontSize: 13, color: "#555", marginBottom: 24 }}>forever</div>
            <ul style={{ listStyle: "none", fontSize: 14, color: "#777", lineHeight: 2.2 }}>
              <li>✓ Full CLI + sprint engine</li>
              <li>✓ Kanban web dashboard</li>
              <li>✓ Telegram bot</li>
              <li>✓ Unlimited sprints</li>
              <li>✓ Bring your own API key</li>
              <li>✓ All source on GitHub</li>
            </ul>
            <a
              href="https://github.com/snaveoguh/claude-grapevine"
              target="_blank"
              rel="noopener"
              style={{
                display: "block",
                textAlign: "center",
                marginTop: 24,
                padding: "10px 0",
                border: "1px solid #222",
                borderRadius: 99,
                color: "#ccc",
                fontSize: 13,
              }}
            >
              Clone on GitHub
            </a>
          </div>

          {/* Hosted */}
          <div style={{ background: "#0a0a0a", border: "1px solid #e8439330", borderRadius: 16, padding: 32, position: "relative" }}>
            <div style={{ position: "absolute", top: -10, right: 20, background: "linear-gradient(90deg, #e84393, #22c55e)", color: "#000", fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 99 }}>
              COMING SOON
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.15em", color: "#e8439380", marginBottom: 8 }}>
              Hosted
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
              <span style={{ fontSize: 40, fontWeight: 700 }}>$5</span>
              <span style={{ fontSize: 14, color: "#555" }}>/month</span>
            </div>
            <div style={{ fontSize: 13, color: "#555", marginBottom: 24 }}>bring your own API key</div>
            <ul style={{ listStyle: "none", fontSize: 14, color: "#777", lineHeight: 2.2 }}>
              <li>✓ Everything in Self-Hosted</li>
              <li>✓ Cloud sprint engine (always on)</li>
              <li>✓ Hosted kanban dashboard</li>
              <li>✓ Managed Telegram bot</li>
              <li>✓ Multi-device sync</li>
              <li>✓ Priority support</li>
            </ul>
            <div className="btn-waitlist">
              <span>Join Waitlist</span>
            </div>
          </div>
        </div>

        <p style={{ textAlign: "center", fontSize: 13, color: "#444", marginTop: 32 }}>
          You bring your Anthropic API key. We never touch your credits.
          <br />Your code stays on your machine. We just run the orchestration.
        </p>
      </section>

      {/* Footer */}
      <footer style={{ padding: "48px 24px", borderTop: "1px solid #111", textAlign: "center" }}>
        <div style={{ fontSize: 13, color: "#444", marginBottom: 12 }}>
          🍇 grapevine — an eternal AI dev pipeline
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 24, fontSize: 12, color: "#333" }}>
          <a href="https://github.com/snaveoguh/claude-grapevine" target="_blank" rel="noopener">GitHub</a>
          <a href="#how">Docs</a>
          <a href="#pricing">Pricing</a>
        </div>
        <div style={{ fontSize: 11, color: "#222", marginTop: 24 }}>
          Built with Claude. Powered by the vine.
        </div>
      </footer>
    </>
  );
}
