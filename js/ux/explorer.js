// UX v2 prototype: the Player Explorer (one catalog for my roster, free agents
// and every other roster) and the universal comparator (drawer). Also the shared
// league loader the other prototype views use.

import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, banner, mount, team } from "../app.js";
import { avatar, posBadge, statusBadge, lockBadge, oppLabel, rangeBar, rankTable, teamBadge, chips, drawer,
  sectionLabel, openPlayer, horizonStrip, badge } from "../components.js";
import { withHorizon, lensValue, slotSet } from "../trade-sim.js";
import { href, link } from "./shell.js";

const id = (x) => (x == null ? null : String(x));

// ---- shared league context ----------------------------------------------

let _league = null;   // { key, promise }

// Every rostered player + free agents of the selected run, with the ESPN
// horizon attached (p.horizon), plus slots / matchups / run. Cached per run.
export function loadLeague() {
  const { runId } = state.get();
  if (_league?.key === runId) return _league.promise;
  const promise = (async () => {
    const [rosters0, fas0, slots, hz, matchups, runs] = await Promise.all([
      data.getLeagueRosters(), data.getFreeAgents(), data.getRosterSlots(), data.getHorizon(),
      data.getMatchups(), data.getRuns()]);
    const hzWeeks = [...new Set([...hz.values()].flat().map((x) => x.target_week))].sort((a, b) => a - b);
    return {
      rosters: withHorizon(rosters0, hz).map((p) => ({ ...p, player_id: id(p.player_id), team_id: id(p.team_id) })),
      fas: withHorizon(fas0, hz).map((p) => ({ ...p, player_id: id(p.player_id), team_id: null })),
      slots, hz, hzWeeks, matchups, run: runs.find((r) => r.run_id === runId) ?? null,
    };
  })();
  _league = { key: runId, promise };
  promise.catch(() => { _league = null; });
  return promise;
}

// ---- perspectives (doc §7.1) ----------------------------------------------

// per-week values, one unit everywhere: points per week
export function lensInfo(lens, L) {
  const { week } = state.get();
  const last = L?.hzWeeks?.at(-1);
  return {
    week: { label: `Esta semana (S${week})`, short: `S${week}`, unit: "pts", note: "Consenso + Monte Carlo desta semana." },
    horizon: { label: last ? `Horizonte S${week}–S${last}` : "Horizonte", short: "Horizonte", unit: "pts/sem",
      note: `Média por semana de S${week} a S${last}: S${week} pelo consenso, as seguintes pela projeção semanal da ESPN (bye = 0).` },
    season: { label: "Restante da temporada", short: "ROS", unit: "pts/jogo", note: "Projeção ESPN do resto da temporada, por jogo." },
    perf: { label: "Desempenho realizado", short: "Realizado", unit: "pts/jogo", note: "Pontos reais por jogo até agora: evidência observada, não projeção." },
  }[lens];
}
export function lensChips(current, onPick, L, { only = null } = {}) {
  const ls = (only ?? ["week", "horizon", "season", "perf"]).filter((l) => l !== "horizon" || L?.hzWeeks?.length);
  return chips(ls, current, onPick, Object.fromEntries(ls.map((l) => [l, lensInfo(l, L).label])));
}

// ---- owner / status of a catalog row -------------------------------------

export function ownerOf(p, teamId) {
  if (p.team_id == null) return "FA";
  return id(p.team_id) === id(teamId) ? "MINE" : "OTHERS";
}
function statusNode(p) {
  if (p.is_locked) return lockBadge();
  if (p.opp_team === "BYE") return badge("bye", "q");
  return statusBadge(p.injury_status) ?? el("span", { class: "stat__sub" }, "ok");
}
function slotLabel(p) {
  if (p.team_id == null) return "FA";
  return p.lineup_slot === "BE" ? "banco" : p.lineup_slot || "–";
}

// Simulator route for two picked players, or null when the pair is no move.
export function pairMove(a, b, teamId) {
  const o = (p) => ownerOf(p, teamId);
  const [mine, other] = o(a) === "MINE" ? [a, b] : [b, a];
  if (o(mine) !== "MINE") return null;
  if (o(other) === "FA") return { tipo: "ADD_DROP", in: other.player_id, out: mine.player_id };
  if (o(other) === "OTHERS") return { tipo: "TRADE", in: other.player_id, out: mine.player_id, partner: other.team_id };
  if (o(other) === "MINE" && Boolean(mine.is_starter) !== Boolean(other.is_starter)) {
    const [st, be] = mine.is_starter ? [mine, other] : [other, mine];
    return { tipo: "START_SIT", in: be.player_id, out: st.player_id };
  }
  return null;
}

