// UX v2 prototype: the universal move simulator (doc §5.4). One structure for
// the three move types: what leaves | what comes in, a perspective, before /
// after / gain, win probability. Trade and waiver reuse evaluateTrade() from
// trade-sim.js (the current trade simulator's browser math); a start/sit swaps
// one starter. When the scenario is one of the engine's recommendations, the
// official engine numbers are shown next to the browser estimate.

import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, banner, mount, team } from "../app.js";
import { card, sectionLabel, statRow, statTile, deltaSpan, moveSide, playerLink, bar } from "../components.js";
import { strengthStrip, normalOverlay } from "../charts.js";
import { evaluateTrade, fillSeats, slotSet, winProb } from "../trade-sim.js";
import { href } from "./shell.js";
import { loadLeague, lensInfo, lensChips, ownerOf } from "./explorer.js";
import { roundPhase } from "./opportunities.js";

const id = (x) => (x == null ? null : String(x));
const TYPES = { START_SIT: "Escalação", ADD_DROP: "Waiver", TRADE: "Troca" };
const POS = ["QB", "RB", "WR", "TE", "K", "DST"];
const Z90 = 1.2815516;
const num = (x) => (x == null || Number.isNaN(Number(x)) ? 0 : Number(x));

function picker(label, players, cur, onPick) {
  const opt = (p) => el("option", { value: p.player_id, selected: p.player_id === cur ? "" : null },
    `${p.player_name} · ${fmt.pos(p.position)} · ${fmt.points(p.sim_mean)}${p.is_locked ? " · 🔒" : ""}${p.opp_team === "BYE" ? " · bye" : ""}`);
  const groups = POS.map((pos) => [pos, players.filter((p) => fmt.pos(p.position) === pos)
    .sort((a, b) => num(b.sim_mean) - num(a.sim_mean))]).filter(([, ps]) => ps.length);
  return el("label", { class: "ux-pick" }, el("span", { class: "stat__sub" }, label),
    el("select", { class: "field", onchange: (e) => onPick(e.target.value || null) },
      el("option", { value: "" }, "escolher…"),
      ...groups.map(([pos, ps]) => el("optgroup", { label: pos === "DST" ? "D/ST" : pos }, ...ps.map(opt)))));
}

function probBars(before, after) {
  const row = (label, p) => el("div", { class: "ux-prob" }, el("span", { class: "stat__sub" }, label), bar(p),
    el("b", {}, fmt.prob(p, 0)));
  return el("div", {}, row("Antes", before), row("Depois", after),
    el("div", { class: "stat__sub" }, "Variação: ", deltaSpan(after - before, "pp")));
}

// the engine row matching this scenario, if any
function engineRow(tipo, inId, outId, recs, teamId) {
  if (tipo === "ADD_DROP") return recs.waivers.find((w) => id(w.add_player_id) === inId && id(w.drop_player_id) === outId);
  if (tipo === "TRADE") return recs.trades.find((t) => id(t.my_team_id) === id(teamId) && id(t.give_player_id) === outId && id(t.receive_player_id) === inId);
  return recs.lineup.find((r) => id(r.player_in_id) === inId && id(r.player_out_id) === outId);
}

function engineBlock(tipo, row, L) {
  const { week } = state.get();
  const last = L.hzWeeks.at(-1);
  if (!row) {
    return el("div", { class: "ux-src ux-src--none" },
      el("div", { class: "ux-src__title" }, "Motor R"),
      el("div", { class: "stat__sub" }, "Este cenário não está entre as recomendações calculadas pelo motor nesta captura. Só a estimativa do navegador está disponível."));
  }
  const k = tipo === "TRADE"
    ? { w: "my_delta_expected", f: "my_delta_future", h: "my_delta_horizon", p: "my_delta_win_probability" }
    : { w: "delta_expected", f: "delta_future", h: "delta_horizon", p: "delta_win_probability" };
  const kv = (label, v) => el("div", { class: "kv" }, el("span", {}, label), el("span", {}, v));
  return el("div", { class: "ux-src" },
    el("div", { class: "ux-src__title" }, "Motor R (oficial)"),
    el("div", { class: "stat__sub" }, "Monte Carlo do pipeline, escalação ótima exata. É o número que ranqueia as recomendações."),
    kv(`Δ semana (S${week})`, deltaSpan(row[k.w], "pts")),
    kv("Δ chance de vitória", deltaSpan(row[k.p], "pp")),
    tipo === "START_SIT" ? kv("Semanas futuras", "não se aplica: escalação não muda o elenco") : null,
    tipo !== "START_SIT" && last ? kv(`Δ S${week + 1}–S${last} (soma)`, deltaSpan(row[k.f], "pts")) : null,
    tipo !== "START_SIT" && last ? kv(`Δ S${week}–S${last} (soma)`, deltaSpan(row[k.h], "pts")) : null,
    tipo === "TRADE" ? kv("Δ do parceiro na semana", deltaSpan(row.their_delta_expected, "pts")) : null);
}

