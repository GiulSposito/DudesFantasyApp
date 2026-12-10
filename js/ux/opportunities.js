// UX v2 prototype: pure logic, no DOM (tests/web/ux.check.mjs).
// Normalized moves (docs/DudesFantasyApp-UX-Product-Redesign.md §10.3), grouping
// of variants, conflicts, round phase, lineup risks and the decision queue.
// Every number comes from the engine marts; nothing here invents a value.

import { fillSeats } from "../trade-sim.js";
import { pos, nflAbbr } from "../format.js";

const id = (x) => (x == null ? null : String(x));
const EPS = 0.05;   // pts below display precision: "no gain"

const side = (r, prefix) => ({
  player_id: id(r[`${prefix}_player_id`]), ffa_id: r[`${prefix}_ffa_id`] ?? null,
  player_name: r[`${prefix}_player_name`], position: r[`${prefix}_position`],
});

// Engine recommendations of one team -> one shape for the three move types.
// impact: week = Δ expected points this week; future / horizon = Δ summed over
// the ESPN weekly projections (W1..W3 / W0..W3); winPp = Δ win probability
// (0..1); partner = the trade partner's Δ this week. null = not computed.
export function normalize({ waivers = [], trades = [], lineupRecs = [], teamId }) {
  const me = id(teamId);
  const out = [];
  for (const w of waivers) {
    if (id(w.team_id) !== me) continue;
    const pin = side(w, "add"), pout = side(w, "drop");
    out.push({
      id: `ADD_DROP:${pin.player_id}:${pout.player_id}`, type: "ADD_DROP",
      in: pin, out: pout, partner: null,
      impact: { week: w.delta_expected ?? null, future: w.delta_future ?? null, horizon: w.delta_horizon ?? null,
        winPp: w.delta_win_probability ?? null, partner: null },
      ranks: { week: w.recommendation_rank ?? null, future: w.rank_future ?? null, horizon: w.rank_horizon ?? null },
      constraints: { requiresWaiver: true, requiresPartnerApproval: false },
      source: w,
    });
  }
  for (const t of trades) {
    if (id(t.my_team_id) !== me) continue;
    const pin = side(t, "receive"), pout = side(t, "give");
    out.push({
      id: `TRADE:${pin.player_id}:${pout.player_id}`, type: "TRADE",
      in: pin, out: pout,
      partner: { team_id: id(t.other_team_id), team_name: t.other_team_name, isOpponent: Boolean(t.partner_is_my_opponent) },
      impact: { week: t.my_delta_expected ?? null, future: t.my_delta_future ?? null, horizon: t.my_delta_horizon ?? null,
        winPp: t.my_delta_win_probability ?? null, partner: t.their_delta_expected ?? null,
        partnerFuture: t.their_delta_future ?? null, partnerHorizon: t.their_delta_horizon ?? null },
      ranks: { week: t.recommendation_rank ?? null, future: t.rank_future ?? null, horizon: t.rank_horizon ?? null },
      constraints: { requiresWaiver: false, requiresPartnerApproval: true },
      source: t,
    });
  }
  for (const r of lineupRecs) {
    if (id(r.team_id) !== me) continue;
    const pin = { player_id: id(r.player_in_id), player_name: r.player_in_name, position: r.player_in_position };
    const pout = { player_id: id(r.player_out_id), player_name: r.player_out_name, position: r.player_out_position };
    out.push({
      id: `START_SIT:${pin.player_id}:${pout.player_id}`, type: "START_SIT",
      in: pin, out: pout, partner: null, slot: r.slot,
      // a start/sit never changes the future roster: no future / horizon gain
      impact: { week: r.delta_expected ?? null, future: null, horizon: null, winPp: r.delta_win_probability ?? null, partner: null },
      ranks: { week: r.recommendation_rank ?? null, future: null, horizon: null },
      constraints: { requiresWaiver: false, requiresPartnerApproval: false },
      source: r,
    });
  }
  return out;
}

const byImpact = (h) => (a, b) => (b.impact[h] ?? -Infinity) - (a.impact[h] ?? -Infinity);

