// UX v2 prototype: Semana / Meu confronto, the Command Center (doc §5.1).
// Situation of the matchup, the decision queue ("o que fazer agora") and the
// lineup status per slot, adapted to the round phase and to a historical pick.

import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, banner, mount, team } from "../app.js";
import { card, teamLogo, teamBadge, winBar, deltaSpan, bar, playerLink, avatar, rangeBar, oppLabel, statusBadge, lockBadge } from "../components.js";
import { fillSeats } from "../trade-sim.js";
import { href, link } from "./shell.js";
import { loadLeague } from "./explorer.js";
import { normalize, groupAcquisitions, roundPhase, seatStatus, buildQueue } from "./opportunities.js";

const id = (x) => (x == null ? null : String(x));
const ST = {
  ok: ["OK", "ok", "sem ação prioritária"], up: ["↑", "up", "melhoria possível: o motor escalaria outro"],
  q: ["!", "q", "questionável"], out: ["!", "risk", "fora do jogo"], bye: ["!", "risk", "bye: não joga"],
  empty: ["!", "risk", "slot vazio: conta 0 ponto"], locked: ["🔒", "lock", "jogo já começou"],
};
const ICON = { RISK: ["!", "risk"], CLASH: ["×", "clash"], LINEUP: ["↑", "lineup"], WAIVER: ["+", "waiver"], TRADE: ["⇄", "trade"] };

function queueItem(item, ctx) {
  const { week, last, actionable } = ctx;
  const H = { week: `na S${week}`, horizon: `somados S${week}–S${last}` };
  let title, why, conseq, action;
  if (item.kind === "RISK") {
    const p = item.player, slot = item.seat.slot;
    const what = { empty: "Slot titular vazio", out: "Titular fora do jogo", bye: "Titular em bye", q: "Titular questionável" }[item.status];
    title = p ? el("span", {}, `${what}: `, playerLink(el("b", {}, p.player_name), p)) : `${what}: ${slot}`;
    why = p ? `${slot} · ${fmt.nflAbbr(p.nfl_team)}${p.injury_status && p.injury_status !== "ACTIVE" ? ` · ${p.injury_status}` : ""}` : slot;
    conseq = item.status === "q" ? "Risco de ficar com o slot sem pontuar." : "Hoje esse slot tende a marcar 0 ponto.";
    action = link("Avaliar alternativas →", "mercado", "jogadores",
      { seg: "ALT", slot: item.seat.slot_id, out: p?.player_id, pos: p ? fmt.pos(p.position) : null });
  } else if (item.kind === "CLASH") {
    const d = item.dst, names = item.players.map((p) => p.player_name).join(", ");
    title = el("span", {}, "Sua defesa enfrenta seu titular: ", playerLink(el("b", {}, d.player_name), d), " × ",
      ...item.players.flatMap((p, i) => [i ? ", " : null, playerLink(el("b", {}, p.player_name), p)]));
    why = `${d.player_name} joga contra ${item.team}, time de ${item.players.map((p) => `${p.player_name} (${fmt.pos(p.position)})`).join(", ")}.`;
    conseq = `Pontos que se anulam em parte: um bom jogo de ${names} tende a ser um jogo ruim para a sua D/ST, e vice-versa.`;
    action = link("Avaliar outras D/ST →", "mercado", "jogadores", { seg: "ALT", slot: item.seat.slot_id, out: d.player_id, pos: "DST" });
  } else if (item.kind === "LINEUP") {
    title = `Ajustar a escalação (${item.n ?? "?"} mudança${item.n === 1 ? "" : "s"})`;
    why = "A escalação ótima do motor rende mais do que a atual.";
    conseq = el("span", {}, deltaSpan(item.impact.week, "pts"), " · ", deltaSpan(item.impact.winPp, "pp"), " de vitória");
    action = link("Ver escalação →", "time", "escalacao");
  } else {
    const g = item.group, v = g.best;
    title = item.kind === "WAIVER"
      ? el("span", {}, "Waiver: pegar ", playerLink(el("b", {}, v.in.player_name), v.in), ", dispensar ", v.out.player_name)
      : el("span", {}, `Troca com ${v.partner.team_name}: receber `, playerLink(el("b", {}, v.in.player_name), v.in), ", ceder ", v.out.player_name);
    why = item.kind === "WAIVER"
      ? (g.variants.length > 1 ? `${g.variants.length} opções de dispensa avaliadas · depende da prioridade de waiver` : "Depende da prioridade de waiver")
      : el("span", {}, "Depende do aceite do parceiro · ele ", deltaSpan(v.impact.partner, "pts"));
    conseq = el("span", {}, deltaSpan(v.impact[item.horizon], "pts"), ` ${H[item.horizon]}`,
      item.horizon === "week" ? el("span", {}, " · ", deltaSpan(v.impact.winPp, "pp"), " de vitória") : null);
    action = link("Simular →", "mercado", "simulador", { tipo: v.type, in: v.in.player_id, out: v.out.player_id });
  }
  if (!actionable) action.textContent = "Ver análise →";
  const [ic, cls] = ICON[item.kind];
  return el("div", { class: "ux-queue-item" },
    el("span", { class: `ux-queue-icon ux-queue-icon--${cls}`, "aria-hidden": "true" }, ic),
    el("div", {}, el("div", { class: "ux-queue-title" }, title),
      el("div", { class: "stat__sub" }, why), el("div", { class: "ux-queue-conseq" }, conseq)),
    el("div", { class: "ux-queue-act" }, action));
}

