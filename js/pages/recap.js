// Resumo da rodada — the recap of a closed week (contract sections 26.6-26.8).
// The story of each matchup is AI-written (R/web/recap_ai.R); every number on the
// page comes from R/web/bundle/recap.R, the same numbers the AI was given:
// trophies, real vs projected, points left on the bench, position strengths,
// score by game window and each team's box score with real stat lines.
import * as data from "../data.js";
import * as state from "../state.js";
import * as fmt from "../format.js";
import { el, banner, mount, team } from "../app.js";
import { card, sectionLabel, statRow, statTile, rankTable, teamBadge, teamLogo, avatar, posBadge,
  badge, chips, playerLink } from "../components.js";
import { baseLayout, heatmap } from "../charts.js";

let picked = null;   // week chosen with the chips; null = newest closed week

const MUTED = "#9298ae";
const GRID = "rgba(255,255,255,0.06)";
const POSITIONS = ["QB", "RB", "WR", "TE", "K", "DST"];

const same = (a, b) => String(a) === String(b);
const sum = (rs, k) => rs.reduce((s, r) => s + (r[k] ?? 0), 0);
// AI text: paragraphs split on blank lines, always as text nodes (never html)
const paras = (txt, cls = "recap-p") => (txt || "").split(/\n\s*\n/).map((p) => p.trim())
  .filter(Boolean).map((p) => el("p", { class: cls }, p));

function record(ranks, teamId) {
  const r = ranks.find((x) => same(x.team_id, teamId));
  if (!r) return null;
  return `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""} · ${r.standing_rank}º`;
}

function playerCell(p) {
  return playerLink(el("span", { class: "player-cell" }, avatar(p, { size: 26 }), posBadge(p.position), " ",
    el("span", {}, p.player_name,
      el("span", { class: "recap-meta" }, " ", [p.nfl_team, p.window].filter(Boolean).join(" · ")))), p);
}

function trophy(label, players, teamId, points) {
  return el("div", { class: "cockpit-card recap-trophy" },
    el("div", { class: "stat__label" }, label),
    ...players.filter(Boolean).map((p) => el("div", { class: "recap-trophy__player" },
      playerCell(p), p.stat_line ? el("div", { class: "recap-meta" }, p.stat_line) : null)),
    el("div", { class: "recap-trophy__foot" },
      teamBadge(team(teamId), { size: 22 }),
      el("span", { class: "stat__value stat__value--accent" }, fmt.points(points))));
}

// cumulative score after each game window, for the two teams of a matchup
function windowRows(m, ps) {
  const st = ps.filter((p) => p.is_starter && p.window_order != null &&
    (same(p.team_id, m.home_team_id) || same(p.team_id, m.away_team_id)));
  const orders = [...new Set(st.map((p) => p.window_order))].sort((a, b) => a - b);
  let h = 0, a = 0;
  return orders.map((o) => {
    const inW = st.filter((p) => p.window_order === o);
    h += sum(inW.filter((p) => same(p.team_id, m.home_team_id)), "points");
    a += sum(inW.filter((p) => same(p.team_id, m.away_team_id)), "points");
    return { window: inW[0].window, home: h, away: a };
  });
}

function windowTable(m, ps) {
  const rows = windowRows(m, ps);
  const lead = (r) => (Math.abs(r.home - r.away) < 0.05 ? "empate"
    : teamBadge(team(r.home > r.away ? m.home_team_id : m.away_team_id), { size: 18 }));
  return rankTable(rows, [
    { key: "window", label: "Janela" },
    { key: "home", label: team(m.home_team_id).team_name, num: true, fmt: (v) => fmt.points(v) },
    { key: "away", label: team(m.away_team_id).team_name, num: true, fmt: (v) => fmt.points(v) },
    { key: "window", label: "Na frente", fmt: (v, r) => lead(r) },
  ], { empty: "Sem jogos registrados." });
}

function boxScore(teamId, ps) {
  const rows = ps.filter((p) => same(p.team_id, teamId));
  return el("div", {},
    el("div", { class: "recap-box__head" }, teamBadge(team(teamId), { size: 22, strong: true })),
    rankTable(rows, [
      { key: "lineup_slot", label: "Slot", tight: true },
      { key: "player_name", label: "Jogador", fmt: (v, r) => el("span", {}, playerCell(r),
        !r.is_starter && r.is_optimal ? el("span", {}, " ", badge("devia jogar", "q")) : null) },
      { key: "points", label: "Pts", num: true, tight: true, fmt: (v, r) => (r.is_starter ? el("b", {}, fmt.points(v)) : fmt.points(v)) },
      { key: "stat_line", label: "Estatísticas", fmt: (v, r) => el("span", { class: "recap-meta" },
        v ?? (r.no_game ? "sem jogo" : "–")) },
    ], { rowClass: (r) => (r.is_starter ? null : "recap-row--bench") }));
}