// Contextual action of one row (doc §2.5).
function rowAction(p, teamId, ctx) {
  const stop = (n) => { n.addEventListener("click", (e) => e.stopPropagation()); return n; };
  const o = ownerOf(p, teamId);
  if (o === "FA") return stop(link("Adquirir", "mercado", "simulador", { tipo: "ADD_DROP", in: p.player_id, out: ctx.out }, { ghost: true }));
  if (o === "OTHERS") return stop(link("Troca", "mercado", "simulador", { tipo: "TRADE", in: p.player_id, partner: p.team_id }, { ghost: true }));
  if (p.is_ir) return el("span", { class: "stat__sub" }, "IR");
  if (!p.is_starter) return stop(link("Escalar", "mercado", "simulador", { tipo: "START_SIT", in: p.player_id, out: ctx.out }, { ghost: true }));
  return stop(link("Banco", "mercado", "simulador", { tipo: "START_SIT", out: p.player_id }, { ghost: true,
    title: "Simular tirar este titular" }));
}

// ---- the explorer ----------------------------------------------------------

const selected = new Map();   // player_id -> row; kept across views (doc §8.2)
let limit = 60;

// exclusive base set; "Meu elenco" is an on/off overlay on top of it (param mine=0 = off)
const SEGS = { ALL: "Todos", FA: "Free agents", OTHERS: "Outros times" };
const POSITIONS = ["ALL", "QB", "RB", "WR", "RB/WR", "TE", "K", "DST"];   // "RB/WR" = either
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Meu time / Elenco: the explorer pre-filtered to the managed team.
export async function rosterView(root, params) {
  return explorerView(root, { ...params, seg: "MINE" }, { base: ["time", "elenco"], lockSeg: true });
}