function seatGrid(seats) {
  return el("div", { class: "ux-seats" }, ...seats.map((s) => {
    const [sym, cls, tip] = ST[s.status];
    const p = s.player;
    const node = el("div", { class: "ux-seat", title: tip },
      el("span", { class: "ux-seat__slot" }, s.slot),
      el("span", { class: "ux-seat__name" }, p ? p.player_name : "vazio"),
      el("span", { class: "num" }, p ? fmt.points(p.sim_mean) : "–"),
      el("span", { class: `ux-seat__st ux-st--${cls}` }, sym));
    return p ? playerLink(node, p) : node;
  }));
}

// both starting lineups slot by slot: best first inside a slot (RB1 vs RB1),
// flex after the fixed positions, a thermometer of the expected-points edge
const SLOT_ORDER = ["QB", "RB", "WR", "TE", "RB/WR", "D/ST", "K"];
const slotRank = (s) => (SLOT_ORDER.includes(s) ? SLOT_ORDER.indexOf(s) : 99);
function labeledSeats(roster, slots) {
  const by = new Map();
  for (const s of fillSeats(roster.filter((p) => p.is_starter), slots)) by.set(s.slot, [...(by.get(s.slot) ?? []), s.player]);
  return [...by].sort(([a], [b]) => slotRank(a) - slotRank(b)).flatMap(([slot, ps]) =>
    ps.sort((a, b) => (b?.sim_mean ?? -1) - (a?.sim_mean ?? -1))
      .map((p, i) => ({ key: `${slot}#${i}`, label: (slot === "RB/WR" ? "FLEX" : slot) + (ps.length > 1 ? i + 1 : ""), player: p })));
}

// full text on desktop, short on a phone (CSS picks one)
const both = (full, short) => [el("span", { class: "ux-full" }, full), el("span", { class: "ux-short" }, short)];
const shortName = (p) => fmt.pos(p.position) === "DST" ? p.player_name.split(" ")[0]
  : p.player_name.split(" ").slice(1).join(" ") || p.player_name;

function duelPlayer(p, opp) {
  const cls = "ux-duel__p" + (opp ? " ux-duel__p--opp" : "");
  if (!p) return el("div", { class: cls }, el("span", { class: "stat__sub" }, "vazio · 0 pt"));
  return playerLink(el("div", { class: cls }, avatar(p, { size: 30 }),
    el("div", { class: "ux-duel__info" },
      el("div", { class: "ux-duel__name", title: p.player_name }, both(p.player_name, shortName(p))),
      el("div", { class: "stat__sub ux-duel__meta" }, fmt.nflAbbr(p.nfl_team), " ", oppLabel(p), " ",
        p.is_locked ? lockBadge() : statusBadge(p.injury_status)))), p);
}