// Same player coming in with different players going out -> one group; the
// variants stay, best first in horizon h. Groups sorted by their best variant.
export function groupAcquisitions(opps, h = "week") {
  const groups = new Map();
  for (const o of opps) {
    const key = `${o.type}:${o.in.player_id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  }
  return [...groups.entries()]
    .map(([key, vs]) => {
      const variants = [...vs].sort(byImpact(h));
      return { key, type: variants[0].type, in: variants[0].in, partner: variants[0].partner, variants, best: variants[0] };
    })
    .sort((a, b) => byImpact(h)(a.best, b.best));
}

// Keys of the other groups whose best variant sends away a player this variant
// also sends away: executable one or the other, never both, and their gains are
// never summed. Start/sit moves do not change the roster, so they never clash.
export function conflictsOf(groups) {
  const uses = new Map();   // out player id -> group keys (best variants)
  for (const g of groups) {
    if (g.type === "START_SIT") continue;
    const k = g.best.out.player_id;
    if (!uses.has(k)) uses.set(k, new Set());
    uses.get(k).add(g.key);
  }
  return (group, variant) => (variant.type === "START_SIT" ? []
    : [...(uses.get(variant.out.player_id) ?? [])].filter((k) => k !== group.key));
}

// Round phase from the snapshot: "pre" before any starter locked, "live" once
// some did, "final" only on the "final" tag. historical = an older snapshot was
// picked: its moves are analysis, never current actions.
export function roundPhase({ tag, isHistorical = false, matchups = [] }) {
  let locked = 0, total = 0;
  for (const m of matchups) {
    locked += (m.home_locked_starters ?? 0) + (m.away_locked_starters ?? 0);
    total += (m.home_total_starters ?? 0) + (m.away_total_starters ?? 0);
  }
  const phase = tag === "final" ? "final" : locked > 0 ? "live" : "pre";
  const label = { pre: "Pré-jogo", live: "Em andamento", final: "Encerrada" }[phase];
  return { phase, label, historical: Boolean(isHistorical), locked, total, actionable: phase !== "final" && !isHistorical };
}

const OUT = new Set(["OUT", "IR", "INJURY_RESERVE", "SUSPENSION", "DOUBTFUL"]);
const QUESTIONABLE = new Set(["QUESTIONABLE", "DAY_TO_DAY"]);

// Status of each starting seat of one roster: empty | out | bye | q | up |
// locked | ok. upIds = players the engine would bench (lineup recommendations).
export function seatStatus(roster, slots, upIds = new Set()) {
  return fillSeats(roster.filter((p) => p.is_starter), slots).map((seat) => {
    const p = seat.player;
    if (!p) return { ...seat, status: "empty" };
    if (p.is_locked) return { ...seat, status: "locked" };
    const st = String(p.injury_status || "").toUpperCase();
    if (p.opp_team === "BYE") return { ...seat, status: "bye" };
    if (p.is_ir || OUT.has(st)) return { ...seat, status: "out" };
    if (upIds.has(id(p.player_id))) return { ...seat, status: "up" };
    if (QUESTIONABLE.has(st)) return { ...seat, status: "q" };
    return { ...seat, status: "ok" };
  });
}

// Starters that can cost points: empty seat, out / bye first, then questionable.
export function riskItems(seats) {
  const sev = { empty: 3, out: 3, bye: 3, q: 1 };
  return seats.filter((s) => sev[s.status]).sort((a, b) => sev[b.status] - sev[a.status]);
}

// Starting D/ST facing the NFL team of one of my other starters: the two pull
// against each other (a good game for the player tends to cost the defense).
// Games already started are skipped: nothing left to decide.
export function defenseClashes(seats) {
  const ps = seats.map((s) => s.player).filter((p) => p && !p.is_locked);
  const team = (t) => (t && t !== "BYE" ? nflAbbr(t) : null);
  return seats.filter((s) => s.player && !s.player.is_locked && pos(s.player.position) === "DST").flatMap((seat) => {
    const d = seat.player, home = team(d.nfl_team), vs = team(d.opp_team);
    const players = ps.filter((p) => p !== d && pos(p.position) !== "DST"
      && ((vs && team(p.nfl_team) === vs) || (home && team(p.opp_team) === home)));
    return players.length ? [{ seat, dst: d, players, team: vs ?? team(players[0].nfl_team) }] : [];
  });
}

// The decision queue, in a fixed and explainable order (no score mixing units):
//   1. risks (empty / out / bye / questionable starters)
//   1b. my D/ST against one of my starters (defenseClashes)
//   2. lineup change, when the engine's optimal lineup beats the current one
//   3. best waiver group (this week; else the best over W0..W3)
//   4. best trade group (this week; else the best over W0..W3)
// Moves touching a locked player are dropped. lockedIds: player ids whose game
// already started. Items carry what the view needs; routes are built there.
export function buildQueue({ seats, evaluation, waiverGroups = [], tradeGroups = [], lockedIds = new Set() }) {
  const items = [];
  for (const s of riskItems(seats)) items.push({ kind: "RISK", seat: s, player: s.player ?? null, status: s.status });
  for (const c of defenseClashes(seats)) items.push({ kind: "CLASH", ...c });
  if (evaluation && (evaluation.delta_expected ?? 0) > EPS) {
    items.push({ kind: "LINEUP", impact: { week: evaluation.delta_expected, winPp: evaluation.delta_win_probability ?? null },
      n: evaluation.n_substitutions ?? null });
  }
  const free = (o) => !lockedIds.has(o.in.player_id) && !lockedIds.has(o.out.player_id);
  const pick = (groups) => {
    for (const h of ["week", "horizon"]) {
      const g = groups.map((x) => ({ ...x, variants: x.variants.filter(free) }))
        .filter((x) => x.variants.length)
        .map((x) => ({ ...x, best: [...x.variants].sort(byImpact(h))[0] }))
        .sort((a, b) => byImpact(h)(a.best, b.best))[0];
      if (g && (g.best.impact[h] ?? 0) > EPS) return { group: g, horizon: h };
    }
    return null;
  };
  const w = pick(waiverGroups), t = pick(tradeGroups);
  if (w) items.push({ kind: "WAIVER", ...w });
  if (t) items.push({ kind: "TRADE", ...t });
  return items;
}
