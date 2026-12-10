// Self-check for web/js/ux/opportunities.js (UX v2 prototype). Run from the
// project root:
//   node tests/web/ux.check.mjs
import assert from "node:assert/strict";
import { normalize, groupAcquisitions, conflictsOf, roundPhase, seatStatus, riskItems, buildQueue, defenseClashes }
  from "../../web/js/ux/opportunities.js";

// ---- normalize: three engine marts -> one shape -------------------------
const W = (add, drop, week, horizon, rank = null) => ({
  team_id: 4, add_player_id: add, add_player_name: `A${add}`, add_position: "RB",
  drop_player_id: drop, drop_player_name: `D${drop}`, drop_position: "WR",
  delta_expected: week, delta_future: horizon - week, delta_horizon: horizon, delta_win_probability: week / 100,
  recommendation_rank: rank,
});
const waivers = [W(10, 1, 5.2, 16.8, 1), W(10, 2, 4.8, 11, 2), W(10, 3, 4.3, 9, 3), W(11, 1, 3.8, 20, 4), W(12, 9, 9, 9)];
waivers[4].team_id = 99;   // another team's row is ignored
const trades = [{
  my_team_id: 4, other_team_id: 7, other_team_name: "Seven", receive_player_id: 20, receive_player_name: "R20",
  receive_position: "WR", give_player_id: 2, give_player_name: "G2", give_position: "RB",
  my_delta_expected: -1.2, my_delta_future: 29.6, my_delta_horizon: 28.4, their_delta_expected: 2.1,
  my_delta_win_probability: -0.01, recommendation_rank: null, partner_is_my_opponent: true,
}];
const lineupRecs = [{ team_id: 4, player_in_id: 5, player_in_name: "In5", player_in_position: "WR",
  player_out_id: 6, player_out_name: "Out6", player_out_position: "WR", slot: "RB/WR",
  delta_expected: 4.2, delta_win_probability: 0.06, recommendation_rank: 1 }];
const opps = normalize({ waivers, trades, lineupRecs, teamId: "4" });
assert.equal(opps.length, 6);
assert.deepEqual(opps.map((o) => o.type).sort(), ["ADD_DROP", "ADD_DROP", "ADD_DROP", "ADD_DROP", "START_SIT", "TRADE"]);
const tr = opps.find((o) => o.type === "TRADE");
assert.equal(tr.impact.partner, 2.1);                       // partner Δ kept apart from mine
assert.equal(tr.partner.isOpponent, true);
assert.equal(tr.constraints.requiresPartnerApproval, true);
const ss = opps.find((o) => o.type === "START_SIT");
assert.equal(ss.impact.horizon, null);                      // a start/sit has no future gain
assert.equal(typeof opps[0].in.player_id, "string");        // ids normalised to strings

// ---- grouping: one acquisition, three drop variants (T06) ---------------
const groups = groupAcquisitions(opps.filter((o) => o.type === "ADD_DROP"), "week");
assert.equal(groups.length, 2);
assert.equal(groups[0].in.player_id, "10");
assert.deepEqual(groups[0].variants.map((v) => v.out.player_id), ["1", "2", "3"]);
assert.equal(groups[0].best.impact.week, 5.2);
// another horizon re-ranks groups and variants
const byHz = groupAcquisitions(opps.filter((o) => o.type === "ADD_DROP"), "horizon");
assert.equal(byHz[0].in.player_id, "11");

// ---- conflicts: two acquisitions dropping the same player (T07) ---------
const conflicts = conflictsOf(groups);
assert.deepEqual(conflicts(groups[0], groups[0].variants[0]), ["ADD_DROP:11"]);   // both drop D1
assert.deepEqual(conflicts(groups[0], groups[0].variants[1]), []);                // D2: no clash