function thermo(edge, scale, title) {
  const w = Math.min(50, (Math.abs(edge) / scale) * 50);
  return el("span", { class: "ux-thermo", title },
    w > 0 ? el("span", { class: `ux-thermo__fill ux-thermo__fill--${edge > 0 ? "me" : "opp"}`,
      style: edge > 0 ? `right:50%;width:${w}%` : `left:50%;width:${w}%` }) : null);
}

function slotDuel(mine, theirs, slots, me, opp, phase) {
  const a = labeledSeats(mine, slots), b = new Map(labeledSeats(theirs, slots).map((s) => [s.key, s]));
  const rows = a.map((s) => ({ label: s.label, p: s.player, q: b.get(s.key)?.player ?? null }));
  const pts = (x) => x?.sim_mean ?? 0;
  const edges = rows.map((r) => pts(r.p) - pts(r.q));
  const scale = Math.max(8, ...edges.map(Math.abs));
  const range = (p) => el("div", { class: "ux-duel__range" },
    !p ? null : p.is_realized ? el("span", { class: "stat__sub" }, "pontos reais") : rangeBar(p.p10, p.p50, p.p90));
  const ptsCell = (p, win, opp) => el("div", { class: "ux-duel__pts" + (opp ? " ux-duel__pts--opp" : "") + (win ? " ux-duel__pts--win" : "") },
    fmt.points(pts(p)));
  const edgeTxt = (e) => el("span", { class: `num ux-duel__edge ux-duel__edge--${e > 0 ? "me" : e < 0 ? "opp" : "eq"}` },
    e === 0 ? "=" : fmt.deltaPts(e));
  const sumMe = rows.reduce((t, r) => t + pts(r.p), 0), sumOpp = rows.reduce((t, r) => t + pts(r.q), 0);
  const wins = edges.filter((e) => e > 0).length, losses = edges.filter((e) => e < 0).length;
  const unit = phase === "final" ? "pontos" : "pontos esperados";

  return card(
    el("div", { class: "ux-card-head" },
      el("span", { class: "section-label", style: "margin:0" }, "Duelo slot a slot"),
      el("span", { class: "stat__sub" }, `você leva vantagem em ${wins} de ${rows.length} slots · ${opp.name} em ${losses}`)),
    el("div", { class: "ux-duel" },
      el("div", { class: "ux-duel__row ux-duel__row--head" },
        el("div", {}, teamBadge(team(me.id), { size: 22, strong: true })),
        el("div", { class: "ux-duel__range" }, "P10–P90"), el("div", { class: "ux-duel__pts" }, "pts"),
        el("div", { class: "ux-duel__mid" }, both("slot · vantagem", "slot")),
        el("div", { class: "ux-duel__pts ux-duel__pts--opp" }, "pts"), el("div", { class: "ux-duel__range" }, "P10–P90"),
        el("div", { class: "ux-duel__p--opp" }, teamBadge(team(opp.id), { size: 22, strong: true }))),
      ...rows.map((r, i) => el("div", { class: "ux-duel__row" },
        duelPlayer(r.p, false), range(r.p), ptsCell(r.p, edges[i] > 0, false),
        el("div", { class: "ux-duel__mid" },
          el("span", { class: "ux-duel__slot" }, r.label),
          thermo(edges[i], scale, `${r.label}: ${fmt.deltaPts(edges[i])} para ${me.name}`),
          edgeTxt(edges[i])),
        ptsCell(r.q, edges[i] < 0, true), range(r.q), duelPlayer(r.q, true))),
      el("div", { class: "ux-duel__row ux-duel__row--total" },
        el("div", {}, both("Soma dos titulares", "Soma")), el("div", { class: "ux-duel__range" }),
        el("div", { class: "ux-duel__pts" + (sumMe > sumOpp ? " ux-duel__pts--win" : "") }, fmt.points(sumMe)),
        el("div", { class: "ux-duel__mid" }, edgeTxt(sumMe - sumOpp)),
        el("div", { class: "ux-duel__pts ux-duel__pts--opp" + (sumOpp > sumMe ? " ux-duel__pts--win" : "") }, fmt.points(sumOpp)),
        el("div", { class: "ux-duel__range" }), el("div"))),
    el("div", { class: "note-inline" },
      `Termômetro: diferença de ${unit} no slot, puxando para o lado mais forte (ciano = você, laranja = ${opp.name}), `,
      `na mesma escala em todas as linhas (cheio = ${fmt.points(scale)} pts). Dentro de cada posição, melhor contra melhor. `,
      "Faixa = P10 a P90 da simulação. A soma dos titulares pode diferir um pouco do placar esperado do motor, que vem da simulação do confronto."));
}

