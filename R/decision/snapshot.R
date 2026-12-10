# Decision engine - Phase 1: snapshot selection + input guards.
#
# Sourcing this file only DEFINES functions. It is sourced by
# R/pipeline/../R/decision/decision_pipeline.R. All paths relative to project root.
#
# A "snapshot" is one FFA/ESPN scrape identified by season + week + tag + timestamp.
# Re-runs of the pipeline accumulate timestamps for the same season/week/tag, so we
# always take max(timestamp) and use EVERY row of that timestamp (spec 5.1) - never
# the latest timestamp per player/source.

library(tidyverse)
library(dm)

# expected fantasy positions in the current league (mirrors build_historic_datasets.R
# which drops "FB" and stray junk values)
.decision_expected_pos <- c("QB", "RB", "WR", "TE", "K", "DST")

# --- FFA -------------------------------------------------------------------------

# Select the current FFA source-projection snapshot: the freshest scrape of the
# week, regardless of tag (spec: consumers always take max(timestamp) - a stale
# .tag master parameter must never mask a newer scrape taken under a different
# tag, e.g. a posTNF run that reused the preTNF tag by mistake). `tag` is not
# used to select rows here - it is only echoed back as the run label stamped
# onto downstream tables (current_players$tag, free_agents_tbl$tag, ...).
# Returns a list: proj_source (tibble), timestamp, season, week, tag.
select_ffa_snapshot <- function(ffa_db, season, week, tag) {
  rows <- ffa_db$ffa_proj_source_points |>
    filter(season == !!season, week == !!week)

  if (nrow(rows) == 0L) {
    stop(glue::glue("season/week not found in ffa_db: {season}/{week}"),
         call. = FALSE)
  }

  ts <- max(rows$timestamp)

  proj_source <- rows |>
    filter(timestamp == ts) |>
    mutate(ffa_id = as.integer(id), proj_points = points) |>
    filter(!is.na(proj_points))

  list(proj_source = proj_source, timestamp = ts,
       season = season, week = week, tag = tag)
}

# --- ESPN ----------------------------------------------------------------------

# Select the current ESPN league snapshot: rosters (starter/bench/ir), the week's
# head-to-head matchups, injury status, plus the roster-slot definition and team
# list. Same snapshot rule as FFA: season + week + max(timestamp), regardless of
# tag - see select_ffa_snapshot()'s comment. Each table's own max(timestamp) is
# taken independently, which lines up across tables because one pipeline run
# stamps every espn_* table with the same shared .timestamp.
select_espn_snapshot <- function(espn_db, season, week, tag) {
  rosters <- espn_db$espn_rosters |>
    filter(season == !!season, week == !!week)

  if (nrow(rosters) == 0L) {
    stop(glue::glue("season/week not found in espn_db: {season}/{week}"),
         call. = FALSE)
  }

  ts <- max(rosters$timestamp)
  rosters <- rosters |>
    filter(timestamp == ts) |>
    mutate(player_id = as.integer(player_id))
  # lineup_locked may be absent on snapshots scraped before it was persisted
  if (!"lineup_locked" %in% names(rosters)) rosters$lineup_locked <- NA

  # realized points: one row per player with an (stat_source_id == 0) actual for
  # the week in THIS snapshot (ts), plus whether their game has locked (spec:
  # realized-points folding). A locked player's points are final only once his
  # game is over - mid-game they are partial, and folding them in would fix him
  # at a too-low value - so actual_points is NA until then: he stays locked
  # (pinned / unmovable) but keeps his projected distribution.
  # ponytail: "over" = kickoff + 4h (ESPN's statsOfficial lags by days); a
  # delayed game folds early - use the live game status if that ever bites.
  # Empty tibble if the points table has no matching rows.
  realized <- espn_db$espn_players_points |>
    filter(season == !!season, week == !!week, stat_source_id == 0L, timestamp == ts)
  if (!"lineup_locked" %in% colnames(realized)) realized$lineup_locked <- NA
  kickoff <- if ("espn_pro_games" %in% names(espn_db)) {
    g <- espn_db$espn_pro_games |> filter(season == !!season, week == !!week)
    bind_rows(transmute(g, pro_team_id = as.integer(home_pro_team_id), kickoff = game_date),
              transmute(g, pro_team_id = as.integer(away_pro_team_id), kickoff = game_date))
  } else tibble(pro_team_id = integer(), kickoff = as.POSIXct(character()))
  realized <- if (nrow(realized) == 0L) {
    tibble(player_id = integer(), actual_points = double(), is_locked = logical())
  } else {
    if (!"pro_team_id" %in% colnames(realized)) realized$pro_team_id <- NA_integer_
    realized |>
      # one scoring period + one snapshot => one row per player
      distinct(player_id, .keep_all = TRUE) |>
      mutate(pro_team_id = as.integer(pro_team_id)) |>
      left_join(distinct(kickoff, pro_team_id, .keep_all = TRUE), by = "pro_team_id") |>
      transmute(player_id     = as.integer(player_id),
                actual_points = if_else(!is.na(kickoff) & ts < kickoff + 4 * 3600,
                                        NA_real_, fantasy_points),
                is_locked     = coalesce(as.logical(lineup_locked), FALSE))
  }

  # the snapshot carries the whole-season schedule; keep only this week's games
  matchups <- espn_db$espn_matchups |>
    filter(season == !!season, week == !!week) |>
    filter(timestamp == max(timestamp), matchup_period_id == !!week)

  injury <- espn_db$espn_player_injury_status |>
    filter(season == !!season, week == !!week)
  if (nrow(injury) > 0L) {
    injury <- injury |>
      filter(timestamp == max(timestamp)) |>
      mutate(player_id = as.integer(player_id))
  }

  # NFL teams on bye this week (ESPN proTeamSchedules_wl, see importEspn())
  pro_teams <- if ("espn_pro_teams" %in% names(espn_db)) {
    espn_db$espn_pro_teams |> filter(season == !!season)
  } else tibble()
  if (nrow(pro_teams) == 0L) {
    warning(glue::glue("espn_pro_teams has no {season} rows - bye weeks unknown; ",
                       "re-run importEspn()"), call. = FALSE)
    bye_teams <- character()
  } else {
    bye_teams <- pro_teams |> filter(bye_week == !!week) |> pull(pro_team)
  }

  # ESPN weekly projections for the next weeks (docs/horizon_projections.md), as
  # scraped by THIS snapshot: pinned to ts, never max(timestamp) per week - the
  # snapshots of the previous weeks also wrote rows for these target weeks. 0 rows
  # for snapshots taken before importEspn() fetched the horizon. A bye week comes
  # as a 0 projection.
  horizon <- espn_db$espn_players_points |>
    filter(season == !!season, timestamp == ts, week > !!week,
           stat_source_id == 1L, stat_split_type_id == 1L) |>
    transmute(player_id   = as.integer(player_id),
              target_week = as.integer(week),
              projection  = coalesce(fantasy_points, 0))

  # players ESPN projects at exactly 0 this week in THIS snapshot (an NA or absent
  # projection does not count): not expected to play, whatever injury_status says
  zero_proj_ids <- espn_db$espn_players_points |>
    filter(season == !!season, timestamp == ts, week == !!week,
           stat_source_id == 1L, stat_split_type_id == 1L, fantasy_points == 0) |>
    pull(player_id) |>
    as.integer()

  list(
    rosters      = rosters,
    matchups     = matchups,
    injury       = injury,
    realized     = realized,
    bye_teams    = bye_teams,
    horizon      = horizon,
    zero_proj_ids = zero_proj_ids,
    roster_slots = espn_db$espn_roster_slots |> filter(season == !!season),
    teams        = espn_db$espn_teams |> filter(season == !!season),
    # the fantasy-relevant player universe (free agents = players - rosters), spec 13.
    # No week/tag on this table, so season-only like roster_slots/teams.
    players      = espn_db$espn_players |> filter(season == !!season),
    timestamp    = ts,
    season = season, week = week, tag = tag
  )
}

