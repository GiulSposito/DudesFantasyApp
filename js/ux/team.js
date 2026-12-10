// UX v2 prototype: Meu time / Escalação (current x optimal, one row per slot)
// and Planejamento (position strength vs the league over the next weeks).

import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, banner, mount } from "../app.js";
import { card, sectionLabel, statRow, statTile, deltaSpan, avatar, posBadge, statusBadge, lockBadge, playerLink, badge,
  playerRow, playerRowHeader } from "../components.js";
import { heatmap } from "../charts.js";
import { fillSeats, positionStrength } from "../trade-sim.js";
import { link, go } from "./shell.js";
import { loadLeague } from "./explorer.js";

const id = (x) => (x == null ? null : String(x));

function who(p) {
  if (!p) return el("span", { class: "stat__sub" }, "vazio");
  return playerLink(el("span", { class: "player-cell" }, avatar(p, { size: 28 }), posBadge(p.position), " ", p.player_name, " ",
    p.is_locked ? lockBadge() : statusBadge(p.injury_status), p.opp_team === "BYE" ? " · bye" : "",
    el("span", { class: "stat__sub" }, ` ${fmt.points(p.sim_mean)}`)), p);
}

// current and optimal starters seat by seat; inside a multi-seat slot a player
// kept by the optimizer stays on his row
function pairSeats(cur, opt) {
  const rows = [];
  for (const sid of [...new Set([...cur, ...opt].map((s) => s.slot_id))]) {
    const c = cur.filter((s) => s.slot_id === sid), o = opt.filter((s) => s.slot_id === sid);
    const keep = c.filter((s) => s.player && o.some((x) => x.player?.player_id === s.player.player_id));
    const cRest = c.filter((s) => !keep.includes(s));
    const oRest = o.filter((s) => !keep.some((k) => k.player.player_id === s.player?.player_id));
    for (const k of keep) rows.push({ slot: k.slot, slot_id: sid, cur: k.player, opt: k.player });
    for (let i = 0; i < Math.max(cRest.length, oRest.length); i++) {
      rows.push({ slot: (cRest[i] || oRest[i]).slot, slot_id: sid, cur: cRest[i]?.player ?? null, opt: oRest[i]?.player ?? null });
    }
  }
  return rows;
}

