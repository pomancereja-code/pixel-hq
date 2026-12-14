import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { agents, terminals, focused, run, shared, setShared, openOverlay, props, window, layout } from "herdr";
import { speciesOf, mood } from "./duck.js";

export const openFigures = (space) => openOverlay({ mod: "company-agents", kind: "dialog", frame: "none", width: 860, height: 640, props: { figures: true, ...(space ? { space } : {}) } });

export function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

export const notch = (c, [l, r, t, b]) => [
  div().absolute().left(l + 2).right(r + 2).top(t).bottom(b).bg(c),
  div().absolute().left(l).right(r).top(t + 2).bottom(b + 2).bg(c),
];
export const box = (frame, fill, shadow) => [
  ...notch(shadow, [2, 0, 2, 0]),
  ...notch(frame, [0, 2, 0, 2]),
  ...notch(fill, [2, 4, 2, 4]),
];

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
export const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
export function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

export const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();

export function leadPanes(all) {
  const leads = new Map();
  for (const p of all) {
    if (!p.terminal) continue;
    const current = leads.get(p.tab);
    // First agent, else first focused terminal, else first terminal in the tab.
    if (!current || (!current.program?.agent && (p.program?.agent || (!current.focused && p.focused)))) leads.set(p.tab, p);
  }
  return leads;
}

export function title(tab, l) {
  const prog = l?.program?.name;
  const live = clean(l?.title);
  const telling = live && live !== prog && !/^[~/]|^[A-Za-z]:\\/.test(live) && !live.includes("@") && live.toLowerCase() !== l?.program?.key;
  return (tab.name === prog || !tab.named) && telling ? live : tab.name;
}
export const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
// A sub-agent without a pane isn't in agents(): its raw word, error counting as
// blocked. It's never done: it reports to its parent, and the parent's done is the news.
export const kidStatus = (k, listed) => {
  const raw = k?.status?.state ?? k?.status;
  const s = listed?.get(k.address) ?? (raw ? String(raw) : null);
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};
export const SORTS = [
  { id: "priority", label: "Priority", icon: "clock" },
  { id: "grouped", label: "Grouped by space", icon: "layers" },
];
export const sortOf = () => SORTS.find((s) => s.id === shared("agents.sort")) ?? SORTS[0];
export const SECTION = { 4: "Needs you", 3: "Done", 2: "Working", 1: "Idle" };
export const SECTION_STATUS = { 4: "blocked", 3: "done", 2: "working" };

// Walks up `k.parent` (with cycle protection) to find the nearest ancestor agent in `agentByAddr`.
export function ancestorAgentOf(k, termByAddr, agentByAddr) {
  const seen = new Set([k?.address]);
  let cur = k?.parent ?? null;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const ag = agentByAddr.get(cur);
    if (ag) return ag;
    cur = termByAddr.get(cur)?.parent ?? null;
  }
  return null;
}

// Live unplaced background sub-agents from `terminals()` (not in `agents()`) whose status is blocked or error.
export function blockedSubAgents(all, list = agents()) {
  const placed = new Set(list.map((a) => a.address));
  const termByAddr = new Map(all.map((k) => [k.address, k]));
  const agentByAddr = new Map(list.map((a) => [a.address, a]));
  return all
    .filter((k) => k.state === "live" && Boolean(k.parent) && !placed.has(k.address) && kidStatus(k) === "blocked")
    .map((k) => {
      const ancestor = ancestorAgentOf(k, termByAddr, agentByAddr);
      return {
        k,
        address: k.address,
        status: "blocked",
        isSub: true,
        name: k.name || k.template || k.program?.name || k.address,
        space_name: ancestor?.space_name ?? null,
        parent: k.parent,
        program: k.program,
        seq: k.seq ?? 0,
      };
    });
}

// How much is going on at each desk, from any agent that reports it: Hermes through its plugin, Claude Code through a hook
// (see README). Interns: live descendant child terminals the agent started with `hc run` (recursively, stopping at any
// kept child already in `placed` that has its own desk) plus label-based running sub-agents (agent.threads). Runners and
// the server rack: shell work (agent.jobs: commands in flight plus background processes). A job turns amber past a minute:
// agent.jobs_long says how many, or agent.jobs_started lists start times (ms) for reporters that only run when a job starts or ends.
export function activityAll(all, placed = null) {
  const byParent = new Map();
  for (const c of all) {
    if (c.state !== "live" || !c.parent) continue;
    let kids = byParent.get(c.parent);
    if (!kids) { kids = []; byParent.set(c.parent, kids); }
    kids.push(c);
  }
  const collectKids = (addr, depth, seen) => {
    const out = [];
    for (const c of byParent.get(addr) ?? []) {
      if (!c.address || seen.has(c.address)) continue;
      if (placed?.has(c.address)) continue;
      seen.add(c.address);
      out.push({
        address: c.address,
        name: c.name || c.template || c.program?.name || c.address,
        status: String(kidStatus(c) ?? "idle"),
        species: speciesOf(progOf(c)),
        depth,
      });
      out.push(...collectKids(c.address, depth + 1, seen));
    }
    return out;
  };
  const now = Date.now();
  return new Map(all.map((k) => {
    const labels = k.labels ?? {};
    const n = (v) => { const x = Number.parseInt(v, 10); return Number.isFinite(x) && x > 0 ? x : 0; };
    const kids = collectKids(k.address, 1, new Set([k.address]));
    const interns = [
      ...kids,
      ...Array.from({ length: Math.min(n(labels["agent.threads"]), 50) }, () => ({ status: "working", species: speciesOf(progOf(k)) })),
    ];
    const jobs = Math.min(n(labels["agent.jobs"]), 99);
    const aged = String(labels["agent.jobs_started"] ?? "").split(",").filter((t) => { const ms = Number(t); return ms > 0 && now - ms > 60000; }).length;
    return [k.address, { interns, jobs, long: Math.min(jobs, Math.max(n(labels["agent.jobs_long"]), aged)) }];
  }));
}

