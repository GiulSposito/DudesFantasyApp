// UX v2 prototype: Mercado / Oportunidades (doc §5.3). Waivers and trades of
// the managed team in one list, normalized (opportunities.js), the same
// incoming player grouped with its outgoing variants, conflicts flagged, every
// impact column with its unit. Objectives are filter presets, not models.

import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, banner, mount, team } from "../app.js";
import { avatar, posBadge, deltaSpan, chips, playerLink, statusBadge, badge, teamBadge } from "../components.js";
import { href } from "./shell.js";
import { loadLeague, openComparator } from "./explorer.js";
import { normalize, groupAcquisitions, conflictsOf, roundPhase, seatStatus } from "./opportunities.js";

const id = (x) => (x == null ? null : String(x));
const POSITIONS = ["ALL", "QB", "RB", "WR", "RB/WR", "TE", "K", "DST"];   // "RB/WR" = either
const OBJECTIVES = {
  vencer: { label: "Vencer esta semana", h: "week", sub: "maior ganho na semana atual" },
  elenco: { label: "Melhorar meu elenco", h: "horizon", sub: "maior ganho somado nesta e nas próximas semanas" },
  lesao: { label: "Cobrir lesão ou bye", h: "week", sub: "só movimentos que tiram um titular lesionado, em bye ou com slot vazio" },
  playoffs: { label: "Preparar próximas semanas", h: "future", sub: "maior ganho somado nas próximas semanas (sem a atual)" },
};
const chosen = new Map();   // group key -> chosen variant id