export async function lineupView(root) {
  const { teamId } = state.get();
  const [L, roster, ev, recs] = await Promise.all([loadLeague(), data.getRoster(teamId), data.getLineupEvaluation(teamId),
    data.getLineupRecommendations(teamId)]);
  // the engine's swaps (start/sit pairs): a slot row links to the swap that changes it
  const recIn = new Map(recs.map((r) => [id(r.player_in_id), r]));
  const recOut = new Map(recs.map((r) => [id(r.player_out_id), r]));
  if (!ev) { mount(root, banner("empty", "Sem avaliação de escalação do motor para este time nesta captura.")); return; }
  const slotId = new Map(L.slots.map((s) => [s.slot_label, Number(s.lineup_slot_id)]));
  const cur = fillSeats(roster.filter((p) => p.is_starter), L.slots);
  const opt = fillSeats(roster.filter((p) => p.is_optimal_starter)
    .map((p) => ({ ...p, lineup_slot_id: slotId.get(p.optimal_slot) ?? p.lineup_slot_id })), L.slots);
  const rows = pairSeats(cur, opt);

  const table = el("div", { class: "ux-lineup" },
    el("div", { class: "ux-lineup__row ux-lineup__row--head" },
      el("span", {}, "Slot"), el("span", {}, "Atual"), el("span", {}, "Recomendado"),
      el("span", { class: "num", title: "Projeção de quem entra menos a de quem sai, na troca de titular que coloca este jogador" }, "Ganho"), el("span", {}, "")),
    ...rows.map((r) => {
      const same = r.cur && r.opt && r.cur.player_id === r.opt.player_id;
      const entering = r.opt && recIn.get(r.opt.player_id);
      const rec = entering || (r.cur && recOut.get(r.cur.player_id));
      // lineup_recommendations.delta_expected is the whole lineup's gain; one
      // swap's share is what comes in minus what goes out
      const swapGain = (x) => (roster.find((p) => id(p.player_id) === id(x.player_in_id))?.sim_mean ?? 0)
        - (roster.find((p) => id(p.player_id) === id(x.player_out_id))?.sim_mean ?? 0);
      const gain = same ? "–" : entering ? el("span", { title: `Troca: ${entering.player_in_name} no lugar de ${entering.player_out_name}` }, deltaSpan(swapGain(entering), "pts"))
        : el("span", { class: "stat__sub", title: "Jogador já titular que muda de slot no rearranjo ótimo" }, "rearranjo");
      const action = rec && !same ? link("Validar →", "mercado", "simulador", { tipo: "START_SIT", in: id(rec.player_in_id), out: id(rec.player_out_id) })
        : link("Alternativas", "mercado", "jogadores", { seg: "ALT", slot: r.slot_id, out: r.cur?.player_id }, { ghost: true });
      return el("div", { class: "ux-lineup__row" + (same ? "" : " ux-lineup__row--change") },
        el("span", { class: "ux-lineup__slot" }, r.slot),
        el("span", {}, who(r.cur)),
        el("span", {}, same ? el("span", { class: "stat__sub" }, "Manter") : who(r.opt)),
        el("span", { class: "num" }, gain),
        el("span", { class: "ux-lineup__act" }, action));
    }));

  // starters seat by seat, then bench and IR: one table, the bench's columns
  const slotRow = (slot, node, cls = "") => el("div", { class: "ux-slotrow" + cls }, el("span", { class: "ux-slotrow__slot" }, slot), node);
  const line = (p) => playerRow(p, { optimal: p.is_optimal_starter,
    badge: recIn.has(id(p.player_id)) ? badge("↑ escalar", "start") : recOut.has(id(p.player_id)) ? badge("↓ banco", "out") : null });
  const bench = roster.filter((p) => !p.is_starter && !p.is_ir).sort((a, b) => (b.sim_mean ?? 0) - (a.sim_mean ?? 0));
  const ir = roster.filter((p) => p.is_ir);
  const divider = (text) => el("div", { class: "ux-slotrow__div" }, text);
  const rosterTable = el("div", { class: "cockpit-card cockpit-card--tight" },
    slotRow("Slot", playerRowHeader(), " ux-slotrow--head"),
    divider(`Titulares (${cur.filter((s) => s.player).length}/${cur.length})`),
    ...cur.map((s) => s.player ? slotRow(s.slot, line(s.player))
      : slotRow(s.slot, el("div", { class: "player-row" }, el("span"), el("span", { class: "stat__sub" }, "Slot vazio: conta 0 ponto")), " ux-slotrow--empty")),
    divider(`Banco (${bench.length})`),
    ...bench.map((p) => slotRow("BE", line(p))),
    ir.length ? divider(`IR (${ir.length})`) : null,
    ...ir.map((p) => slotRow("IR", line(p))));

  const details = el("details", { class: "ux-embed" },
    el("summary", {}, "Mudanças recomendadas e mapa de comparação ", el("span", { class: "ux-origin" }, "atual · Escalação")));
  const holder = el("div");
  details.append(holder);
  details.addEventListener("toggle", async () => {
    if (!details.open || holder.childElementCount) return;
    await (await import("../pages/lineup.js")).render(holder);
    // starters / bench / IR are already in the table above: drop them from the embed
    for (const label of [...holder.querySelectorAll(":scope > .section-label")])
      if (/^(Titulares|Banco|IR) \(/.test(label.textContent)) { label.nextElementSibling?.remove(); label.remove(); }
  });

  mount(root,
    statRow([
      statTile("Escalação atual", fmt.points(ev.current_expected), `vitória ${fmt.prob(ev.current_win_probability, 0)}`),
      statTile("Escalação ótima", fmt.points(ev.optimal_expected), `vitória ${fmt.prob(ev.optimal_win_probability, 0)}`),
      statTile("Ganho potencial", fmt.deltaPts(ev.delta_expected), fmt.deltaPp(ev.delta_win_probability), { accent: ev.delta_expected > 0.05 }),
    ]),
    sectionLabel("Atual × recomendado, slot a slot"),
    card(table, el("div", { class: "note-inline" },
      "Ganho potencial = escalação ótima do motor menos a atual. O ganho de cada linha é o da troca de titular recomendada pelo motor que coloca aquele jogador (quem entra menos quem sai); com FLEX o ótimo é global (um titular pode só mudar de slot, \"rearranjo\"), então não some as linhas por conta própria. Slots derivados das regras da liga.")),
    sectionLabel("Titulares e banco"),
    rosterTable,
    el("div", { class: "note-inline" }, "Mesmas colunas para titulares e reservas. Fundo destacado = titular na escalação ótima do motor; ↑ escalar / ↓ banco = mudanças recomendadas."),
    details);
}

// ---- planning --------------------------------------------------------------

const POS_ORDER = ["QB", "RB", "WR", "TE", "K", "D/ST"];

export async function planningView(root) {
  const { teamId, week } = state.get();
  const L = await loadLeague();
  const lenses = ["week", ...L.hzWeeks.map((_, i) => `hz${i}`)];
  const weeks = [week, ...L.hzWeeks];
  const byTeam = new Map();
  for (const p of L.rosters) {
    if (!byTeam.has(p.team_id)) byTeam.set(p.team_id, []);
    byTeam.get(p.team_id).push(p);
  }
  const mine = id(teamId);
  // strength[lens][team][pos] = points of the optimal starters at that position
  const strength = lenses.map((l) => new Map([...byTeam].map(([t, ps]) => [t, positionStrength(ps, L.slots, l)])));
  const positions = POS_ORDER.filter((pos) => strength.some((m) => [...m.values()].some((o) => o[pos] != null)));
  const z = positions.map((pos) => strength.map((m) => {
    const vals = [...m.values()].map((o) => o[pos] ?? 0);
    const avg = vals.reduce((s, x) => s + x, 0) / (vals.length || 1);
    return (m.get(mine)?.[pos] ?? 0) - avg;
  }));
  const x = weeks.map((w) => `S${w}`);

  const needs = [];
  positions.forEach((pos, i) => z[i].forEach((v, j) => { if (v <= -2) needs.push({ pos, wk: weeks[j], j, v }); }));
  needs.sort((a, b) => a.v - b.v);

  const heat = el("div", { id: "ux-plan-heat" });
  mount(root,
    !L.hzWeeks.length ? banner("stale", "Sem projeções das próximas semanas nesta captura: o planejamento mostra só a semana atual.") : null,
    sectionLabel(`Força projetada por posição contra a média da liga (S${week}–S${weeks.at(-1)})`),
    card(heat, el("div", { class: "note-inline" },
      "Pontos dos seus titulares ótimos na posição menos a média dos times da liga (FLEX contado na posição do jogador). ",
      `S${week}: consenso Monte Carlo; S${week + 1} em diante: projeção semanal da ESPN (bye = 0). `,
      "Aproximação calculada no navegador. Clique numa célula para buscar jogadores da posição.")),
    sectionLabel("Necessidades identificadas"),
    needs.length ? card(...needs.slice(0, 8).map((n) => el("div", { class: "ux-need" },
      el("span", {}, el("b", {}, n.pos), ` na S${n.wk}: `, deltaSpan(n.v, "pts"), " contra a média da liga"),
      el("span", { class: "spring" }),
      link("Buscar no mercado →", "mercado", "oportunidades", { pos: fmt.pos(n.pos), h: n.j === 0 ? "week" : "future" }),
      link("Free agents", "mercado", "jogadores", { seg: "FA", pos: fmt.pos(n.pos), lens: n.j === 0 ? "week" : "horizon" }, { ghost: true }))))
      : banner("empty", "Nenhuma posição mais de 2 pontos abaixo da média da liga nessas semanas."));

  heatmap(heat, { z, x, y: positions, zmid: 0, hover: "%{y} · %{x}: %{z:+.1f} pts contra a média<extra></extra>" });
  // drill-down: a cell opens the explorer on that position
  setTimeout(() => heat.on?.("plotly_click", (e) => {
    const pt = e.points?.[0];
    if (pt) go("mercado", "jogadores", { seg: "FA", pos: fmt.pos(pt.y), lens: pt.x === `S${week}` ? "week" : "horizon" });
  }), 0);
}
