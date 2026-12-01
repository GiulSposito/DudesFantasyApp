# ESPN Fantasy data pipeline - function library
#
# Sourcing this file only DEFINES functions; it runs nothing. The orchestrator
# R/pipeline/data_pipeline.R sources it and calls importEspn() with the week's
# master parameters. Pulls one weekly snapshot of the league from the ESPN
# Fantasy API (via R/api/espn_fantasy_client.R) plus the player pool / stats, and
# upserts everything as a single `dm` (`espn_*` tables) into ./data/espn_db.rds.
#
# Leaves ffa_* / nfl_* pipelines and databases untouched.

library(tidyverse)
library(dm)
library(glue)
library(lubridate)

# NOTE: sourcing the client defines a global `%||%` (null-or-empty semantics).
# Harmless here - no pipeline code uses a bare `%||%`.
source("./R/api/espn_fantasy_client.R")

# ---- inline helpers (mirror data_pipeline.R conventions) ---------------------

# add any column present on one side but not the other (typed NA) so two dm
# snapshots taken under different code versions still upsert cleanly (schema
# drift is routine here - a new field lands every season or two).
.reconcile_dm_cols <- function(a, b) {
  fill <- function(dm_, tbl, col, proto) {
    na1 <- proto[NA_integer_]
    dm_ |> dm_zoom_to(!!tbl) |> mutate(!!col := na1) |> dm_update_zoomed()
  }
  for (t in intersect(names(a), names(b))) {
    ca <- colnames(a[[t]]); cb <- colnames(b[[t]])
    for (col in setdiff(cb, ca)) a <- fill(a, t, col, b[[t]][[col]])
    for (col in setdiff(ca, cb)) b <- fill(b, t, col, a[[t]][[col]])
  }
  list(a = a, b = b)
}

# upsert a dm into an on-disk .rds (update existing rows by PK, insert new ones)
updateDB <- function(db, db_file) {
  if (file.exists(db_file)) {
    old <- readRDS(db_file)
    # a table new to this code version has no upsert target on disk yet: seed it
    new_tbls <- setdiff(names(db), names(old))
    if (length(new_tbls) > 0L) old <- dm(old, dm_select_tbl(db, all_of(new_tbls)))
    rc <- .reconcile_dm_cols(old, db)
    db <- dm_rows_upsert(rc$a, rc$b, in_place = FALSE)
  }
  saveRDS(db, db_file)
  return(db)
}

# cache a raw API payload so a run can be reprocessed without hitting the network
saveEspnTemp <- function(obj, name, season, week, tag = "NA", timestamp = now()) {
  tsf <- format(timestamp, "%Y%m%d%H%M%S")
  wf  <- formatC(week, width = 2, flag = "0")
  saveRDS(obj, glue::glue("./data/temp/{name}_s{season}w{wf}_{tag}_{tsf}.rds"))
}

# draw a dm ERD to a PNG file. Works around DiagrammeR >= 1.0.11, whose htmlwidget
# renderer fails in the RStudio Viewer with "Layout was not done"; export_svg()
# uses the DOT->SVG path instead. Needs DiagrammeRsvg + rsvg.
dm_draw_png <- function(dm, ..., file, width = 2400) {
  svg <- DiagrammeRsvg::export_svg(dm::dm_draw(dm, ...))
  rsvg::rsvg_png(charToRaw(svg), file, width = width)
  file
}

# fail fast when a client parser returns an empty tibble (e.g. run before the
# draft): an empty parse has no columns and would break dm_add_pk / dm_rows_upsert
.espn_require_rows <- function(df, nm) {
  if (nrow(df) == 0L) {
    stop(
      glue::glue("ESPN parse '{nm}' returned 0 rows - run after the draft / once the week has data."),
      call. = FALSE
    )
  }
  df
}