// start/sit: the ESPN starters with one swap, this week only
function startSit(mine, slots, matchups, teamId, outP, inP) {
  const seats = fillSeats(mine.filter((p) => p.is_starter), slots);
  const seat = seats.find((s) => s.player?.player_id === outP.player_id);
  if (!seat) return { error: `${outP.player_name} não está entre os titulares.` };
  if (!slotSet(inP).has(seat.slot_id)) return { error: `${inP.player_name} não é elegível para o slot ${seat.slot}.` };
  const cur = seats.map((s) => s.player).filter(Boolean);
  const after = cur.map((p) => (p === seat.player ? inP : p));
  const st = (ps) => ({ mu: ps.reduce((s, p) => s + num(p.sim_mean), 0), sd: Math.sqrt(ps.reduce((s, p) => s + num(p.sim_sd) ** 2, 0)) });
  const before = st(cur), aft = st(after);
  const m = matchups.find((x) => id(x.home_team_id) === id(teamId) || id(x.away_team_id) === id(teamId));
  let opp = null;
  if (m) {
    const side = id(m.home_team_id) === id(teamId) ? "away" : "home";
    opp = { mu: num(m[`${side}_expected`]), sd: Math.max(0, (num(m[`${side}_p90`]) - num(m[`${side}_p10`])) / (2 * Z90)) };
  }
  return { me: { before, after: aft, delta: aft.mu - before.mu },
    winBefore: opp ? winProb(before, opp) : null, winAfter: opp ? winProb(aft, opp) : null, opp, seat };
}