export async function opportunitiesView(root, params) {
  const { teamId, runId, bundle, week } = state.get();
  const [L, waivers, trades, roster] = await Promise.all([
    loadLeague(), data.getWaiverRecommendations(teamId), data.getTradeRecommendations(), data.getRoster(teamId)]);
  const last = L.hzWeeks.at(-1);
  const obj = OBJECTIVES[params.obj] ? params.obj : null;
  const h = ["week", "future", "horizon"].includes(params.h) ? params.h : (obj ? OBJECTIVES[obj].h : "week");
  const tipo = ["ADD_DROP", "TRADE"].includes(params.tipo) ? params.tipo : "ALL";
  const pos = params.pos || "ALL";
  const showAll = params.todas === "1";
  const set = (patch) => { window.location.hash = href("mercado", "oportunidades", { ...params, ...patch }); };
  const phase = roundPhase({ tag: L.run?.tag, isHistorical: runId !== bundle, matchups: L.matchups });
  const H = {
    week: { label: `S${week}`, title: `Δ pontos esperados da escalação ótima na semana ${week} (motor R)` },
    future: { label: last ? `S${week + 1}–S${last}` : "futuro", title: "Δ somado das próximas semanas, projeção semanal ESPN (motor R)" },
    horizon: { label: last ? `S${week}–S${last}` : "horizonte", title: "Δ somado desta e das próximas semanas (motor R)" },
  };

  // risky starters (objective "cobrir lesão ou bye")
  const riskIds = new Set(seatStatus(roster, L.slots).filter((s) => ["out", "bye", "q"].includes(s.status))
    .map((s) => id(s.player.player_id)));
  const byPid = new Map([...L.rosters, ...L.fas].map((p) => [p.player_id, p]));

  let opps = normalize({ waivers, trades, teamId });
  if (tipo !== "ALL") opps = opps.filter((o) => o.type === tipo);
  if (pos !== "ALL") opps = opps.filter((o) => pos.split("/").includes(fmt.pos(o.in.position)));
  if (params.partner) opps = opps.filter((o) => o.partner?.team_id === id(params.partner));
  if (obj === "lesao") opps = opps.filter((o) => riskIds.has(o.out.player_id));
  const nAll = opps.length;
  if (!showAll) opps = opps.filter((o) => (o.impact[h] ?? 0) > 0.05);
  const groups = groupAcquisitions(opps, h);
  const conflicts = conflictsOf(groups);

  const objCards = el("div", { class: "ux-objectives" }, ...Object.entries(OBJECTIVES).map(([k, o]) =>
    el("a", { class: "ux-objective" + (k === obj ? " active" : ""), href: href("mercado", "oportunidades",
      { ...params, obj: k === obj ? null : k, h: k === obj ? null : o.h }), "aria-pressed": k === obj ? "true" : "false" },
    el("b", {}, o.label), el("span", { class: "stat__sub" }, o.sub))));

  const head = el("div", { class: "ux-opp ux-opp--head" },
    el("span", {}, "Tipo"), el("span", {}, "Movimento"),
    ...["week", "future", "horizon"].map((k) => el("span", { class: "num" + (k === h ? " ux-col-on" : ""), title: H[k].title },
      `Δ ${H[k].label}`, k === "week" ? "" : " (soma)")),
    el("span", { class: "num" }, "Δ vitória"), el("span", {}, "Restrições"), el("span", {}, ""));

  const playerBits = (p) => {
    const full = byPid.get(p.player_id) ?? p;
    return playerLink(el("span", { class: "player-cell" }, avatar(full, { size: 26 }), posBadge(p.position), " ", p.player_name,
      full.is_locked ? " 🔒" : null, statusBadge(full.injury_status) ? el("span", {}, " ", statusBadge(full.injury_status)) : null), full);
  };

  const groupRow = (g) => {
    const v = g.variants.find((x) => x.id === chosen.get(g.key)) ?? g.best;
    const clash = conflicts(g, v);
    const locked = [v.in, v.out].some((p) => byPid.get(p.player_id)?.is_locked);
    const simParams = { tipo: v.type, in: v.in.player_id, out: v.out.player_id };
    const typeCell = el("span", {}, v.type === "TRADE" ? badge("Troca", "accent") : badge("Waiver", "start"));
    // label | player lines; the trade partner goes on its own line, never in the narrow type column
    const line = (label, cls, node) => el("span", { class: "ux-opp__line" },
      el("span", { class: `move-side__label move-side__label--${cls}` }, label), node);
    const move = el("span", { class: "ux-opp__move" },
      v.type === "TRADE" ? line("Com", "", el("span", { class: "ux-opp__partner" }, teamBadge(team(v.partner.team_id), { size: 18 }))) : null,
      line(v.type === "TRADE" ? "Receber" : "Adicionar", "in", playerBits(v.in)),
      line(v.type === "TRADE" ? "Ceder" : "Dispensar", "out", playerBits(v.out)));
    const restr = el("span", { class: "stat__sub" },
      v.type === "TRADE" ? el("span", {}, "aceite do parceiro · ele ", deltaSpan(v.impact.partner, "pts"),
        v.partner.isOpponent ? " · é seu adversário" : "") : "prioridade de waiver",
      locked ? el("div", {}, "🔒 jogador travado") : null,
      clash.length ? el("div", { class: "ux-warn", title: "Outros movimentos da lista tiram o mesmo jogador: dá para executar um ou outro, e os ganhos não somam" },
        `⚠ ${v.out.player_name} também sai em ${clash.length} outro(s)`) : null);
    const variantsBox = g.variants.length > 1 ? el("details", { class: "ux-variants", open: chosen.has(g.key) ? "" : null },
      el("summary", {}, `${g.variants.length - 1} alternativa(s) de ${v.type === "TRADE" ? "cessão" : "dispensa"}`),
      el("div", { role: "radiogroup", "aria-label": "Alternativas" }, ...g.variants.map((x) => el("label", { class: "ux-variant" },
        el("input", { type: "radio", name: `v-${g.key}`, checked: x.id === v.id ? "" : null,
          onchange: () => { chosen.set(g.key, x.id); opportunitiesView(root, params); } }),
        el("span", {}, x.out.player_name, x === g.best ? el("span", { class: "stat__sub" }, " · melhor") : null),
        el("span", { class: "num" }, deltaSpan(x.impact[h], "pts")))))) : null;
    return el("div", { class: "ux-opp" + (locked || !phase.actionable ? " ux-opp--muted" : "") },
      typeCell, el("div", {}, move, variantsBox),
      ...["week", "future", "horizon"].map((k) => el("span", { class: "num" + (k === h ? " ux-col-on" : ""), "data-label": `Δ ${H[k].label}` },
        deltaSpan(v.impact[k], "pts"))),
      el("span", { class: "num", "data-label": "Δ vitória" }, deltaSpan(v.impact.winPp, "pp")),
      restr,
      el("span", { class: "ux-opp__act" },
        el("a", { class: "ux-btn", href: href("mercado", "simulador", simParams) }, "Simular"),
        el("button", { class: "ux-btn ux-btn--ghost", onclick: () => openComparator([v.in.player_id, v.out.player_id], h === "week" ? "week" : "horizon") }, "Comparar")));
  };

  mount(root,
    !phase.actionable ? banner("stale", phase.historical
      ? "Captura histórica: estas eram as oportunidades daquele momento, mostradas só para análise."
      : "Rodada encerrada: oportunidades desta captura são só análise.") : null,
    el("div", { class: "section-label" }, "Qual é o seu objetivo?"),
    objCards,
    el("div", { class: "toolbar" }, el("span", { class: "stat__sub" }, "Tipo"),
      ...chips(["ALL", "ADD_DROP", "TRADE"], tipo, (t) => set({ tipo: t === "ALL" ? null : t }), { ALL: "Todos", ADD_DROP: "Waiver", TRADE: "Troca" }),
      el("span", { class: "stat__sub", style: "margin-left:12px" }, "Horizonte"),
      ...chips(["week", "future", "horizon"], h, (x) => set({ h: x, obj: null }),
        { week: H.week.label, future: `${H.future.label} (soma)`, horizon: `${H.horizon.label} (soma)` })),
    el("div", { class: "toolbar" }, el("span", { class: "stat__sub" }, "Posição que entra"),
      ...chips(POSITIONS, pos, (p) => set({ pos: p === "ALL" ? null : p }), { ALL: "Todas", DST: "D/ST" }),
      params.partner ? el("span", { class: "chip active" }, `Parceiro: ${team(params.partner).team_name} `,
        el("a", { href: href("mercado", "oportunidades", { ...params, partner: null }), "aria-label": "Remover filtro de parceiro" }, "✕")) : null),
    el("div", { class: "section-label" }, `Melhores oportunidades para ${team(teamId).team_name} · ${groups.length} movimento(s)` +
      (showAll ? "" : ` com ganho em ${H[h].label}`)),
    groups.length ? el("div", { class: "ux-opps" }, head, ...groups.map(groupRow))
      : banner("empty", nAll ? `Nenhum movimento com ganho em ${H[h].label} com esses filtros.` : "O motor não gerou movimentos para esses filtros nesta captura."),
    el("div", { class: "toolbar", style: "margin-top:8px" },
      el("a", { class: "chip" + (showAll ? " active" : ""), href: href("mercado", "oportunidades", { ...params, todas: showAll ? null : "1" }) },
        showAll ? "Esconder movimentos sem ganho" : `Mostrar todos (${nAll})`)),
    el("div", { class: "note-inline" },
      "Δ = variação dos pontos esperados da sua escalação ótima, calculada pelo motor R. ",
      `${H.week.label} pelo consenso Monte Carlo; as somas usam a projeção semanal da ESPN (bye = 0). `,
      "Waiver e troca usam a mesma base (seu elenco atual), por isso podem ser comparados. ",
      "Ganhos de linhas diferentes não somam: cada linha é avaliada sozinha sobre o elenco atual. ",
      "Variantes que levam o mesmo jogador ficam agrupadas; abra as alternativas para escolher outra saída."));
}
