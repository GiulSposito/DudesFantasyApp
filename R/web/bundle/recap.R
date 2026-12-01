# Web bundle - weekly recap marts (contract sections 26.6-26.8), the "Resumo da
# rodada" page. build_recap() returns all three marts in one pass (the hindsight
# lineup optimizer runs once per team-week):
#   weeks     history/recap_weeks.parquet     1 row = 1 closed week (trophies + AI intro)
#   matchups  history/recap_matchups.parquet  1 row = 1 matchup of a closed week
#   players   history/recap_players.parquet   1 row = 1 rostered player (no IR) of a closed week
# A week is closed once it has an ESPN snapshot tagged "final" (.final_rosters(),
# best_lineups.R); rosters, points and stat lines all come from that snapshot.
# Every number the page and the AI text use is computed here, once. The AI text
# itself is read from data/recap_db.rds (R/web/recap_ai.R), never generated here.

library(tidyverse)

if (!exists("optimize_lineup"))        source("./R/decision/lineup_optimizer.R")
if (!exists(".fa_slot_map"))           source("./R/decision/free_agents.R")
if (!exists(".final_rosters"))         source("./R/web/bundle/best_lineups.R")
if (!exists("build_matchup_backtest")) source("./R/web/bundle/history.R")

# kickoff (UTC instant) -> game window label, on the US Eastern clock. Sundays
# split by slot; any other day is one window named after it (Thanksgiving's
# three Thursday games share "Qui"). $wday/$hour, not format("%a"): locale-proof.
.recap_window <- function(kickoff) {
  lt  <- as.POSIXlt(kickoff, tz = "America/New_York")
  day <- c("Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb")[lt$wday + 1L]
  h   <- lt$hour
  case_when(
    is.na(kickoff)          ~ NA_character_,
    day == "Dom" & h < 12L  ~ "Dom manhã",   # London / Germany
    day == "Dom" & h < 15L  ~ "Dom 13h",
    day == "Dom" & h < 19L  ~ "Dom 16h",
    day == "Dom"            ~ "SNF",
    day == "Seg"            ~ "MNF",
    TRUE                    ~ day
  )
}

# one player's ESPN stat line (named numeric: names = statId) -> short pt-BR
# text, e.g. "21/31 passes, 325 jds, 4 TD, 1 INT; 4 corridas, 9 jds". Display
# only - scoring stays ESPN's fantasy_points. NA when nothing to show.
.recap_stat_line <- function(position, s) {
  g <- function(id) { v <- unname(s[as.character(id)]); if (length(v) == 0L || is.na(v)) 0 else v }
  n <- function(x) format(round(x), trim = TRUE)
  # "1 sack" / "2 sacks"
  q <- function(x, one, many) paste(n(x), if (round(x) == 1) one else many)
  td  <- function(x) if (x > 0) paste0(", ", n(x), " TD") else ""
  out <- character()
  if (identical(position, "K")) {
    if (g(84) > 0) out <- c(out, paste0("FG ", n(g(83)), "/", n(g(84)),
                                        if (g(74) > 0) paste0(" (", n(g(74)), " de 50+)") else ""))
    if (g(87) > 0) out <- c(out, paste0("XP ", n(g(86)), "/", n(g(87))))
  } else if (identical(position, "D/ST")) {
    d <- c(if (g(99) > 0) q(g(99), "sack", "sacks"),
           if (g(95) > 0) paste(n(g(95)), "INT"),
           if (g(96) > 0) q(g(96), "fumble recuperado", "fumbles recuperados"),
           if (g(98) > 0) q(g(98), "safety", "safeties"),
           if (g(94) > 0) paste(n(g(94)), "TD"),
           paste(n(g(120)), "pts sofridos"))
    out <- paste(d, collapse = ", ")
  } else {
    # passing only for QBs, or a non-QB who actually completed one (trick play)
    if (g(0) > 0 && (identical(position, "QB") || g(1) > 0)) {
      out <- c(out, paste0(n(g(1)), "/", n(g(0)), " passes, ", n(g(3)), " jds", td(g(4)),
                           if (g(20) > 0) paste0(", ", n(g(20)), " INT") else ""))
    }
    if (g(23) > 0) out <- c(out, paste0(q(g(23), "corrida", "corridas"), ", ", n(g(24)), " jds", td(g(25))))
    if (g(58) > 0 || g(53) > 0) out <- c(out, paste0(n(g(53)), "/", n(g(58)), " rec., ",
                                                     n(g(42)), " jds", td(g(43))))
    if (g(72) > 0) out <- c(out, q(g(72), "fumble perdido", "fumbles perdidos"))
  }
  if (length(out) == 0L) NA_character_ else paste(out, collapse = "; ")
}

