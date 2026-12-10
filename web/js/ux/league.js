// UX v2 prototype: Liga / Competição (standings + the current Rank page) and
// the canonical team drawer (doc §5.5). Inspecting a team never changes the
// managed team (state.teamId).

import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, mount, team } from "../app.js";
import { sectionLabel, rankTable, teamBadge, teamLogo, drawer, statRow, statTile, deltaSpan, bar } from "../components.js";
import { positionStrength } from "../trade-sim.js";
import { href } from "./shell.js";
import { loadLeague } from "./explorer.js";

const id = (x) => (x == null ? null : String(x));
const POS_ORDER = ["QB", "RB", "WR", "TE", "K", "D/ST"];

// power rank = rank of the engine's optimal lineup expected points
async function powerRanks() {
  const rows = await data.q(`SELECT team_id, optimal_expected FROM lineup_evaluations WHERE ${data.runFilter()}`, "lineup_evaluations");
  rows.sort((a, b) => b.optimal_expected - a.optimal_expected);
  return new Map(rows.map((r, i) => [id(r.team_id), { rank: i + 1, value: r.optimal_expected }]));
}

export async function competitionView(root) {
  const { teamId } = state.get();
  const [standings, power] = await Promise.all([data.getStandings(), powerRanks()]);
  const rankHolder = el("div");
  mount(root,
    sectionLabel("Classificação"),
    rankTable(standings, [
      { key: "rank", label: "#", num: true, tight: true },
      { key: "team_id", label: "Time", fmt: (v) => teamBadge(team(v), { size: 22 }) },
      { key: "wins", label: "Campanha", fmt: (v, r) => `${r.wins}-${r.losses}${r.ties ? "-" + r.ties : ""}` },
      { key: "points_for", label: "PF", num: true, fmt: (v) => fmt.points(v) },
      { key: "points_against", label: "PA", num: true, fmt: (v) => fmt.points(v) },
      { key: "streak", label: "Sequência", fmt: (v, r) => r.streak_length ? `${r.streak_type === "WIN" ? "V" : r.streak_type === "LOSS" ? "D" : "E"}${r.streak_length}` : "–" },
      { key: "_power", label: "Power", num: true, title: "Posição pelo valor da escalação ótima desta semana (motor R)",
        fmt: (v, r) => power.get(id(r.team_id)) ? `${power.get(id(r.team_id)).rank}º` : "–" },
    ], { onRow: (r) => openTeam(r.team_id), rowClass: (r) => id(r.team_id) === id(teamId) ? "cockpit-row--mine" : null }),
    el("div", { class: "note-inline" }, "Clique num time para abrir a ficha dele. Consultar outro time não muda o seu time gerenciado."),
    el("div", { class: "ux-embed-label" }, "Evolução e Survival ", el("span", { class: "ux-origin" }, "atual · Rank")),
    rankHolder);
  (await import("../pages/rank.js")).render(rankHolder);
}

export async function openTeam(teamId) {
  const tid = id(teamId);
  const [L, standings, power] = await Promise.all([loadLeague(), data.getStandings(), powerRanks()]);
  const st = standings.find((r) => id(r.team_id) === tid);
  const pw = power.get(tid);
  const byTeam = new Map();
  for (const p of L.rosters) {
    if (!byTeam.has(p.team_id)) byTeam.set(p.team_id, []);
    byTeam.get(p.team_id).push(p);
  }
  const strength = new Map([...byTeam].map(([t, ps]) => [t, positionStrength(ps, L.slots, "week")]));
  const profile = POS_ORDER.filter((pos) => [...strength.values()].some((o) => o[pos] != null)).map((pos) => {
    const vals = [...strength.values()].map((o) => o[pos] ?? 0);
    const avg = vals.reduce((s, x) => s + x, 0) / (vals.length || 1);
    const max = Math.max(...vals) || 1;
    const v = strength.get(tid)?.[pos] ?? 0;
    return { pos, v, diff: v - avg, frac: v / max };
  });
  const mine = tid === id(state.get().teamId);
  const close = () => document.getElementById("cockpit-drawer")?.remove();

  drawer(el("span", { class: "player-cell" }, teamLogo(team(tid), { size: 30 }), team(tid).team_name),
    st ? el("div", { class: "stat__sub" }, `${st.rank}º colocado · ${st.wins}V–${st.losses}D${st.ties ? `–${st.ties}E` : ""}`) : null,
    statRow([
      statTile("Classificação", st ? `${st.rank}º` : "–"),
      statTile("Power rank", pw ? `${pw.rank}º` : "–", "escalação ótima"),
      statTile("Força", pw ? fmt.points(pw.value) : "–", "pts esperados"),
    ]),
    sectionLabel("Perfil por posição (esta semana, contra a média da liga)"),
    ...profile.map((r) => el("div", { class: "ux-profile" },
      el("span", { class: "ux-profile__pos" }, r.pos), bar(r.frac), el("span", { class: "num" }, deltaSpan(r.diff, "raw")))),
    el("div", { class: "note-inline" }, "Pontos dos titulares ótimos na posição (FLEX contado na posição do jogador). Aproximação no navegador."),
    el("div", { class: "toolbar", style: "margin-top:12px" },
      el("a", { class: "ux-btn", href: href("mercado", "jogadores", { seg: "TEAM", team: tid }), onclick: close }, "Explorar elenco →"),
      mine ? null : el("a", { class: "ux-btn", href: href("mercado", "oportunidades", { tipo: "TRADE", partner: tid, todas: "1" }), onclick: close },
        "Oportunidades de troca →"),
      el("a", { class: "ux-btn ux-btn--ghost", href: href("semana", "jogos"), onclick: close }, "Confronto da semana")));
}