export async function simulatorView(root, params) {
  const { teamId, runId, bundle, week } = state.get();
  const [L, waivers, trades, lineup, ev] = await Promise.all([
    loadLeague(), data.getWaiverRecommendations(teamId), data.getTradeRecommendations(),
    data.getLineupRecommendations(teamId), data.getLineupEvaluation(teamId)]);
  const tipo = TYPES[params.tipo] ? params.tipo : "ADD_DROP";
  const lens = tipo === "START_SIT" ? "week" : (params.lens || "week");
  const set = (patch) => { window.location.hash = href("mercado", "simulador", { ...params, ...patch }); };
  const mine = L.rosters.filter((p) => ownerOf(p, teamId) === "MINE");
  const all = [...L.rosters, ...L.fas];
  const find = (x) => all.find((p) => p.player_id === id(x)) ?? null;
  const phase = roundPhase({ tag: L.run?.tag, isHistorical: runId !== bundle, matchups: L.matchups });

  let outP = find(params.out), inP = find(params.in);
  if (outP && ownerOf(outP, teamId) !== "MINE") outP = null;
  // a waiver opened with only the player to add: start from the engine's best
  // drop for him, else the weakest bench player (labelled as a suggestion)
  let suggested = false;
  if (tipo === "ADD_DROP" && inP && !outP) {
    const w = waivers.filter((x) => id(x.add_player_id) === inP.player_id).sort((a, b) => num(b.delta_expected) - num(a.delta_expected))[0];
    outP = w ? find(w.drop_player_id) : mine.filter((p) => !p.is_starter && !p.is_ir).sort((a, b) => num(a.sim_mean) - num(b.sim_mean))[0] ?? null;
    suggested = Boolean(outP);
  }
  const partnerId = tipo === "TRADE" ? (inP?.team_id ?? params.partner ?? null) : null;

  // ---- pickers -----------------------------------------------------------
  const typeTabs = el("div", { class: "ux-tabs ux-tabs--inner", role: "tablist", "aria-label": "Tipo de movimento" },
    ...Object.entries(TYPES).map(([k, label]) => el("a", { class: "ux-tab", role: "tab", "aria-selected": k === tipo ? "true" : "false",
      href: href("mercado", "simulador", { tipo: k, out: outP?.player_id, lens: params.lens }) }, label)));

  let outList, inList, outLabel, inLabel;
  if (tipo === "START_SIT") {
    outLabel = "Vai para o banco"; inLabel = "Entra como titular";
    outList = mine.filter((p) => p.is_starter);
    const seat = outP ? fillSeats(mine.filter((p) => p.is_starter), L.slots).find((s) => s.player?.player_id === outP.player_id) : null;
    inList = mine.filter((p) => !p.is_starter && !p.is_ir && (!seat || slotSet(p).has(seat.slot_id)));
  } else if (tipo === "ADD_DROP") {
    outLabel = "Dispensar"; inLabel = "Adicionar (free agent)";
    outList = mine;
    inList = [...L.fas].sort((a, b) => num(b.sim_mean) - num(a.sim_mean)).slice(0, 250);
    if (inP && !inList.includes(inP)) inList.push(inP);
  } else {
    outLabel = "Você cede"; inLabel = "Você recebe";
    outList = mine;
    inList = L.rosters.filter((p) => partnerId && p.team_id === id(partnerId));
  }
  const partners = [...new Set(L.rosters.map((p) => p.team_id))].filter((t) => t !== id(teamId))
    .sort((a, b) => team(a).team_name.localeCompare(team(b).team_name));
  const sideCard = (p, label, kind) => p ? playerLink(moveSide(p, label, kind, p), p)
    : el("div", { class: "stat__sub", style: "padding:12px 0" }, "Nenhum jogador escolhido.");

  const pickers = el("div", { class: "ux-sim-cols" },
    card(picker(outLabel, outList, outP?.player_id, (v) => set({ out: v })),
      sideCard(outP, outLabel, "out"),
      suggested ? el("div", { class: "note-inline" }, "Sugestão inicial: a dispensa que o motor indica para esse jogador (ou o reserva de menor projeção). Troque à vontade.") : null),
    card(tipo === "TRADE" ? el("label", { class: "ux-pick" }, el("span", { class: "stat__sub" }, "Time parceiro"),
      el("select", { class: "field", onchange: (e) => set({ partner: e.target.value || null, in: null }) },
        el("option", { value: "" }, "escolher…"),
        ...partners.map((t) => el("option", { value: t, selected: t === id(partnerId) ? "" : null }, team(t).team_name)))) : null,
      picker(inLabel, inList, inP?.player_id, (v) => set({ in: v })),
      sideCard(inP, inLabel, "in")));

  // variants the engine evaluated for the same incoming player
  const variants = inP && tipo === "ADD_DROP" ? waivers.filter((w) => id(w.add_player_id) === inP.player_id)
    : inP && tipo === "TRADE" ? trades.filter((t) => id(t.my_team_id) === id(teamId) && id(t.receive_player_id) === inP.player_id) : [];
  const variantBar = variants.length > 1 || (variants.length === 1 && id(variants[0][tipo === "TRADE" ? "give_player_id" : "drop_player_id"]) !== outP?.player_id)
    ? el("div", { class: "toolbar" }, el("span", { class: "stat__sub" }, tipo === "TRADE" ? "Outras cessões avaliadas pelo motor:" : "Outras dispensas avaliadas pelo motor:"),
      ...variants.map((v) => {
        const o = tipo === "TRADE" ? v.give_player_id : v.drop_player_id;
        const d = tipo === "TRADE" ? v.my_delta_expected : v.delta_expected;
        return el("a", { class: "chip" + (id(o) === outP?.player_id ? " active" : ""), href: href("mercado", "simulador", { ...params, out: id(o) }) },
          `${tipo === "TRADE" ? v.give_player_name : v.drop_player_name} ${fmt.deltaPts(d)}`);
      })) : null;

  const warnings = [];
  if (!phase.actionable) warnings.push(banner("stale", phase.historical
    ? "Captura histórica: cenário apenas para análise, não para executar agora."
    : "Rodada encerrada: cenário apenas para análise."));
  for (const p of [outP, inP]) if (p?.is_locked) warnings.push(banner("stale", `🔒 ${p.player_name} já jogou ou está jogando: este movimento não é executável nesta semana.`));
  if (tipo === "ADD_DROP") warnings.push(el("div", { class: "note-inline" }, "Waiver: depende da prioridade / disponibilidade na ESPN."));
  if (tipo === "TRADE") warnings.push(el("div", { class: "note-inline" }, "Troca: depende do aceite do parceiro. O benefício do parceiro não é probabilidade de aceitação."));

  // ---- engine overview when nothing is picked -----------------------------
  if (!outP || !inP) {
    const hint = tipo === "START_SIT" && ev
      ? card(el("div", { class: "ux-src__title" }, "Escalação ótima segundo o motor"),
        statRow([statTile("Atual", fmt.points(ev.current_expected)), statTile("Ótima", fmt.points(ev.optimal_expected)),
          statTile("Ganho", fmt.deltaPts(ev.delta_expected), fmt.deltaPp(ev.delta_win_probability))]),
        lineup.length ? el("div", { class: "toolbar", style: "margin-top:12px" }, el("span", { class: "stat__sub" }, "Carregar uma mudança recomendada:"),
          ...lineup.map((r) => el("a", { class: "chip", href: href("mercado", "simulador", { tipo, in: id(r.player_in_id), out: id(r.player_out_id) }) },
            `${r.player_in_name} no lugar de ${r.player_out_name}`)))
          : el("div", { class: "stat__sub" }, "O motor não recomenda mudanças: a escalação atual já é a ótima."))
      : banner("empty", "Escolha os dois lados do movimento, ou abra um cenário a partir de Oportunidades, do Explorer ou da Semana.");
    mount(root, typeTabs, ...warnings, pickers, variantBar, hint);
    return;
  }

  // ---- evaluate -------------------------------------------------------------
  const weeksLeft = Math.max(0, (L.run?.final_scoring_period ?? 17) - week + 1);
  let res = null, error = null, lensR = null;
  if (tipo === "START_SIT") {
    const s = startSit(mine, L.slots, L.matchups, teamId, outP, inP);
    if (s.error) error = s.error; else res = s;
  } else {
    const ctx = { slots: L.slots, matchups: L.matchups, myTeamId: id(teamId), giveId: outP.player_id, receiveId: inP.player_id, weeksLeft };
    const r = tipo === "TRADE"
      ? evaluateTrade({ ...ctx, rosters: L.rosters, freeAgents: L.fas, partnerId: inP.team_id })
      // waiver = a "trade" with a pseudo team holding the free agent; only my side is read
      : evaluateTrade({ ...ctx, rosters: [...L.rosters, { ...inP, team_id: "__FA__" }],
        freeAgents: L.fas.filter((p) => p !== inP), partnerId: "__FA__" });
    if (!r) error = "Não foi possível montar esse movimento.";
    else {
      lensR = r.lenses[lens] ?? r.lenses.week;
      res = { me: lensR.me, them: lensR.them, winBefore: lens === "week" ? r.lenses.week.me.winBefore : null,
        winAfter: lens === "week" ? r.lenses.week.me.winAfter : null, r };
    }
  }
  if (error) { mount(root, typeTabs, ...warnings, pickers, variantBar, banner("error", error)); return; }

  const info = lensInfo(lens, L);
  const after = [];
  const gain = el("div", { class: "ux-sim-result" },
    el("div", { class: "toolbar" }, el("span", { class: "stat__sub" }, "Perspectiva"),
      ...(tipo === "START_SIT" ? [el("span", { class: "chip active" }, lensInfo("week", L).label),
        el("span", { class: "stat__sub" }, "Escalação vale só para esta semana: sem ganho futuro.")]
        : lensChips(lens, (l) => set({ lens: l }), L))),
    statRow([
      statTile("Antes", fmt.points(res.me.before.mu), info.unit),
      statTile("Depois", fmt.points(res.me.after.mu), info.unit),
      statTile("Ganho", el("span", {}, deltaSpan(res.me.delta, "raw")), info.unit, { accent: true }),
    ]),
    sectionLabel("Impacto na chance de vitória"),
    res.winBefore != null ? probBars(res.winBefore, res.winAfter)
      : el("div", { class: "stat__sub" }, lens === "week" ? "Indisponível: sem confronto nesta captura."
        : "Indisponível nesta perspectiva: adversários e escalações futuras ainda são desconhecidos."),
    lens === "horizon" && res.me.after.weeks ? el("div", { class: "toolbar", style: "margin-top:8px" },
      el("span", { class: "stat__sub" }, "Ganho por semana:"),
      ...res.me.after.weeks.map((v, i) => el("span", {}, `S${week + i} `, deltaSpan(v - res.me.before.weeks[i], "raw")))) : null,
    lens === "season" && lensR?.weeksLeft ? el("div", { class: "stat__sub", style: "margin-top:8px" },
      `Em ${lensR.weeksLeft} semanas restantes: `, deltaSpan(lensR.me.total, "pts"),
      ` (faixa ${fmt.deltaPts(lensR.me.total - lensR.me.band)} a ${fmt.deltaPts(lensR.me.total + lensR.me.band)})`) : null);

  const partnerBlock = tipo === "TRADE" ? card(
    el("div", { class: "ux-src__title" }, `Parceiro: ${team(inP.team_id).team_name}`),
    statRow([statTile("Antes", fmt.points(res.them.before.mu), info.unit), statTile("Depois", fmt.points(res.them.after.mu), info.unit),
      statTile("Ganho dele", el("span", {}, deltaSpan(res.them.delta, "raw")), info.unit)]),
    res.r.lenses.week.partnerIsOpponent ? el("div", { class: "note-inline" }, "O parceiro é o seu adversário nesta semana: a chance de vitória já considera a escalação dele depois da troca.") : null,
    el("div", { class: "note-inline" }, "Benefício do parceiro não é probabilidade de aceitação."),
    el("div", { id: "ux-sim-strength" })) : null;
  if (tipo === "TRADE") after.push(() => strengthStrip(document.getElementById("ux-sim-strength"), lensR.strength,
    { me: team(teamId).team_name, them: team(inP.team_id).team_name, unit: info.unit }));

  const distBlock = lens === "week" && (res.r?.lenses.week.opponent || res.opp) ? el("div", { id: "ux-sim-dist" }) : null;
  if (distBlock) after.push(() => normalOverlay(document.getElementById("ux-sim-dist"),
    { before: res.me.before, after: res.me.after, opp: res.r?.lenses.week.opponent?.after ?? res.opp }));

  const row = engineRow(tipo, inP.player_id, outP.player_id, { waivers, trades, lineup }, teamId);
  mount(root,
    typeTabs, ...warnings, pickers, variantBar,
    el("div", { class: "grid-2" },
      card(el("div", { class: "ux-src ux-src--browser" },
        el("div", { class: "ux-src__title" }, "Estimativa no navegador"),
        el("div", { class: "stat__sub" }, tipo === "START_SIT"
          ? "Soma dos titulares da ESPN com a troca + chance de vitória por aproximação normal."
          : "Escalação ótima gulosa nas regras de slot da liga + aproximação normal: o mesmo cálculo do simulador de trocas atual.")),
        gain, distBlock),
      el("div", {}, card(engineBlock(tipo, row, L)), partnerBlock)),
    el("div", { class: "note-inline" }, "Execução oficial na ESPN: este simulador não altera nada na liga. ",
      el("a", { href: "https://fantasy.espn.com/football/", target: "_blank", rel: "noopener" }, "Abrir ESPN Fantasy ↗")));
  for (const f of after) f();
}