// ---- round phase --------------------------------------------------------
const m = (hl, al) => ({ home_locked_starters: hl, away_locked_starters: al, home_total_starters: 9, away_total_starters: 9 });
assert.equal(roundPhase({ tag: "posWaivers", matchups: [m(0, 0)] }).phase, "pre");
assert.equal(roundPhase({ tag: "posTNF", matchups: [m(1, 0)] }).phase, "live");
assert.equal(roundPhase({ tag: "final", matchups: [m(9, 9)] }).phase, "final");
assert.equal(roundPhase({ tag: "posWaivers", matchups: [m(0, 0)] }).actionable, true);
assert.equal(roundPhase({ tag: "posWaivers", isHistorical: true, matchups: [] }).actionable, false);
assert.equal(roundPhase({ tag: "final", matchups: [] }).actionable, false);

// ---- seats + risks ------------------------------------------------------
const slots = [
  { lineup_slot_id: 0, slot_label: "QB", slot_count: 1 },
  { lineup_slot_id: 2, slot_label: "RB", slot_count: 2 },
  { lineup_slot_id: 4, slot_label: "WR", slot_count: 2 },
  { lineup_slot_id: 20, slot_label: "BE", slot_count: 6 },
];
const S = (player_id, lineup_slot_id, extra = {}) => ({ player_id, lineup_slot_id, is_starter: true, ...extra });
const roster = [
  S(1, 0), S(2, 2, { injury_status: "OUT" }), S(3, 2, { injury_status: "QUESTIONABLE", is_locked: true }),
  S(6, 4), { player_id: 9, lineup_slot_id: 20, is_starter: false },
];
const seats = seatStatus(roster, slots, new Set(["6"]));
assert.deepEqual(seats.map((s) => s.status), ["ok", "out", "locked", "up", "empty"]);
assert.deepEqual(riskItems(seats).map((s) => s.status), ["out", "empty"]);   // locked Q is not a risk anymore

// ---- queue: explicit order, locked moves dropped ------------------------
const q = buildQueue({
  seats, evaluation: { delta_expected: 4.2, delta_win_probability: 0.06, n_substitutions: 1 },
  waiverGroups: groups, tradeGroups: groupAcquisitions(opps.filter((o) => o.type === "TRADE"), "week"),
  lockedIds: new Set(["1"]),
});
assert.deepEqual(q.map((x) => x.kind), ["RISK", "RISK", "LINEUP", "WAIVER", "TRADE"]);
const wq = q.find((x) => x.kind === "WAIVER");
assert.equal(wq.group.best.out.player_id, "2");    // dropping D1 is locked -> next variant
const tq = q.find((x) => x.kind === "TRADE");
assert.equal(tq.horizon, "horizon");               // loses this week, wins over W0..W3
assert.deepEqual(buildQueue({ seats: [], evaluation: { delta_expected: 0 } }), []);

// ---- my D/ST against my own starter -------------------------------------
const seat = (slot_id, player) => ({ slot_id, status: "ok", player });
const dst = { player_id: "50", position: "D/ST", nfl_team: "PHI", opp_team: "TEN" };
const qb = { player_id: "51", position: "QB", nfl_team: "TEN", opp_team: "PHI" };
const wr = { player_id: "52", position: "WR", nfl_team: "JAC", opp_team: "JAX" };   // alias of the same team
const k = { player_id: "53", position: "K", nfl_team: "DAL", opp_team: "NYG" };
const cl = defenseClashes([seat(0, qb), seat(4, wr), seat(17, k), seat(16, dst)]);
assert.equal(cl.length, 1);
assert.deepEqual(cl[0].players.map((p) => p.player_id), ["51"]);
assert.equal(cl[0].team, "TEN");
assert.deepEqual(defenseClashes([seat(16, { ...dst, nfl_team: "JAX", opp_team: "SF" }), seat(4, { ...wr, nfl_team: "SFO" })])
  .map((c) => c.team), ["SF"]);                                                    // SFO normalizes to SF
assert.equal(defenseClashes([seat(0, { ...qb, is_locked: true }), seat(16, dst)]).length, 0);   // game started
assert.equal(defenseClashes([seat(0, qb), seat(16, { ...dst, opp_team: "BYE", nfl_team: "ARI" })]).length, 0);
assert.deepEqual(buildQueue({ seats: [seat(0, qb), seat(16, dst), { slot_id: 2, status: "empty", player: null }] })
  .map((x) => x.kind), ["RISK", "CLASH"]);

console.log("ux.check.mjs: ok");