# lead changes / largest lead from a matchup's cumulative score after each window
# (diff = home - away). A tie at 0 is not a lead: 5, -3, -1, 0, 2 -> 2 changes.
.recap_flow <- function(diff, windows, home_id, away_id, winner) {
  s <- sign(diff); s <- s[s != 0]
  i <- if (length(diff)) which.max(abs(diff)) else integer()
  lead <- if (length(i)) abs(diff[i]) else NA_real_
  tibble(
    lead_changes         = as.integer(sum(s[-1] != s[-length(s)])),
    largest_lead         = lead,
    largest_lead_team_id = if (length(i) && diff[i] != 0) if (diff[i] > 0) home_id else away_id else NA_integer_,
    largest_lead_window  = if (length(i) && diff[i] != 0) windows[i] else NA_character_,
    winner_max_deficit   = case_when(winner == "HOME" ~ max(0, -diff),
                                     winner == "AWAY" ~ max(0, diff),
                                     TRUE             ~ NA_real_)
  )
}

.recap_texts <- function(src) {
  db <- src$recap_db
  has <- function(t) !is.null(db) && t %in% names(db)
  list(
    weeks = if (has("recap_week_texts")) db$recap_week_texts else
      tibble(season = integer(), week = integer(), week_headline = character(),
             week_intro = character(), highlights = character(), model = character(),
             generated_at = as.POSIXct(character())),
    matchups = if (has("recap_matchup_texts")) db$recap_matchup_texts else
      tibble(season = integer(), week = integer(), matchup_id = integer(),
             headline = character(), narrative = character())
  )
}