# fail fast when the run week is not ESPN's current scoring period: ESPN answers
# a stale .week with that week's historical lineup, silently. "final" runs are
# taken after ESPN has rolled over to the next period, so they may lag by one.
.espn_require_current_week <- function(snap, .week, .tag) {
  latest <- snap$raw$status$latestScoringPeriod
  if (is.null(latest) || identical(.tag, "final") || as.integer(latest) == as.integer(.week)) {
    return(invisible(TRUE))
  }
  stop(glue::glue(
    "ESPN's current scoring period is {latest} but .week = {.week} (tag '{.tag}'): ",
    "the snapshot would carry week {.week}'s lineups, not the current ones. ",
    "Fix .week in R/pipeline/data_pipeline.R (or use tag 'final' to close a past week)."
  ), call. = FALSE)
}

# ---- getters ---------------------------------------------------------------

# one combined league request (mSettings, mStatus, mTeam, mRoster, mStandings,
# mMatchupScore, mDraftDetail) parsed into league / members / teams /
# roster_slots / scoring_rules / rosters / matchups / draft + the raw JSON,
# plus the season-level NFL teams + game schedule (proTeamSchedules_wl)
getEspnSnapshot <- function(client, .season, .week, .tag, .timestamp) {
  snap <- espn_snapshot(
    client,
    week = .week,
    include_available = FALSE,
    include_transactions = FALSE
  )
  snap$pro_schedule <- espn_pro_schedule(client)
  saveEspnTemp(snap, "espn_snapshot", .season, .week, .tag, .timestamp)
  return(snap)
}

# player master (kona_player_info, all statuses) + expanded per-record stats
# (one row per scoring period / stat_source_id / stat_split_type_id) + ESPN
# points-allowed-by-position per NFL defense (OPRK).
# horizon_weeks: future scoring periods whose ESPN weekly projection is fetched
# too (docs/horizon_projections.md) - one call per week, keeping only that week's
# projection rows (each response also repeats the week-0 season rows, same PK).
getEspnPlayerPool <- function(client, .season, .week, .tag, .timestamp,
                              horizon_weeks = integer()) {
  horizon <- map_dfr(horizon_weeks, \(w)
    espn_player_stats(client, week = w, limit = 5000L) |>
      filter(scoring_period_id == w, stat_source_id == 1L, stat_split_type_id == 1L))
  pool <- list(
    players    = espn_all_players(client, week = .week, limit = 5000L),
    stats      = bind_rows(espn_player_stats(client, week = .week, limit = 5000L), horizon),
    pos_vs_opp = espn_position_vs_opponent(client, week = .week)
  )
  saveEspnTemp(pool, "espn_player_pool", .season, .week, .tag, .timestamp)
  return(pool)
}

# ---- dm builder ----------------------------------------------------------

# the week's actual stat lines, long (one row per player x ESPN statId: 3 = pass
# yds, 4 = pass TD, 24 = rush yds, 53 = receptions, 99 = D/ST sacks...). Final
# snapshots only: the recap page is the only reader, and each capture adds ~8k
# rows. Any other tag yields a typed empty table, so the dm shape never changes.
.espn_stat_values <- function(stats, .season, .week, .tag, .timestamp) {
  out <- tibble(season = integer(), week = integer(), tag = character(),
                timestamp = .timestamp[0], player_id = integer(),
                stat_id = integer(), value = double())
  if (!identical(.tag, "final") || !"stats" %in% names(stats)) return(out)
  vals <- stats |>
    filter(scoring_period_id == .week, stat_source_id == 0L, stat_split_type_id == 1L,
           is.na(season_id) | season_id == .season, lengths(stats) > 0L) |>
    distinct(player_id, .keep_all = TRUE) |>
    select(player_id, stats) |>
    unnest_longer(stats, values_to = "value", indices_to = "stat_id") |>
    transmute(season = as.integer(.season), week = as.integer(.week), tag = .tag,
              timestamp = .timestamp, player_id = as.integer(player_id),
              stat_id = as.integer(stat_id), value = unname(as.numeric(value)))
  bind_rows(out, vals)
}

