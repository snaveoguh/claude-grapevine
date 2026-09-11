# Hypervine — Handoff Brief

*Written 2026-05-21 from a separate Claude session (rooted in another project), purely as a context handoff. If you're a fresh Claude session in `claude-grapevine`: read this, then continue the hypervine planning with Hugo. Delete this file once the real spec exists — or fold it into that spec.*

## The three layers

- **grapevine** — the methodology. A `.grapevine/` vine per project: `juice.md` (why-log / source of truth), `fruit.md` (code state), `skin.md` (UI state), `kanban.json` (board), `nodes/sprint-N.json` (snapshots).
- **claude-grapevine** — *this repo.* The engine: the eternal PM→worker pipeline, matryoshka sub-agents (parallel sub-agents per card), token tracking, plugin architecture. Packages: `core`, `cli`, `web`, `telegram`, `site`.
- **hypervine** — new, does not exist yet. The cross-project layer. This brief is about building it.

## The vision

All per-project grapevines converge into a **hypervine** that:
1. **Learns** from every skill and mistake made across past projects.
2. Lets a human *or an agent* **move at light speed to any fruit / node** anywhere across all vines.

Hugo's framing: "the intelligence network."

## Architectural read (from the planning chat)

**Core call:** the hypervine is a **read / index / learn layer — not a new source of truth.** Each `.grapevine/` stays committed to its own repo (distributed truth). The hypervine crawls, indexes, and derives intelligence on top. Never let it own or write back to the vines — that is sync hell. *Converge the intelligence, not the data.*

**Capability 2 — navigate ("light speed to any fruit/node")** — the easy half. An addressing problem: give every entry a stable address (e.g. `project/layer#anchor`) and build one global index. Entries are ~80% addressable already — kanban cards have IDs, nodes are `sprint-N`, juice entries are dated headings.

**Capability 1 — learn ("skills + mistakes")** — the hard half. "Learn" is three tiers:
1. **Lessons index** — every win and gotcha across all vines, searchable + tagged. Learning here = retrieval: relevant lessons load *before* a task. Cheap, real, do first.
2. **Distilled playbook** — at sprint boundaries an agent compresses raw lessons into patterns.
3. **Agents apply it** — pipeline PM/worker agents query the index before executing a card. Mistakes stop repeating because the prior loads itself.

**The unlock for all three:** type the juice entries — `decision` / `mistake` / `lesson` / `skill`. They are currently untyped prose; tagged, the mistake-index is just a filter.

**Honest hard part — signal.** "Learn from everything" across ~15 projects becomes *drown in stale gotchas* without weighting: recency, project-similarity, was-this-later-contradicted. And it is all capped by juice quality — garbage why-logs produce garbage intelligence. The methodology discipline is the moat; the hypervine compounds it.

**Cost posture.** Keep the always-on layer at £0 — crawl + index is local files, no model. Only the distillation step (tier 2) burns tokens, and it is bounded to sprint boundaries.

**Where it lives.** `packages/hypervine` in this monorepo. CLI gains `hyper sync / search / lessons`. The `web` package becomes the network visualisation — projects as clusters, lessons as the cross-links.

## Suggested next steps

1. **Dig in** — read `packages/core` (engine + pipeline) and this repo's own `.grapevine/juice.md`, to ground the design in how vines + the pipeline actually work today.
2. **Vine discovery** — decide the registry approach. `grapevine.config.json` is the vine marker; the hypervine can scan disk for it.
3. **Write the spec** — as a grapevine vine itself (spec the hypervine using the methodology it extends): a `juice.md` entry capturing the decisions above, `kanban.json` cards for the build steps.
