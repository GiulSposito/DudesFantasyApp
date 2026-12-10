# Decision engine - orchestrator (Milestones 1-3).
#
#   snapshot -> current consensus -> player Monte Carlo -> player_forecasts
#                                                       -> league state -> matchup_simulations
#                                                                       -> lineup_evaluations
#                                                                       -> lineup_recommendations
#
# Run from the project root:
#   source("R/decision/decision_pipeline.R")
#   res <- run_decision_pipeline(2026, 1, "preview")
#
# Assumes ffa_db / espn_db / analytical_db are already up to date - this pipeline
# does NO scraping or importing (spec 1). Milestones 4 (free agents) and 5 (1x1
# trades) are wired in.

library(tidyverse)
library(dm)
library(lubridate)

source("./R/decision/snapshot.R")
source("./R/decision/current_consensus.R")
source("./R/decision/player_simulation.R")
source("./R/decision/league_state.R")
source("./R/decision/matchup_simulation.R")
source("./R/decision/lineup_optimizer.R")
source("./R/decision/roster_evaluator.R")
source("./R/decision/free_agents.R")
source("./R/decision/trades.R")
source("./R/decision/decision_db.R")
# validate_model.R is a manual gate, not part of the pipeline - source it yourself.

run_decision_pipeline <- function(season, week, tag,
                                  n_sim = 10000, seed = 1234,
                                  matchups = TRUE, lineups = TRUE,
                                  free_agents = TRUE, fa_team_id = NULL,
                                  fa_max_adds_per_pos = 5L, fa_max_drops = 10L,
                                  fa_top_n = 25L,
                                  trades = TRUE, trade_team_id = NULL,  # NULL = all teams
                                  trade_max_give = 5L, trade_max_receive_per_pos = 5L,
                                  trade_top_n = 25L,
                                  use_realized = TRUE,
                                  persist_draws = FALSE, persist = TRUE) {

  ffa_db        <- readRDS("./data/ffa_db.rds")
  espn_db       <- readRDS("./data/espn_db.rds")
  analytical_db <- readRDS("./data/analytical_db.rds")
  history       <- analytical_db$consensus_error_history

  # --- Phase 1: snapshots + guards -------------------------------------------
  ffa_snap  <- select_ffa_snapshot(ffa_db, season, week, tag)
  espn_snap <- select_espn_snapshot(espn_db, season, week, tag)
  check_ffa_snapshot_quality(ffa_snap$proj_source)

  # --- Phase 2: current consensus ------------------------------------------
  consensus <- build_current_consensus(ffa_snap)
  check_one_consensus_per_player(consensus)

  xref <- build_current_player_xref(analytical_db)
  report_id_mapping(consensus, xref)

  # ESPN player_id <-> ffa_id as bridged for this snapshot (rosters first, then
  # the whole ESPN pool). Used for espn_id on forecasts and for realized points.
  bridged      <- bridge_espn_to_ffa(espn_snap$rosters, analytical_db, ffa_db)
  pool_bridged <- bridge_espn_to_ffa(espn_snap$players, analytical_db, ffa_db)
  id_map <- bind_rows(
    bridged |> select(player_id, ffa_id),
    pool_bridged |> select(player_id, ffa_id)
  ) |>
    filter(!is.na(ffa_id)) |>
    distinct(player_id, .keep_all = TRUE)   # roster bridge (bound first) wins

  # the historical xref's espn_id is stale for a slice of veterans (e.g.
  # McCaffrey 18279 vs ESPN 3117251): prefer the snapshot bridge, fall back
  # to the xref only for players the bridge did not reach.
  consensus <- consensus |>
    left_join(distinct(xref, ffa_id, espn_id), by = "ffa_id") |>
    left_join(id_map |> distinct(ffa_id, .keep_all = TRUE) |>
                transmute(ffa_id, bridge_espn_id = as.integer(player_id)), by = "ffa_id") |>
    mutate(espn_id = coalesce(bridge_espn_id, as.integer(espn_id))) |>
    select(-bridge_espn_id)

  # --- Phase 3: player Monte Carlo ---------------------------------------
  set.seed(seed)                     # the one and only seed call (spec 10)
  sims <- simulate_players(consensus, history, n_sim = n_sim)
  # ffa_id assumed unique across pos in the FFA snapshot (verified);
  # ponytail: revisit if this ever fires
  stopifnot(!anyDuplicated(sims$ffa_id))

  # --- Phase 3b: ruled-out / bye rostered players ---------------------------
  # FFA sources stop listing a player once they expect him not to play (IR /
  # OUT / suspended, but also DOUBTFUL and some QUESTIONABLE late in the week)
  # or his team is on bye, instead of projecting 0, so a rostered starter in
  # that state has no forecast and would trip check_starters_have_forecast().
  # Any non-ACTIVE ESPN status / bye / no NFL team (pro_team "FA": released,
  # ESPN still says ACTIVE) makes 0 the right forecast: add a degenerate
  # all-zero row. So does ESPN itself projecting exactly 0 this week: a benched
  # QB (or one ruled out before ESPN flips the status) stays ACTIVE. Only these
  # cases - an ACTIVE starter with a game, projected by ESPN and missing from
  # FFA, is still a data problem.
  # Runs before the realized-points folding so that one of these players who
  # did play and score gets his real points instead of 0.
  # Free agents on bye get the same zero row (docs/horizon_projections.md): 0
  # this week, but their W1..W3 value makes them "hold" candidates, and without
  # a forecast get_free_agents() would drop them from the waiver pool.
  out_ids <- espn_snap$injury |>
    filter(injury_status != "ACTIVE") |>
    pull(player_id)
  fa_bye <- pool_bridged |>
    filter(pro_team %in% espn_snap$bye_teams, !player_id %in% bridged$player_id) |>
    mutate(week = as.integer(.env$week), tag = .env$tag)   # espn_players has no week/tag
  ruled_out <- bind_rows(
    bridged |>
      filter(player_id %in% c(out_ids, espn_snap$zero_proj_ids) |
               pro_team %in% c(espn_snap$bye_teams, "FA")),
    fa_bye
  ) |>
    filter(!is.na(ffa_id), !ffa_id %in% sims$ffa_id) |>
    distinct(ffa_id, .keep_all = TRUE)                    # rostered rows (bound first) win
  if (nrow(ruled_out) > 0L) {
    sims <- bind_rows(sims, ruled_out |> transmute(
      season, week, tag, ffa_id, espn_id = player_id, pos = .norm_pos(position),
      n_sources = 0L, projection = 0, draws = list(rep(0, n_sim))
    ))
    is_fa <- ruled_out$player_id %in% fa_bye$player_id
    message(glue::glue("ruled-out / bye players with no projection, forecast 0: ",
                       "{paste(ruled_out$player_name[!is_fa], collapse = ', ')}",
                       " (+ {sum(is_fa)} free agent(s) on bye)"))
  }

  # --- Phase 3c: realized-points folding --------------------------------
  # Players whose NFL game has locked enter the Monte Carlo as a fixed value
  # (their realized points), not a projection distribution. Also barred from
  # lineup/FA/trade moves below (`locked_ffa`). No-op when nothing is locked.
  locked_ffa <- integer()
  if (use_realized && nrow(espn_snap$realized) > 0L) {
    locked <- espn_snap$realized |> filter(is_locked, !is.na(actual_points))
    n_unmatched <- locked |> anti_join(id_map, by = "player_id") |> nrow()
    if (n_unmatched > 0L) {
      warning(glue::glue("{n_unmatched} locked player(s) with realized points ",
                         "unmapped to ffa_id - kept as projections"), call. = FALSE)
    }
    realized_ffa <- locked |>
      inner_join(id_map, by = "player_id") |>
      distinct(ffa_id, .keep_all = TRUE) |>
      select(ffa_id, actual_points)

    if (nrow(realized_ffa) > 0L) {
      sims <- apply_realized_points(sims, realized_ffa, n_sim)
      locked_ffa <- realized_ffa$ffa_id
      message(glue::glue("realized-points folding: {length(locked_ffa)} player(s) fixed"))
    }
  }

  if (nrow(espn_snap$horizon) == 0L) {
    message("no ESPN horizon projections in this snapshot: future-week scopes are empty")
  }
  if (length(espn_snap$bye_teams) > 0L) {
    message(glue::glue("bye week: {paste(espn_snap$bye_teams, collapse = ', ')}"))
  }

  draws_by_ffa <- set_names(sims$draws, as.character(sims$ffa_id))

  run_id    <- new_run_id(season, week, tag)
  forecasts <- summarise_forecasts(sims, run_id)

  # --- Phase 4: current league state ------------------------------------
  current_players <- build_current_league_state(espn_snap, forecasts,
                                                analytical_db, ffa_db,
                                                bridged = bridged)
  check_starters_have_forecast(current_players)

  # --- Phase 5: matchup simulation -------------------------------------
  matchup_sims <- if (matchups) {
    simulate_matchups(current_players, espn_snap$matchups,
                      draws_by_ffa, run_id, season, week, tag)
  } else NULL

  # --- Phase 6-7: lineup optimizer + roster evaluator ------------------
  lineup_evals <- NULL
  lineup_recs  <- NULL
  if (lineups) {
    le <- recommend_lineups(current_players, espn_snap, draws_by_ffa,
                            run_id, season, week, tag, locked_ffa = locked_ffa)
    lineup_evals <- le$evaluations
    lineup_recs  <- le$recommendations
  }

  # --- Phase 8: free agent recommendations (spec 19-22) --------------------
  fa_recs         <- NULL
  free_agents_tbl <- NULL
  if (free_agents) {
    if (is.null(fa_team_id)) {
      fa_team_id <- as.integer(yaml::read_yaml("./config/config.yml")$myTeamEspnId)
    }
    free_agents_tbl <- get_free_agents(espn_snap, forecasts, analytical_db, ffa_db)
    fa_recs <- recommend_free_agents(
      current_players, free_agents_tbl, espn_snap, draws_by_ffa,
      run_id, season, week, tag, team_id = fa_team_id,
      max_adds_per_pos = fa_max_adds_per_pos,
      max_drops        = fa_max_drops,
      top_n            = fa_top_n,
      locked_ffa       = locked_ffa
    )
  }

  # --- Phase 9: trade recommendations (spec 24-28, 43) --------------------
  # trade_team_id = NULL advises every team in the league; pass an id (or vector)
  # to restrict.
  trade_recs <- NULL
  if (trades) {
    trade_recs <- recommend_trades(
      current_players, espn_snap, draws_by_ffa,
      run_id, season, week, tag, team_id = trade_team_id,
      max_give            = trade_max_give,
      max_receive_per_pos = trade_max_receive_per_pos,
      top_n               = trade_top_n,
      locked_ffa          = locked_ffa
    )
  }

  # --- Phase 10 (partial): persist -------------------------------------------
  sim_run <- build_simulation_run(
    run_id, season, week, tag,
    ffa_timestamp  = ffa_snap$timestamp,
    espn_timestamp = espn_snap$timestamp,
    n_sim = n_sim, seed = seed
  )

  # M0.5: persist the web-bundle inputs so the bundle layer reads one run_id.
  current_players <- current_players |> mutate(run_id = run_id, .before = 1)
  free_agents_tbl <- if (!is.null(free_agents_tbl)) mutate(free_agents_tbl, run_id = run_id, .before = 1) else NULL

  db <- build_decision_db(sim_run, forecasts, matchup_sims,
                          lineup_recommendations     = lineup_recs,
                          lineup_evaluations         = lineup_evals,
                          free_agent_recommendations = fa_recs,
                          trade_recommendations      = trade_recs,
                          current_players            = current_players,
                          free_agents                = free_agents_tbl)
  if (persist) db <- persist_decision_db(db)

  invisible(list(
    run_id                     = run_id,
    consensus                  = consensus,
    player_forecasts           = forecasts,
    current_players            = current_players,
    matchup_simulations        = matchup_sims,
    lineup_evaluations         = lineup_evals,
    lineup_recommendations     = lineup_recs,
    free_agents                = free_agents_tbl,
    free_agent_recommendations = fa_recs,
    trade_recommendations      = trade_recs,
    simulation_runs            = sim_run,
    draws                  = if (persist_draws) select(sims, ffa_id, any_of("espn_id"), pos, draws) else NULL,
    decision_db            = db
  ))
}