buildEspnDB <- function(snap, pool, .season, .week, .tag, .timestamp) {

  .season <- as.integer(.season)
  .week   <- as.integer(.week)

  # -- dimensions -----------------------------------------------------------

  espn_league <- snap$league |>
    mutate(season = as.integer(season), league_id = as.character(league_id)) |>
    select(
      league_id, season, league_name, size,
      current_scoring_period, current_matchup_period, final_scoring_period,
      draft_date, draft_type, draft_time_per_selection, draft_slot_count,
      roster_locktime, waiver_process_days, matchup_period_count
    )

  espn_members <- snap$members |>
    distinct(member_id, .keep_all = TRUE) |>
    select(member_id, display_name, first_name, last_name, is_league_manager)

  espn_teams <- snap$teams |>
    mutate(season = .season) |>
    distinct(season, team_id, .keep_all = TRUE) |>
    select(season, team_id, team_name, abbrev, logo_url, division_id, owner_ids, owners)

  espn_roster_slots <- snap$roster_slots |>
    mutate(season = .season) |>
    distinct(season, lineup_slot_id, .keep_all = TRUE) |>
    select(season, lineup_slot_id, lineup_slot, count)

  # NFL teams (bye week, conference) + full-season NFL game schedule. Season-level
  # dimensions like espn_players: re-upserted every run, latest version wins
  # (game dates / stats_official change during the season).
  espn_pro_teams <- .espn_require_rows(snap$pro_schedule$pro_teams, "pro_teams") |>
    mutate(season = .season) |>
    select(season, pro_team_id, pro_team, location, name, conference, bye_week,
           dst_player_id)

  espn_pro_games <- .espn_require_rows(snap$pro_schedule$pro_games, "pro_games") |>
    mutate(season = .season) |>
    select(season, game_id, week, game_date, home_pro_team_id, home_pro_team,
           away_pro_team_id, away_pro_team, start_time_tbd, stats_official,
           valid_for_locking)

  espn_scoring_rules <- snap$scoring_rules |>
    select(-any_of("points_overrides")) |>
    mutate(season = .season) |>
    distinct(season, stat_id, .keep_all = TRUE) |>
    select(season, stat_id, points, is_reverse_item)

  # player master: UNION of every player id referenced anywhere, so downstream
  # FKs (rosters / injury / points / draft -> espn_players) always resolve.
  # bind_rows order = richest source first; distinct() keeps that row.
  espn_players <- bind_rows(
      pool$players |>
        select(player_id, player_name, first_name, last_name, headshot_url,
               pro_team_id, pro_team, default_position_id, position),
      snap$rosters |>
        select(any_of(c("player_id", "player_name", "first_name", "last_name", "headshot_url",
                        "pro_team_id", "pro_team", "default_position_id", "position"))),
      pool$stats |>
        select(any_of(c("player_id", "player_name", "position", "pro_team"))),
      snap$draft |>
        select(any_of(c("player_id", "player_name", "position", "pro_team")))
    ) |>
    filter(!is.na(player_id)) |>
    mutate(season = .season) |>
    arrange(player_id) |>
    distinct(season, player_id, .keep_all = TRUE) |>
    select(season, player_id, player_name, first_name, last_name, headshot_url,
           pro_team_id, pro_team, default_position_id, position)

  # -- facts (timestamped snapshots) -------------------------------------

  espn_team_standings <- snap$teams |>
    mutate(season = .season, week = .week, tag = .tag, timestamp = .timestamp) |>
    distinct(season, week, tag, timestamp, team_id, .keep_all = TRUE) |>
    select(season, week, tag, timestamp, team_id,
           current_projected_rank, draft_day_projected_rank, waiver_rank,
           points, points_adjusted, wins, losses, ties, win_pct,
           points_for, points_against, streak_type, streak_length,
           acquisitions, drops, trades)

  espn_player_injury_status <- pool$players |>
    mutate(season = .season, week = .week, tag = .tag, timestamp = .timestamp) |>
    distinct(season, week, tag, timestamp, player_id, .keep_all = TRUE) |>
    select(season, week, tag, timestamp, player_id,
           injury_status, injured, active)

  # both projected (stat_source_id == 1) and actual (== 0) live here; `week` is
  # the per-record scoring period (varies), not the run week. season pinned to
  # the run; the record's own season kept as `stat_season`. Includes the ESPN
  # weekly projections of the next weeks (horizon_weeks): the snapshots of the
  # previous weeks also wrote rows for those target weeks, so a reader must pin
  # `timestamp` to its snapshot, never take max(timestamp) per week.
  # scrape-time roster-lock state (ESPN lineupLocked): TRUE once the player's NFL
  # game has kicked off. Sourced from the player pool, per-player. Used by the
  # decision engine to fold realized points in for players who have played.
  pool_locked <- pool$players |>
    select(player_id, any_of("lineup_locked")) |>
    distinct(player_id, .keep_all = TRUE)
  if (!"lineup_locked" %in% names(pool_locked)) pool_locked$lineup_locked <- NA

  espn_players_points <- pool$stats |>
    select(-any_of(c("stats", "applied_stats"))) |>
    mutate(
      season             = .season,
      stat_season        = as.integer(season_id),
      week               = coalesce(as.integer(scoring_period_id), -1L),
      tag                = .tag,
      timestamp          = .timestamp,
      stat_source_id     = coalesce(as.integer(stat_source_id), -1L),
      stat_split_type_id = coalesce(as.integer(stat_split_type_id), -1L)
    ) |>
    left_join(pool_locked, by = "player_id") |>
    # ESPN also sends last season's totals with the same scoring period (0) as
    # this season's: same PK, and distinct() would keep last season's. Drop them.
    filter(is.na(stat_season) | stat_season == .season) |>
    distinct(season, week, tag, timestamp, player_id,
             stat_source_id, stat_split_type_id, .keep_all = TRUE) |>
    select(season, week, tag, timestamp, player_id,
           stat_source_id, stat_split_type_id,
           stat_season, pro_team_id, fantasy_points, lineup_locked,
           player_name, position, pro_team)

  espn_player_stat_values <- .espn_stat_values(pool$stats, .season, .week, .tag, .timestamp)

  espn_rosters <- .espn_require_rows(snap$rosters, "rosters") |>
    select(-any_of("stats_raw")) |>
    mutate(season = .season, week = .week, tag = .tag, timestamp = .timestamp) |>
    distinct(season, week, tag, timestamp, team_id, player_id, .keep_all = TRUE) |>
    select(season, week, tag, timestamp, team_id, team_name, player_id, player_name,
           position, pro_team, lineup_slot, lineup_slot_id,
           is_starter, is_bench, is_ir, any_of("lineup_locked"),
           acquisition_type, acquisition_date, percent_owned, percent_started,
           total_points, applied_stat_total, injury_status, eligible_slot_ids)

  espn_matchups <- .espn_require_rows(snap$matchups, "matchups") |>
    mutate(season = .season, week = .week, tag = .tag, timestamp = .timestamp) |>
    distinct(season, week, tag, timestamp, matchup_id, .keep_all = TRUE) |>
    select(season, week, tag, timestamp, matchup_id, matchup_period_id,
           home_team_id, home_team_name, home_points, home_projected_points,
           away_team_id, away_team_name, away_points, away_projected_points,
           winner, playoff_tier_type)

  # ESPN OPRK: avg fantasy points each NFL defense allowed per position, season
  # to date. rank 1 = fewest allowed (toughest matchup), 32 = easiest. Opponent
  # of the week comes from espn_pro_games. No FK to espn_pro_teams (a new
  # table's FK onto an older one does not survive updateDB()'s seeding).
  espn_pos_vs_opponent <- .espn_require_rows(pool$pos_vs_opp, "pos_vs_opp") |>
    mutate(season = .season, week = .week, tag = .tag, timestamp = .timestamp) |>
    select(season, week, tag, timestamp, position, pro_team_id, pro_team,
           average, rank)

  espn_draft <- .espn_require_rows(snap$draft, "draft") |>
    mutate(season = .season) |>
    distinct(season, overall_pick, .keep_all = TRUE) |>
    select(season, overall_pick, pick_id, round, round_pick,
           team_id, team_name, player_id,
           bid_amount, auto_draft_type_id, keeper, trade_locked)

  # -- assemble ---------------------------------------------------------

  # ESPN -> ffanalytics id bridge (future, out of scope): join
  # espn_players$player_id to ffa_db$ffa_player_ids$espn_id (D/ST uses the
  # 60000-offset form; see R_old/import/espn_scraper.R for the offset math).

  dm(
    espn_league, espn_members, espn_teams, espn_roster_slots, espn_scoring_rules,
    espn_players, espn_team_standings, espn_player_injury_status,
    espn_players_points, espn_rosters, espn_matchups, espn_draft,
    espn_pro_teams, espn_pro_games, espn_pos_vs_opponent, espn_player_stat_values
  ) |>
    dm_add_pk(espn_league,               c(league_id, season), check = TRUE) |>
    dm_add_pk(espn_members,              member_id, check = TRUE) |>
    dm_add_pk(espn_teams,                c(season, team_id), check = TRUE) |>
    dm_add_pk(espn_roster_slots,         c(season, lineup_slot_id), check = TRUE) |>
    dm_add_pk(espn_scoring_rules,        c(season, stat_id), check = TRUE) |>
    dm_add_pk(espn_players,              c(season, player_id), check = TRUE) |>
    dm_add_pk(espn_team_standings,       c(season, week, tag, timestamp, team_id), check = TRUE) |>
    dm_add_pk(espn_player_injury_status, c(season, week, tag, timestamp, player_id), check = TRUE) |>
    dm_add_pk(espn_players_points,       c(season, week, tag, timestamp, player_id,
                                          stat_source_id, stat_split_type_id), check = TRUE) |>
    dm_add_pk(espn_rosters,              c(season, week, tag, timestamp, team_id, player_id), check = TRUE) |>
    dm_add_pk(espn_matchups,             c(season, week, tag, timestamp, matchup_id), check = TRUE) |>
    dm_add_pk(espn_draft,                c(season, overall_pick), check = TRUE) |>
    dm_add_pk(espn_pro_teams,            c(season, pro_team_id), check = TRUE) |>
    dm_add_pk(espn_pro_games,            c(season, game_id), check = TRUE) |>
    dm_add_pk(espn_pos_vs_opponent,      c(season, week, tag, timestamp, position,
                                          pro_team_id), check = TRUE) |>
    # no FK onto espn_players: same updateDB() seeding caveat as espn_pos_vs_opponent
    dm_add_pk(espn_player_stat_values,   c(season, week, tag, timestamp, player_id,
                                          stat_id), check = TRUE) |>
    dm_add_fk(espn_team_standings,       c(season, team_id),      espn_teams) |>
    dm_add_fk(espn_rosters,              c(season, team_id),      espn_teams) |>
    dm_add_fk(espn_rosters,              c(season, player_id),    espn_players) |>
    dm_add_fk(espn_player_injury_status, c(season, player_id),    espn_players) |>
    dm_add_fk(espn_players_points,       c(season, player_id),    espn_players) |>
    dm_add_fk(espn_matchups,             c(season, home_team_id), espn_teams) |>
    dm_add_fk(espn_matchups,             c(season, away_team_id), espn_teams) |>
    dm_add_fk(espn_draft,                c(season, team_id),      espn_teams) |>
    dm_add_fk(espn_draft,                c(season, player_id),    espn_players) |>
    # no espn_players -> espn_pro_teams FK (join on pro_team_id): an FK onto a
    # table that predates espn_pro_teams would not survive updateDB()'s upsert
    dm_add_fk(espn_pro_games,            c(season, home_pro_team_id), espn_pro_teams) |>
    dm_add_fk(espn_pro_games,            c(season, away_pro_team_id), espn_pro_teams)
}