# one closed week -> list(players, matchups, weeks) without the AI text
.recap_week <- function(src, run, w, ros, slots, bt) {
  ts  <- ros$timestamp[1]
  edb <- src$espn_db

  pts <- edb$espn_players_points |>
    filter(season == run$season, timestamp == ts, week == w,
           stat_source_id == 0, stat_split_type_id == 1) |>
    distinct(player_id, .keep_all = TRUE) |>
    transmute(player_id, points = fantasy_points, pts_team_id = as.integer(pro_team_id))

  # the team each player played for this week: the points record's, else the roster's
  pro <- edb$espn_pro_teams |> filter(season == run$season) |> distinct(pro_team_id, pro_team)
  by_abbr <- pro |> distinct(pro_team, .keep_all = TRUE) |> rename(ros_team_id = pro_team_id)
  g   <- edb$espn_pro_games |> filter(season == run$season, week == w)
  games <- bind_rows(
    transmute(g, pro_team_id = as.integer(home_pro_team_id), kickoff = game_date),
    transmute(g, pro_team_id = as.integer(away_pro_team_id), kickoff = game_date)
  ) |> distinct(pro_team_id, .keep_all = TRUE)

  stat_lines <- tibble(player_id = integer(), stat_line = character())
  if ("espn_player_stat_values" %in% names(edb)) {
    sv <- edb$espn_player_stat_values |> filter(season == run$season, week == w, timestamp == ts)
    if (nrow(sv) > 0L) {
      pos <- distinct(ros, player_id, position)
      stat_lines <- sv |>
        filter(player_id %in% pos$player_id) |>
        left_join(pos, by = "player_id") |>
        summarise(stat_line = .recap_stat_line(position[1], setNames(value, stat_id)),
                  .by = player_id)
    }
  }

  players <- ros |>
    filter(!coalesce(is_ir, FALSE)) |>
    left_join(pts, by = "player_id") |>
    left_join(by_abbr, by = "pro_team") |>
    mutate(points = coalesce(points, 0), pro_team_id = coalesce(pts_team_id, ros_team_id)) |>
    left_join(games, by = "pro_team_id") |>
    left_join(rename(pro, nfl_team = pro_team), by = "pro_team_id") |>
    left_join(stat_lines, by = "player_id") |>
    mutate(nfl_team = coalesce(nfl_team, pro_team), no_game = is.na(kickoff),
           window = .recap_window(kickoff))

  # windows ordered by their first kickoff
  wins <- players |> filter(!is.na(window)) |>
    summarise(first = min(kickoff), .by = window) |> arrange(first) |>
    mutate(window_order = row_number()) |> select(window, window_order)
  players <- left_join(players, wins, by = "window")

  # hindsight optimal lineup per team (real points as the objective)
  opt <- bind_rows(lapply(split(players, players$team_id), function(p) {
    cand <- p |> transmute(ffa_id = player_id, espn_id = player_id, pos = position,
                           sim_mean = points, eligible_slot_ids, player_name)
    tibble(team_id = p$team_id[1], player_id = optimize_lineup(cand, slots)$espn_id)
  })) |> mutate(is_optimal = TRUE)
  players <- players |>
    left_join(opt, by = c("team_id", "player_id")) |>
    mutate(is_optimal = coalesce(is_optimal, FALSE))

  team_tot <- players |>
    summarise(actual = sum(points[is_starter]), optimal = sum(points[is_optimal]),
              .by = team_id) |>
    mutate(bench_left = round(pmax(optimal - actual, 0), 2))

  mu <- edb$espn_matchups |>
    filter(season == run$season, timestamp == ts, matchup_period_id == w,
           !is.na(home_team_id), !is.na(away_team_id)) |>
    distinct(matchup_id, .keep_all = TRUE)
  side_of <- bind_rows(
    transmute(mu, matchup_id, team_id = home_team_id),
    transmute(mu, matchup_id, team_id = away_team_id)
  ) |> mutate(across(everything(), as.integer))
  players <- left_join(players, side_of, by = "team_id")

  # cumulative score after each window; points with no game (should not happen)
  # land in the last window, so window totals always add up to the score
  last <- max(c(wins$window_order, 1L))
  by_win <- players |> filter(is_starter) |>
    mutate(window_order = coalesce(window_order, last)) |>
    summarise(points = sum(points), .by = c(team_id, window_order))

  flow <- bind_rows(lapply(seq_len(nrow(mu)), function(i) {
    m <- mu[i, ]
    cum <- function(t) {
      x <- by_win |> filter(team_id == t)
      cumsum(vapply(seq_len(last), \(k) sum(x$points[x$window_order == k]), numeric(1)))
    }
    d <- round(cum(m$home_team_id) - cum(m$away_team_id), 2)
    win_names <- c(wins$window, rep(NA_character_, last))[seq_len(last)]
    keep <- seq_len(last) %in% unique(by_win$window_order[by_win$team_id %in% c(m$home_team_id, m$away_team_id)])
    bind_cols(tibble(matchup_id = as.integer(m$matchup_id)),
              .recap_flow(d[keep], win_names[keep], as.integer(m$home_team_id),
                          as.integer(m$away_team_id), m$winner))
  }))

  tt <- function(prefix) {
    team_tot |> transmute(team_id = as.integer(team_id), optimal, bench_left) |>
      rename_with(\(x) paste0(prefix, x))
  }
  matchups <- mu |>
    transmute(season = as.integer(season), week = as.integer(w),
              matchup_id = as.integer(matchup_id), playoff_tier_type,
              home_team_id = as.integer(home_team_id), away_team_id = as.integer(away_team_id),
              home_points, away_points, winner) |>
    left_join(bt, by = c("week", "matchup_id")) |>
    left_join(tt("home_"), by = "home_team_id") |>
    left_join(tt("away_"), by = "away_team_id") |>
    left_join(flow, by = "matchup_id")

  starters <- filter(players, is_starter)
  top <- function(df) df |> arrange(desc(points), player_id) |> slice_head(n = 1)
  duo <- starters |> arrange(desc(points), player_id) |>
    summarise(best_duo_points = sum(head(points, 2)),
              best_duo_player_ids = paste(head(player_id, 2), collapse = ","), .by = team_id) |>
    arrange(desc(best_duo_points), team_id) |> slice_head(n = 1)
  weeks <- tibble(season = as.integer(run$season), week = as.integer(w),
                  top_player_id = top(starters)$player_id[1],
                  top_bench_id  = top(filter(players, !is_starter))$player_id[1],
                  best_duo_team_id = duo$team_id[1],
                  best_duo_player_ids = duo$best_duo_player_ids[1],
                  best_duo_points = duo$best_duo_points[1])

  players <- players |>
    transmute(season = as.integer(run$season), week = as.integer(w), matchup_id,
              team_id = as.integer(team_id), player_id = as.integer(player_id),
              player_name, position, nfl_team, lineup_slot,
              lineup_slot_id = as.integer(lineup_slot_id), is_starter, points, stat_line,
              is_optimal, no_game, window, window_order = as.integer(window_order))

  list(weeks = weeks, matchups = matchups, players = players)
}