export async function myMatchup(root) {
  const { teamId, runId, bundle, week } = state.get();
  const [L, my, ev, waivers, trades, lineupRecs, roster] = await Promise.all([
    loadLeague(), data.getMatchupForTeam(teamId), data.getLineupEvaluation(teamId), data.getWaiverRecommendations(teamId),
    data.getTradeRecommendations(), data.getLineupRecommendations(teamId), data.getRoster(teamId)]);
  if (!my) { mount(root, banner("empty", "Nenhum confronto deste time nesta captura.")); return; }
  const phase = roundPhase({ tag: L.run?.tag, isHistorical: runId !== bundle, matchups: L.matchups });

  const iAmHome = id(my.home_team_id) === id(teamId);
  const pick = (s) => ({ id: my[`${s}_team_id`], name: my[`${s}_team_name`], exp: my[`${s}_expected`],
    p10: my[`${s}_p10`], p90: my[`${s}_p90`], win: my[`${s}_win_probability`],
    locked: my[`${s}_locked_starters`], total: my[`${s}_total_starters`] });
  const me = pick(iAmHome ? "home" : "away"), opp = pick(iAmHome ? "away" : "home");
  const oppRoster = await data.getRoster(opp.id);
  const ptsLabel = { pre: "pontos esperados", live: "realizado + previsto", final: "pontos finais" }[phase.phase];
  const edge = me.exp - opp.exp;

  const side = (s) => el("div", { class: "hero__side" },
    teamLogo(team(s.id), { size: 56 }),
    el("div", { class: "hero__team" }, s.name),
    el("div", { class: "stat__value stat__value--xl" }, fmt.points(s.exp)),
    el("div", { class: "stat__sub" }, ptsLabel),
    phase.phase === "live" && s.total ? el("div", { class: "stat__sub" }, `${s.locked}/${s.total} titulares já jogaram`) : null,
    phase.phase !== "final" ? el("div", { class: "hero__range", title: "Faixa do placar: P10 a P90" }, `${fmt.points(s.p10)} – ${fmt.points(s.p90)}`) : null);
  const center = el("div", { class: "ux-hero-center" },
    el("div", { class: "stat__label" }, phase.phase === "final" ? "Resultado" : "Chance de vitória"),
    el("div", { class: "stat__value stat__value--xl stat__value--accent" },
      phase.phase === "final" ? (edge > 0 ? "Vitória" : edge < 0 ? "Derrota" : "Empate") : fmt.prob(me.win, 0)));
  const situation = card(
    el("div", { class: "ux-hero" }, side(me), center, side(opp)),
    phase.phase !== "final" ? el("div", { style: "margin:12px 0 4px" }, winBar(me.win, opp.win, { labelA: me.name, labelB: opp.name })) : null,
    el("div", { class: "ux-hero-foot" },
      el("span", { class: "stat__sub" }, phase.phase === "final" ? `Diferença final de ${fmt.points(Math.abs(edge))} pontos`
        : `${edge >= 0 ? "Vantagem" : "Desvantagem"} esperada de ${fmt.points(Math.abs(edge))} pontos · ${fmt.points(my.n_sim, 0)} simulações`),
      link("Detalhar confronto →", "semana", "detalhe", {}, { ghost: true })));

  // decision queue
  const opps = normalize({ waivers, trades, lineupRecs, teamId });
  const upIds = new Set(lineupRecs.map((r) => id(r.player_out_id)));
  const seats = seatStatus(roster, L.slots, upIds);
  const lockedIds = new Set(L.rosters.filter((p) => p.is_locked).map((p) => p.player_id));
  const queue = buildQueue({ seats, evaluation: ev, lockedIds,
    waiverGroups: groupAcquisitions(opps.filter((o) => o.type === "ADD_DROP")),
    tradeGroups: groupAcquisitions(opps.filter((o) => o.type === "TRADE")) });
  const last = L.hzWeeks.at(-1) ?? week;
  const noData = !ev && !waivers.length && !lineupRecs.length;
  const queueCard = card(
    el("div", { class: "ux-card-head" },
      el("span", { class: "section-label", style: "margin:0" }, phase.actionable ? "O que fazer agora" : "O que o motor recomendava nesta captura"),
      el("span", { class: "stat__sub" }, `${queue.length} item(ns)`)),
    !phase.actionable ? banner("stale", phase.historical
      ? "Captura histórica: estes itens são análise daquele momento, não ações atuais."
      : "Rodada encerrada: veja o que aconteceu em Destaques; os itens abaixo são só análise.") : null,
    noData ? banner("empty", "Sem avaliação do motor para este time nesta captura: não dá para dizer se há ações.")
      : queue.length ? queue.map((q) => queueItem(q, { week, last, actionable: phase.actionable }))
        : banner("empty", "Nenhuma ação prioritária identificada nesta captura."),
    el("details", { class: "ux-how" }, el("summary", {}, "Como a fila é ordenada"),
      el("ol", {},
        el("li", {}, "Riscos na escalação: slot vazio, titular fora, em bye ou questionável (jogadores já travados não entram)."),
        el("li", {}, "Conflito: sua D/ST titular joga contra o time NFL de outro titular seu (jogos já iniciados não entram)."),
        el("li", {}, "Ajuste de escalação, quando a escalação ótima do motor supera a atual."),
        el("li", {}, `Melhor waiver: ganho na S${week}; sem ganho na semana, o melhor somado até a S${last}.`),
        el("li", {}, "Melhor troca, pelo mesmo critério. Não há probabilidade de aceite."),
        el("li", {}, "Ordem fixa por tipo, sem misturar unidades num índice único. Ganhos de itens diferentes não somam."))));

  const lineupCard = card(
    el("div", { class: "ux-card-head" },
      el("span", { class: "section-label", style: "margin:0" }, "Situação da escalação"),
      ev ? el("span", { class: "stat__sub" }, `ótima ${fmt.points(ev.optimal_expected)} · atual ${fmt.points(ev.current_expected)}`) : null),
    seatGrid(seats),
    el("div", { class: "ux-legend stat__sub" }, "OK = sem ação · ! = atenção · ↑ = melhoria possível · 🔒 = travado"),
    el("div", { style: "margin-top:10px" }, link("Abrir meu time →", "time", "escalacao", {}, { ghost: true })));

  const others = L.matchups.filter((m) => m !== my && id(m.matchup_id) !== id(my.matchup_id));
  const board = card(
    el("div", { class: "ux-card-head" }, el("span", { class: "section-label", style: "margin:0" }, "Outros confrontos"),
      link("Ver todos os jogos →", "semana", "jogos", {}, { ghost: true })),
    ...others.map((m) => el("div", { class: "lb-row" },
      teamBadge(team(m.home_team_id), { size: 22, strong: m.home_win_probability >= 0.5 }),
      el("span", { class: "num" }, phase.phase === "final" ? fmt.points(m.home_expected) : fmt.prob(m.home_win_probability, 0)),
      bar(m.home_win_probability),
      el("span", { class: "num" }, phase.phase === "final" ? fmt.points(m.away_expected) : fmt.prob(m.away_win_probability, 0)),
      el("div", { class: "lb-row__away" }, teamBadge(team(m.away_team_id), { size: 22, strong: m.away_win_probability > 0.5 })))));

  mount(root,
    situation,
    phase.phase === "final" ? el("div", { class: "cockpit-banner empty", style: "margin-top:12px" },
      "Rodada encerrada. ", el("a", { href: href("semana", "destaques") }, "Ver resumo, eficiência e destaques →")) : null,
    slotDuel(roster, oppRoster, L.slots, me, opp, phase.phase),
    el("div", { class: "ux-grid-main" }, queueCard, lineupCard),
    board);
}