// params: seg (ALL|FA|OTHERS|TEAM|ALT; MINE = only mine, for Meu time), mine, team, slot, out, pos, q, lens
export async function explorerView(root, params, { base = ["mercado", "jogadores"], lockSeg = false } = {}) {
  const { teamId } = state.get();
  const L = await loadLeague();
  const seg = params.seg || "ALL";
  const withMine = params.mine !== "0";
  const pos = params.pos || "ALL";
  const lens = params.lens || "week";
  const set = (patch) => { limit = 60; window.location.hash = href(base[0], base[1], { ...params, ...patch }); };

  let rows = [...L.rosters, ...L.fas];
  let title = null;
  if (seg === "MINE") rows = rows.filter((p) => ownerOf(p, teamId) === "MINE");
  else if (seg in SEGS) rows = rows.filter((p) => {
    const o = ownerOf(p, teamId);
    return o === "MINE" ? withMine : seg === "ALL" || o === seg;
  });
  else if (seg === "TEAM") {
    rows = rows.filter((p) => id(p.team_id) === id(params.team));
    title = `Elenco de ${team(params.team).team_name}`;
  } else if (seg === "ALT") {
    // substitutes for one starting seat: my bench + free agents eligible for it
    const sid = Number(params.slot);
    const slotName = L.slots.find((s) => Number(s.lineup_slot_id) === sid)?.slot_label ?? params.slot;
    rows = rows.filter((p) => slotSet(p).has(sid) && !p.is_ir &&
      (p.team_id == null || (ownerOf(p, teamId) === "MINE" && !p.is_starter)));
    const outP = L.rosters.find((p) => p.player_id === id(params.out));
    title = `Substitutos para ${slotName}${outP ? ` (no lugar de ${outP.player_name})` : ""}: seu banco + free agents elegíveis`;
  }
  if (pos !== "ALL") rows = rows.filter((p) => pos.split("/").includes(fmt.pos(p.position)));
  if (params.q) rows = rows.filter((p) => fold(p.player_name).includes(fold(params.q)));
  const value = (p) => lensValue(p, lens);
  rows.sort((a, b) => value(b) - value(a));
  const shown = rows.slice(0, limit);
  const info = lensInfo(lens, L);

  const toggle = (p) => {
    if (selected.has(p.player_id)) selected.delete(p.player_id);
    else if (selected.size < 4) selected.set(p.player_id, p);
    explorerView(root, params, { base, lockSeg });
  };
  const cols = [
    { key: "_sel", label: "", tight: true, fmt: (v, p) => {
      const cb = el("input", { type: "checkbox", "aria-label": `Selecionar ${p.player_name}`,
        checked: selected.has(p.player_id) ? "" : null, disabled: !selected.has(p.player_id) && selected.size >= 4 ? "" : null });
      cb.addEventListener("click", (e) => { e.stopPropagation(); toggle(p); });
      return cb;
    } },
    { key: "player_name", label: "Jogador", fmt: (v, p) => el("span", { class: "player-cell" }, avatar(p, { size: 30 }), posBadge(p.position), " ", v) },
    { key: "team_id", label: "Dono", fmt: (v, p) => v == null ? el("span", { class: "stat__sub" }, "Free agent") : (() => {
      const b = el("button", { class: "ux-linkbtn", title: "Abrir ficha do time" }, teamBadge(team(v), { size: 18 }));
      b.addEventListener("click", async (e) => { e.stopPropagation(); (await import("./league.js")).openTeam(v); });
      return b;
    })() },
    { key: "lineup_slot", label: "Slot", fmt: (v, p) => slotLabel(p) },
    { key: "opp_team", label: "Jogo", fmt: (v, p) => oppLabel(p) ?? "–" },
    { key: "injury_status", label: "Status", fmt: (v, p) => statusNode(p) },
    { key: "_v", label: info.short, num: true, title: info.note, fmt: (v, p) => el("b", {}, fmt.points(value(p))) },
    lens === "week" ? { key: "p10", label: "P10–P90", fmt: (v, p) => rangeBar(p.p10, p.p50, p.p90) } : null,
    { key: "_act", label: "Ação", fmt: (v, p) => rowAction(p, teamId, { out: params.out }) },
  ].filter(Boolean);

  const sel = [...selected.values()];
  const move = sel.length === 2 ? pairMove(sel[0], sel[1], teamId) : null;
  const selbar = sel.length ? el("div", { class: "ux-selbar" },
    el("span", { class: "stat__sub" }, `${sel.length} selecionado(s): `),
    ...sel.map((p) => el("span", { class: "ux-selchip" }, p.player_name,
      el("button", { class: "ux-linkbtn", "aria-label": `Remover ${p.player_name}`, onclick: () => toggle(p) }, " ✕"))),
    el("span", { class: "spring" }),
    el("button", { class: "ux-btn", onclick: () => openComparator(sel.map((p) => p.player_id), lens) }, "Comparar"),
    move ? el("a", { class: "ux-btn", href: href("mercado", "simulador", move) }, "Simular")
      : el("button", { class: "ux-btn", disabled: "", title: "Selecione 2 jogadores: um seu e um free agent, um de outro time, ou um titular e um reserva seus" }, "Simular"),
    el("button", { class: "ux-btn ux-btn--ghost", onclick: () => { selected.clear(); explorerView(root, params, { base, lockSeg }); } }, "Limpar"))
    : null;

  const search = el("input", { class: "field", type: "search", style: "width:200px;max-width:100%", placeholder: "Buscar…",
    "aria-label": "Buscar jogador no catálogo", value: params.q || "",
    onchange: (e) => set({ q: e.target.value.trim() || null }) });

  mount(root,
    title ? el("div", { class: "cockpit-banner empty" }, title, " · ",
      el("a", { href: href(base[0], base[1], { lens }) }, "limpar filtro")) : null,
    lockSeg ? null : el("div", { class: "toolbar" }, ...chips(Object.keys(SEGS), seg in SEGS ? seg : null,
      (s) => set({ seg: s, team: null, slot: null, out: null }), SEGS),
      seg in SEGS ? el("span", { class: "stat__sub", style: "margin-left:8px" }, "+") : null,
      seg in SEGS ? el("button", { class: "chip" + (withMine ? " active" : ""), "aria-pressed": String(withMine),
        title: "Liga/desliga seus jogadores na lista, para comparar com o resto",
        onclick: () => set({ mine: withMine ? "0" : null }) }, (withMine ? "✓ " : "") + "Meu elenco") : null),
    el("div", { class: "toolbar" }, search, ...chips(POSITIONS, pos, (p) => set({ pos: p }), { ALL: "Todas", DST: "D/ST" })),
    el("div", { class: "toolbar" }, el("span", { class: "stat__sub" }, "Perspectiva"), ...lensChips(lens, (l) => set({ lens: l }), L)),
    el("div", { class: "note-inline", style: "margin:-4px 0 8px" }, `${rows.length} jogadores · ${info.short} em ${info.unit}: ${info.note} Clique na linha para abrir a ficha.`),
    rankTable(shown, cols, { onRow: openPlayer, empty: "Nenhum jogador com esses filtros.",
      rowClass: (p) => ownerOf(p, teamId) === "MINE" ? "cockpit-row--mine" : null }),
    rows.length > shown.length ? el("button", { class: "chip btn-more", onclick: () => { limit += 60; explorerView(root, params, { base, lockSeg }); } },
      `Mostrar mais ${Math.min(60, rows.length - shown.length)}`) : null,
    selbar);
}