build_recap <- function(src, run) {
  finals <- .final_rosters(src, run)
  if (nrow(finals) == 0L) return(.empty_recap())

  slots <- src$espn_db$espn_roster_slots |> filter(season == run$season)

  # pre-kickoff projection + win probability; weeks without such a run keep NA
  bt <- build_matchup_backtest(src, run)
  wp <- src$decision_db$matchup_simulations |>
    transmute(run_id, matchup_id = as.integer(matchup_id),
              home_win_probability, away_win_probability)
  bt <- bt |>
    left_join(wp, by = c("run_id", "matchup_id")) |>
    select(week, matchup_id, home_projected, away_projected,
           home_win_probability, away_win_probability)

  per_week <- lapply(sort(unique(finals$week)), function(w) {
    .recap_week(src, run, w, filter(finals, week == w), slots, bt)
  })
  pick <- function(k) bind_rows(lapply(per_week, `[[`, k))

  tx <- .recap_texts(src)
  list(
    weeks = pick("weeks") |>
      left_join(tx$weeks |> transmute(season = as.integer(season), week = as.integer(week),
                                      week_headline, week_intro, highlights,
                                      ai_model = model, ai_generated_at = generated_at),
                by = c("season", "week")),
    matchups = pick("matchups") |>
      left_join(tx$matchups |> transmute(season = as.integer(season), week = as.integer(week),
                                         matchup_id = as.integer(matchup_id), headline, narrative),
                by = c("season", "week", "matchup_id")) |>
      arrange(week, matchup_id),
    players = pick("players") |> arrange(week, team_id, desc(is_starter), lineup_slot_id, desc(points))
  )
}

.empty_recap <- function() {
  list(
    weeks = tibble(season = integer(), week = integer(), top_player_id = integer(),
                   top_bench_id = integer(), best_duo_team_id = integer(),
                   best_duo_player_ids = character(), best_duo_points = double(),
                   week_headline = character(), week_intro = character(),
                   highlights = character(), ai_model = character(),
                   ai_generated_at = as.POSIXct(character())),
    matchups = tibble(season = integer(), week = integer(), matchup_id = integer(),
                      playoff_tier_type = character(),
                      home_team_id = integer(), away_team_id = integer(),
                      home_points = double(), away_points = double(), winner = character(),
                      home_projected = double(), away_projected = double(),
                      home_win_probability = double(), away_win_probability = double(),
                      home_optimal = double(), home_bench_left = double(),
                      away_optimal = double(), away_bench_left = double(),
                      lead_changes = integer(), largest_lead = double(),
                      largest_lead_team_id = integer(), largest_lead_window = character(),
                      winner_max_deficit = double(),
                      headline = character(), narrative = character()),
    players = tibble(season = integer(), week = integer(), matchup_id = integer(),
                     team_id = integer(), player_id = integer(), player_name = character(),
                     position = character(), nfl_team = character(), lineup_slot = character(),
                     lineup_slot_id = integer(), is_starter = logical(), points = double(),
                     stat_line = character(), is_optimal = logical(), no_game = logical(),
                     window = character(), window_order = integer())
  )
}