function matchupCard(m, ps, ranks, myTeamId) {
  const side = (s) => {
    const id = m[`${s}_team_id`];
    const won = m.winner === s.toUpperCase();
    return el("div", { class: "recap-side" + (won ? " recap-side--won" : "") },
      teamLogo(team(id), { size: 44 }),
      el("div", { class: "recap-side__name" }, team(id).team_name),
      el("div", { class: "recap-meta" }, record(ranks, id) || ""),
      el("div", { class: "recap-side__score" }, fmt.points(m[`${s}_points`])),
      m[`${s}_projected`] != null ? el("div", { class: "recap-meta" },
        `proj. ${fmt.points(m[`${s}_projected`])} · ${fmt.prob(m[`${s}_win_probability`], 0)} pré-jogo`) : null);
  };
  const mine = same(m.home_team_id, myTeamId) || same(m.away_team_id, myTeamId);
  return el("div", { class: "cockpit-card recap-match" + (mine ? " recap-match--mine" : "") },
    el("div", { class: "recap-match__score" }, side("home"), el("div", { class: "scoreboard-vs" }, "x"), side("away")),
    m.headline ? el("h3", { class: "recap-headline" }, m.headline) : null,
    m.narrative ? el("div", { class: "recap-story" }, ...paras(m.narrative))
      : el("div", { class: "note-inline" }, "Texto deste confronto ainda não gerado."),
    el("div", { class: "grid-2 recap-match__detail" },
      el("div", {}, sectionLabel("Placar por janela"), windowTable(m, ps),
        el("div", { class: "note-inline" }, `Viradas: ${m.lead_changes ?? 0} · maior vantagem: `,
          m.largest_lead ? `${fmt.points(m.largest_lead)} (${team(m.largest_lead_team_id).team_name}, ${m.largest_lead_window})` : "–")),
      el("div", {}, sectionLabel("No banco"), rankTable(
        ["home", "away"].map((s) => ({ id: m[`${s}_team_id`], points: m[`${s}_points`],
          optimal: m[`${s}_optimal`], left: m[`${s}_bench_left`] })), [
          { key: "id", label: "Time", fmt: (v) => teamBadge(team(v), { size: 18 }) },
          { key: "optimal", label: "Ótimo", num: true, fmt: (v) => fmt.points(v) },
          { key: "left", label: "Deixou no banco", num: true, fmt: (v) => fmt.points(v) },
        ]))),
    el("div", { class: "grid-2 recap-match__detail" }, boxScore(m.home_team_id, ps), boxScore(m.away_team_id, ps)));
}

function perfChart(node, teams) {
  const rows = [...teams].sort((a, b) => a.points - b.points);
  const names = rows.map((t) => team(t.team_id).team_name);
  window.Plotly.react(node, [
    { type: "bar", orientation: "h", y: names, x: rows.map((t) => t.points), name: "Real",
      marker: { color: rows.map((t) => (t.projected != null && t.points >= t.projected ? "#00fff9" : "#3860be")), opacity: 0.8 },
      text: rows.map((t) => fmt.points(t.points)), textposition: "outside", cliponaxis: false,
      hovertemplate: "%{y}: %{x:.1f} pts<extra></extra>" },
    { type: "scatter", mode: "markers", y: names, x: rows.map((t) => t.projected), name: "Projetado (pré-jogo)",
      marker: { symbol: "line-ns-open", size: 18, color: "#ffffff", line: { width: 3 } },
      hovertemplate: "%{y}: projetado %{x:.1f}<extra></extra>" },
  ], baseLayout({
    height: 70 + rows.length * 28, margin: { l: 160, r: 48, t: 8, b: 40 }, showlegend: true,
    legend: { orientation: "h", x: 0, y: -0.08, font: { color: MUTED } },
    xaxis: { gridcolor: GRID, tickfont: { color: MUTED } },
    yaxis: { tickfont: { color: MUTED } },
  }), { displayModeBar: false, responsive: true });
}

// starters' points by position, minus the league average at that position
function strengthChart(node, teams, ps) {
  const pos = POSITIONS.filter((k) => ps.some((p) => p.is_starter && fmt.pos(p.position) === k));
  const tot = (id, k) => sum(ps.filter((p) => p.is_starter && same(p.team_id, id) && fmt.pos(p.position) === k), "points");
  const avg = Object.fromEntries(pos.map((k) => [k, teams.reduce((s, t) => s + tot(t.team_id, k), 0) / teams.length]));
  const ts = [...teams].sort((a, b) => a.points - b.points);
  heatmap(node, {
    x: pos, y: ts.map((t) => team(t.team_id).team_name),
    z: ts.map((t) => pos.map((k) => tot(t.team_id, k) - avg[k])),
    hover: "%{y} · %{x}: %{z:+.1f} vs média<extra></extra>",
  });
}