// Today, for the plant and the clock: tasks shipped (an agent going from working to idle or done), time agents spent working, and
// where. Kept by the office copy in localStorage and shared ("pixel-hq.today") for the clock's popup; it starts over each day.
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const freshDay = () => ({ day: dayKey(), shipped: 0, workMs: 0, bySpace: {} });

export function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

export function thinBar(t, pct, color, width) {
  const fill = pct > 0 ? Math.max(2, Math.round((width * pct) / 100)) : 0;
  return div().w(width).h(3).flex_none().bg(t.border)
    .child(div().h_full().bg(color).w(fill));
}
export const hpColor = (t, pct) => (pct >= 80 ? t.ansi1 : pct >= 60 ? t.ansi3 : t.ansi2);
export const spColor = (t, left) => (left <= 10 ? t.ansi1 : left <= 30 ? t.ansi3 : "#89b4fa");
export const modelOf = (ctx) => (ctx.model ? [ctx.model, ctx.effort].filter(Boolean).join(" · ") : ctx.effort ? `effort ${ctx.effort}` : "");
export const vitalsTip = (ctx) => [ctx.pct != null ? `Context ${ctx.pct}% used` : null, ctx.quota != null ? `${ctx.quota}% of the quota window left` : null, modelOf(ctx)].filter(Boolean).join(" · ");
export function vitalsBars(t, ctx, id, width) {
  return v_flex().id(id).gap(2)
    .when(ctx.pct != null, (el) => el.child(thinBar(t, ctx.pct, hpColor(t, ctx.pct), width)))
    .when(ctx.quota != null, (el) => el.child(thinBar(t, ctx.quota, spColor(t, ctx.quota), width)));
}

export const AGY_NAME = /^(antigravity|agy)(-cli)?$/;
export const hasIdentity = (value, pattern) => {
  if (!Array.isArray(value)) return pattern.test(String(value).trim().toLowerCase().replace(/[\s_]+/g, "-"));
  const command = String(value[0] ?? "").trim().toLowerCase().split(/[\\/]/).pop().replace(/\.(js|mjs|cjs|py|exe|cmd)$/, "");
  if (pattern.test(command)) return true;
  return value.some((arg, argIndex) => String(arg).trim().split(/\s+/).some((piece, pieceIndex) => {
    const token = piece.toLowerCase();
    // Extensionless "-cli" paths outside the command position may be data directories.
    const isCommand = argIndex === 0 && pieceIndex === 0;
    if (!isCommand && /[\\/]/.test(token) && /-cli$/.test(token)) return false;
    const name = token.split(/[\\/]/).pop().replace(/\.(js|mjs|cjs|py|exe|cmd)$/, "");
    return pattern.test(name);
  }));
};
export const GEMINI_NAME = /^gemini(-cli)?$/;
export const hasGeminiIdentity = (value) => hasIdentity(value, GEMINI_NAME) || (Array.isArray(value) && value.some((arg) => String(arg).split(/\s+/).some((token) =>
  /^@google\/gemini-cli$/i.test(token) || /(^|[\\/])@google[\\/]gemini-cli[\\/].*\.(js|mjs|cjs)$/i.test(token)
)));
export const detectProgramFamily = (pool) => {
  for (const item of pool) {
    if (!item) continue;
    const s = (Array.isArray(item) ? item.join(" ") : String(item)).toLowerCase();
    // Hermes first: it can run on a Claude or Codex model, and its argv may name one.
    if (/hermes/.test(s)) return "hermes";
    if (/claude/.test(s)) return "claude";
    if (hasIdentity(item, AGY_NAME)) return "antigravity";
    if (/opencode/.test(s)) return "opencode";
    if (/codex/.test(s)) return "codex";
  }
  // Existing families keep precedence across every field, including model labels.
  if (pool.some((item) => item && hasGeminiIdentity(item))) return "gemini";
  return null;
};
// Herdr can supply fresh terminal objects with the same identity fields on each render.
export const programFamilies = new Map();
export const progOf = (a) => {
  const fg = a?.foreground;
  const fgArgv = Array.isArray(fg?.argv) ? fg.argv : [];
  const argv = Array.isArray(a?.argv) ? a.argv : [];
  // Prefer the OSC reporter over stale model labels, titles or prompt arguments.
  const app = a?.report?.app ?? a?.status?.app ?? a?.app ?? a?.program?.key ?? a?.agent ?? fg?.name;
  if (typeof app === "string" && /^pi$/i.test(app)) return "pi";
  const pool = [
    a?.program?.key,
    a?.program?.name,
    a?.agent,
    a?.report?.app,
    a?.status?.app,
    a?.app,
    fg?.name,
    a?.name,
    a?.title,
    fgArgv,
    argv,
    a?.labels?.["codex.model"] ? "codex" : null,
    a?.labels?.["claude.model"] ? "claude" : null,
    a?.labels?.["agy.model"] ? "antigravity" : null,
  ];
  const key = JSON.stringify(pool);
  let family = programFamilies.get(key);
  if (family === undefined) {
    family = detectProgramFamily(pool);
    if (programFamilies.size >= 256) programFamilies.clear();
    programFamilies.set(key, family);
  }
  return family ?? String(a?.program?.key ?? a?.program?.name ?? a?.agent ?? fg?.name ?? a?.name ?? a?.title ?? "");
};