// ---- universal comparator (doc §2.6) ----------------------------------------

export async function openComparator(ids, lens = "week") {
  const { teamId, week } = state.get();
  const L = await loadLeague();
  const all = [...L.rosters, ...L.fas];
  const ps = ids.map((x) => all.find((p) => p.player_id === id(x))).filter(Boolean);
  if (!ps.length) return;
  const info = lensInfo(lens, L);
  const isWeek = lens === "week";
  const owner = (p) => ({ MINE: "Meu elenco", FA: "Free agent", OTHERS: team(p.team_id).team_name })[ownerOf(p, teamId)];
  const best = (f) => Math.max(...ps.map((p) => f(p) ?? -Infinity));
  const cell = (p, f, fmtF = fmt.points) => {
    const v = f(p);
    return el("td", { class: "num" + (v != null && ps.length > 1 && v === best(f) ? " ux-best" : "") }, v == null ? "n/d" : fmtF(v));
  };
  const row = (label, f, fmtF, title) => el("tr", {}, el("th", { title }, label), ...ps.map((p) => cell(p, f, fmtF)));
  const na = (p) => null;
  const move = ps.length === 2 ? pairMove(ps[0], ps[1], teamId) : null;

  const d = drawer("Comparar jogadores",
    el("div", { class: "toolbar" }, ...lensChips(lens, (l) => openComparator(ids, l), L)),
    el("div", { class: "note-inline", style: "margin-top:0" }, info.note),
    el("div", { class: "cockpit-tablewrap" }, el("table", { class: "cockpit-table ux-cmp" },
      el("thead", {}, el("tr", {}, el("th", {}, ""), ...ps.map((p) => el("th", { class: "num" },
        el("div", { class: "ux-cmp__head" }, avatar(p, { size: 36 }), el("span", {}, p.player_name),
          el("span", { class: "stat__sub" }, `${fmt.pos(p.position)} · ${owner(p)}`)))))),
      el("tbody", {},
        el("tr", {}, el("th", {}, "Status"), ...ps.map((p) => el("td", { class: "num" }, statusNode(p)))),
        row(`Média (${info.unit})`, (p) => lensValue(p, lens), fmt.points, info.note),
        row("Piso P10", isWeek ? (p) => p.p10 : na, fmt.points, "Só na perspectiva desta semana (distribuição Monte Carlo)"),
        row("Mediana P50", isWeek ? (p) => p.p50 : na),
        row("Teto P90", isWeek ? (p) => p.p90 : na),
        row("Desvio", isWeek ? (p) => p.sim_sd : na),
        row("P(>20)", isWeek ? (p) => p.prob_gt_20 : na, (v) => fmt.prob(v, 0)),
        row("Pts/jogo na temporada", (p) => (p.games_played > 0 ? p.season_points / p.games_played : null), fmt.points,
          "Desempenho realizado: evidência observada, não projeção"),
        row("Jogos", (p) => p.games_played ?? null, (v) => String(v))))),
    L.hzWeeks.length ? sectionLabel(`Próximas semanas (S${week}–S${L.hzWeeks.at(-1)})`) : null,
    ...(L.hzWeeks.length ? ps.map((p) => el("div", { class: "ux-cmp__hz" }, el("div", { class: "stat__sub" }, p.player_name),
      horizonStrip(p.sim_mean, L.hz.get(p.player_id), week, { w0Bye: p.opp_team === "BYE" }) ?? el("span", { class: "stat__sub" }, "sem projeção futura"))) : []),
    el("div", { class: "note-inline" }, "n/d = indisponível nesta perspectiva. Destaque = melhor valor da linha."),
    el("div", { class: "toolbar", style: "margin-top:12px" },
      ...ps.map((p) => el("button", { class: "ux-btn ux-btn--ghost", onclick: () => openPlayer(p) }, `Ficha: ${p.player_name.split(" ").slice(-1)[0]}`)),
      move ? el("a", { class: "ux-btn", href: href("mercado", "simulador", move) }, "Simular movimento") : null));
  d.style.width = `min(${260 + 150 * ps.length}px, 100vw)`;   // one column per player
}