# --- player identity ----------------------------------------------------------

# Current player crosswalk. analytical_db$player_ids is already the curated recut
# of ffa_db$ffa_player_ids (ffa_id / nfl_id / espn_id / numfire_id), so this is a
# thin accessor, not a rebuild (spec 6).
build_current_player_xref <- function(analytical_db) {
  analytical_db$player_ids |>
    select(ffa_id, espn_id, nfl_id, numfire_id) |>
    distinct()
}

# --- data-quality guards (spec 36) ------------------------------------------------

# One row per source/player/pos in the FFA snapshot; snapshot non-empty; projections
# not all NA; positions within the expected set. Stops on violation.
check_ffa_snapshot_quality <- function(proj_source) {
  if (nrow(proj_source) == 0L) {
    stop("FFA snapshot is empty after filtering", call. = FALSE)
  }

  dups <- proj_source |> count(data_src, ffa_id, pos) |> filter(n > 1)
  if (nrow(dups) > 0L) {
    stop(glue::glue("FFA snapshot has {nrow(dups)} duplicated data_src/ffa_id/pos rows"),
         call. = FALSE)
  }

  if (all(is.na(proj_source$proj_points))) {
    stop("FFA snapshot has no non-NA projections", call. = FALSE)
  }

  unexpected <- setdiff(unique(proj_source$pos), .decision_expected_pos)
  if (length(unexpected) > 0L) {
    warning(glue::glue("FFA snapshot has unexpected pos values: ",
                       "{paste(unexpected, collapse = ', ')}"), call. = FALSE)
  }

  invisible(TRUE)
}

# --- id-mapping report (spec 35) ------------------------------------------------

# Warn (never stop in M1 - no "relevant starter" concept yet) about consensus
# players missing an ESPN or NFL id in the crosswalk.
report_id_mapping <- function(consensus, xref) {
  mapped <- consensus |> left_join(xref, by = "ffa_id")

  n_no_espn <- sum(is.na(mapped$espn_id))
  n_no_nfl  <- sum(is.na(mapped$nfl_id))
  n_no_xref <- consensus |> anti_join(xref, by = "ffa_id") |> nrow()

  if (n_no_xref > 0L) {
    warning(glue::glue("{n_no_xref} consensus players absent from player crosswalk"),
            call. = FALSE)
  }
  if (n_no_espn > 0L) {
    warning(glue::glue("{n_no_espn} consensus players without espn_id mapping"),
            call. = FALSE)
  }
  if (n_no_nfl > 0L) {
    message(glue::glue("{n_no_nfl} consensus players without nfl_id mapping"))
  }

  invisible(list(n_no_espn = n_no_espn, n_no_nfl = n_no_nfl, n_no_xref = n_no_xref))
}