export async function render(root) {
  const weeks = await data.getRecapWeeks();
  if (!weeks.length) { mount(root, banner("empty", "Nenhuma semana encerrada ainda.")); return; }

  const ids = weeks.map((w) => w.week);
  const wk = ids.includes(picked) ? picked : ids[ids.length - 1];
  const W = weeks.find((w) => w.week === wk);
  const [ms, ps, allRanks] = await Promise.all([
    data.getRecapMatchups(wk), data.getRecapPlayers(wk), data.getLeagueRanks().catch(() => []),
  ]);
  const ranks = allRanks.filter((r) => r.week === wk);
  const { teamId } = state.get();

  const teams = ms.flatMap((m) => ["home", "away"].map((s) => ({
    team_id: m[`${s}_team_id`], points: m[`${s}_points`], projected: m[`${s}_projected`],
    optimal: m[`${s}_optimal`], bench_left: m[`${s}_bench_left`] })));
  const P = (id) => ps.find((p) => same(p.player_id, id));
  const owner = (id) => P(id)?.team_id;
  const margin = (m) => Math.abs(m.home_points - m.away_points);
  const winnerOf = (m) => (m.winner === "HOME" ? m.home_team_id : m.away_team_id);
  const top = [...teams].sort((a, b) => b.points - a.points)[0];
  const blow = [...ms].sort((a, b) => margin(b) - margin(a))[0];
  const close = [...ms].sort((a, b) => margin(a) - margin(b))[0];
  const bench = [...teams].sort((a, b) => b.bench_left - a.bench_left)[0];
  const duo = String(W.best_duo_player_ids || "").split(",").map(P);
  const sorted = [...ms].sort((a, b) =>
    (same(b.home_team_id, teamId) || same(b.away_team_id, teamId)) - (same(a.home_team_id, teamId) || same(a.away_team_id, teamId)));

  mount(root,
    el("div", { class: "toolbar" }, el("span", { class: "stat__sub" }, "semana"),
      ...chips(ids, wk, (w) => { picked = w; render(root); }, Object.fromEntries(ids.map((w) => [w, `S${w}`])))),

    W.week_headline ? el("h2", { class: "recap-title" }, W.week_headline)
      : banner("empty", "Texto da rodada ainda não gerado. Os números abaixo já valem."),
    W.week_intro ? el("div", { class: "recap-story" }, ...paras(W.week_intro, "recap-p recap-p--lead")) : null,

    statRow([
      statTile("Maior placar", fmt.points(top.points), team(top.team_id).team_name, { accent: true }),
      statTile("Maior vitória", `+${fmt.points(margin(blow))}`, team(winnerOf(blow)).team_name),
      statTile("Jogo mais apertado", close.winner === "TIE" ? "empate" : `+${fmt.points(margin(close))}`,
        `${team(close.home_team_id).team_name} x ${team(close.away_team_id).team_name}`),
      statTile("Mais pontos no banco", fmt.points(bench.bench_left), team(bench.team_id).team_name),
    ]),

    W.highlights ? [sectionLabel("Destaques"),
      card(el("ul", { class: "recap-highlights" },
        ...W.highlights.split("\n").map((h) => h.trim()).filter(Boolean).map((h) => el("li", {}, h))))] : null,

    sectionLabel("Troféus da semana"),
    el("div", { class: "recap-trophies" },
      P(W.top_player_id) ? trophy("Melhor jogador", [P(W.top_player_id)], owner(W.top_player_id), P(W.top_player_id).points) : null,
      P(W.top_bench_id) ? trophy("Melhor no banco", [P(W.top_bench_id)], owner(W.top_bench_id), P(W.top_bench_id).points) : null,
      W.best_duo_team_id != null ? trophy("Melhor dupla", duo, W.best_duo_team_id, W.best_duo_points) : null),

    el("div", { class: "grid-2" },
      el("div", {}, sectionLabel("Desempenho dos times"), card(el("div", { id: "recap-perf" }),
        el("div", { class: "note-inline" }, "Barra = pontos reais (ciano quando bateu a projeção); traço = projeção do último snapshot antes do primeiro jogo."))),
      el("div", {}, sectionLabel("Forças e fraquezas"), card(el("div", { id: "recap-strength" }),
        el("div", { class: "note-inline" }, "Pontos dos titulares por posição, menos a média da liga na posição.")))),

    sectionLabel("Pontos deixados no banco"),
    card(rankTable([...teams].sort((a, b) => b.bench_left - a.bench_left), [
      { key: "team_id", label: "Time", fmt: (v) => teamBadge(team(v), { size: 20 }) },
      { key: "points", label: "Fez", num: true, fmt: (v) => fmt.points(v) },
      { key: "optimal", label: "Escalação ideal", num: true, fmt: (v) => fmt.points(v) },
      { key: "bench_left", label: "Deixou no banco", num: true, fmt: (v) => el("b", {}, fmt.points(v)) },
    ]), el("div", { class: "note-inline" }, "Escalação ideal = melhor time possível com o elenco da semana, sabendo os pontos reais.")),

    sectionLabel("Confrontos"),
    ...sorted.map((m) => matchupCard(m, ps, ranks, teamId)),

    el("div", { class: "note-inline recap-ai-note" },
      "Texto gerado por IA (Claude) a partir dos dados da rodada",
      W.ai_model ? ` · ${W.ai_model}` : "", ". Os números vêm da ESPN; em caso de dúvida, valem as tabelas."));

  perfChart(document.getElementById("recap-perf"), teams);
  strengthChart(document.getElementById("recap-strength"), teams, ps);
}