# one-off backfill of espn_player_stat_values for weeks closed before the table
# existed, from the cached final player pools (data/temp). Upserts ONLY this
# table: rebuilding the whole dm from an old cache would roll the season-level
# tables (teams, players, pro_games) back. Idempotent.
backfillEspnStatValues <- function(.season, db_file = "./data/espn_db.rds") {
  finals <- readRDS(db_file)$espn_rosters |>
    filter(season == .season, tag == "final") |>
    summarise(timestamp = max(timestamp), .by = week) |>
    arrange(week)
  vals <- map_dfr(seq_len(nrow(finals)), \(i) {
    w <- finals$week[i]; ts <- finals$timestamp[i]   # db timestamp keeps its fraction
    f <- glue("./data/temp/espn_player_pool_s{.season}w{formatC(w, width = 2, flag = '0')}",
              "_final_{format(ts, '%Y%m%d%H%M%S')}.rds")
    if (!file.exists(f)) {
      warning("no cached final player pool for week ", w, ": ", f, call. = FALSE)
      return(NULL)
    }
    .espn_stat_values(readRDS(f)$stats, .season, w, "final", ts)
  })
  if (nrow(vals) == 0L) stop("backfillEspnStatValues: nothing to backfill", call. = FALSE)
  db <- dm(espn_player_stat_values = vals) |>
    dm_add_pk(espn_player_stat_values, c(season, week, tag, timestamp, player_id, stat_id),
              check = TRUE)
  cli::cli_alert_success(glue("espn_player_stat_values: {nrow(vals)} rows, weeks ",
                              "{paste(unique(vals$week), collapse = ', ')}"))
  invisible(updateDB(db, db_file))
}

