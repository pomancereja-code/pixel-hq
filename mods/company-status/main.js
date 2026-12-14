import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, panes, focused, agents, terminals, theme, run, window, keys, setBadge, openOverlay } from "herdr";

const MONO = "JetBrains Mono, Menlo, monospace";

const notch = (c, [l, r, t, b]) => [
  div().absolute().left(l + 2).right(r + 2).top(t).bottom(b).bg(c),
  div().absolute().left(l).right(r).top(t + 2).bottom(b + 2).bg(c),
];
const box = (frame, fill, shadow) => [
  ...notch(shadow, [2, 0, 2, 0]),
  ...notch(frame, [0, 2, 0, 2]),
  ...notch(fill, [2, 4, 2, 4]),
];
// A pixel button: a framed, hard-shadowed chip with mono text.
const chip = (el, t) => el.relative().h(24).pl(9).pr(11).pt(4).pb(6).items_center().cursor_pointer()
  .children(box(t.raised, t.chrome, t.surface)).font_family(MONO).font_bold().text_size(10).text_color(t.muted)
  .hover(s => s.text_color(t.foreground));

export default class WorkspaceStatus extends View {
  switcherHint() {
    const mac = window()?.platform === "macos";
    const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
    const all = keys().filter((k) => k.section === "global" && (k.action === "mod.open:company-switcher" || k.action === "mod.open:company-keymap"));
    const b = all.find((k) => k.keys === "ctrl-`" || k.keys === "cmd-`") ?? all[0];
    const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
    const key = parts ? parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("") : (mac ? "⌘`" : "Ctrl+`");
    return `${key} Switcher`;
  }

  hint(t) {
    const mac = window()?.platform === "macos";
    const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
    const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
    const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
    const key = parts && parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("");
    return key ? `${key}  commands` : "commands";
  }

  render() {
    const t = theme();
    const space = spaces().find(s => s.active);
    const activeTab = (space?.tabs ?? []).find(t => t.active) ?? space?.tabs?.[0];
    const leadPane = panes().find(p => p.tab === activeTab?.id && p.terminal) ?? focused();
    const currentBranch = space?.branch || leadPane?.branch;
    const list = agents();
    const placed = new Set(list.map(a => a.address));
    const blockedSubs = terminals().filter((k) => {
      if (k.state !== "live" || !k.parent || placed.has(k.address)) return false;
      const s = k.status?.state ?? k.status;
      return s === "blocked" || s === "error";
    }).length;
    const n = (k) => list.filter(a => a.status === k).length;
    const blockedCount = n("blocked") + blockedSubs;
    const wants = blockedCount > 0 ? String(blockedCount) : null;
    if (window()?.platform === "macos" && this.badge !== wants) {
      this.badge = wants;
      try { setBadge(wants); } catch { this.badge = undefined; }
    }
    const label = (icon, text) => h_flex().gap(6).items_center().child(svg(`mods/company-status/${icon}.svg`).size(13)).child(text.toUpperCase());
    const pill = (color, text) => h_flex().gap(6).items_center().child(div().size(6).bg(color)).child(text.toUpperCase());
    return h_flex().size_full().px(14).gap(14).items_center().bg(t.chrome).border_t(1).border_color(t.surface).font_family(MONO).text_size(11).text_color(t.muted)
      .child(div().font_bold().text_size(11).text_color("#b4befe").child("PIXEL HQ LITE"))
      .child(label(space?.machine ? "server" : "monitor", space?.machine ?? "This computer"))
      .when(Boolean(currentBranch), el => el.child(label("branch", currentBranch)))
      .child(div().text_color(t.dim).child(`${list.length} ON THE TEAM`))
      .when(n("working") > 0, el => el.child(pill("#89b4fa", `${n("working")} typing`)))
      .when(blockedCount > 0, el => el.child(div().id("needs-you-pill").cursor_pointer().px(4).hover(s => s.bg(t.hover))
        .tooltip("Open the needs-you list")
        .on_click(() => openOverlay({ mod: "company-agents", kind: "popup", frame: "none", width: 340, height: Math.min(440, Math.max(150, 52 + blockedCount * 56)), props: { needsYou: true } }))
        .child(pill(t.blocked ?? "#e8744f", `${blockedCount} ${blockedCount === 1 ? "needs" : "need"} you`))))
      .when(n("done") > 0, el => el.child(pill(t.done ?? "#8ec07c", `${n("done")} shipped`)))
      .when(list.length - n("working") - n("blocked") - n("done") > 0, el => el.child(pill(t.dim ?? "#9a8f86", `${list.length - n("working") - n("blocked") - n("done")} on break`)))
      .child(div().flex_1())
      .child(
        chip(h_flex(), t)
          .id("btn-switcher")
          .tooltip("Open Floor Switcher")
          .on_click(() => run("mod.open", { name: "company-switcher" }))
          .child(this.switcherHint().toUpperCase())
      )
      .child(
        chip(h_flex(), t)
          .id("btn-hotkeys")
          .tooltip("Configure Hotkeys")
          .on_click(() => run("mod.open", { name: "company-hotkeys" }))
          .child("HOTKEYS")
      )
      .child(
        chip(h_flex().id("palette"), t)
          .on_click(() => run("app.palette"))
          .child(this.hint(t).replace("  commands", " COMMANDS").replace(/^commands$/, "COMMANDS"))
      );
  }
}