# ---- orchestrator ------------------------------------------------------

# run the full ESPN pipeline for one week: client -> snapshot + player pool ->
# build dm -> upsert. `config` = yaml::read_yaml("./config/config.yml").
importEspn <- function(config, .season, .week, .tag, .timestamp) {
  client <- espn_client(
    league_id = as.character(config$ESPN_LEAGUEID),
    season    = .season,
    espn_s2   = config$ESPN_S2,   # already URL-encoded in config.yml - pass verbatim
    swid      = config$ESPN_SWID,
    timeout   = 60
  )

  .conn <- espn_test_connection(client)
  if (!isTRUE(.conn$ok)) stop(.conn$error, call. = FALSE)
  
  cli::cli_alert_info(glue("Importing ESPN data s{.season}-w{.week}:{.tag}..."))
  snap    <- getEspnSnapshot(client, .season, .week, .tag, .timestamp)
  .espn_require_current_week(snap, .week, .tag)
  # W1..W3 weekly projections (docs/horizon_projections.md), capped at season end
  hw <- .week + 1:3
  hw <- hw[hw <= coalesce(snap$league$final_scoring_period[1], 17L)]
  pool    <- getEspnPlayerPool(client, .season, .week, .tag, .timestamp,
                               horizon_weeks = hw)
  cli::cli_alert_success(glue("ESPN data Imported"))
  
  cli::cli_alert_info(glue("Updating ESPN database..."))
  espn_db <- buildEspnDB(snap, pool, .season, .week, .tag, .timestamp)
  espn_db <- updateDB(espn_db, "./data/espn_db.rds")
  print(dm_examine_constraints(espn_db))
  cli::cli_alert_success(glue("ESPN DB updated"))
  

  dm_draw_png(espn_db, view_type = "all", column_types = TRUE, rankdir = "RL",
              file = "./data/temp/espn_db.png")
  espn_db
}
