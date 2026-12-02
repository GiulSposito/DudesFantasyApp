# tests/web/test_recap.R - build_recap() (R/web/bundle/recap.R): the recap marts
# of each closed week - final lineups and points, hindsight optimal lineup, game
# windows on the US Eastern clock, lead changes, trophies, stat lines - plus
# the AI text joined from recap_db when present.

suppressMessages({library(tidyverse); library(dm)})
source("./R/web/bundle/recap.R")

ts <- function(x) as.POSIXct(x, tz = "UTC")
T5 <- ts("2026-10-13 09:00")   # week 5 final snapshot

# --- game windows: Wed 7 Oct 2026 .. Mon 12 Oct, EDT = UTC-4 -------------------
stopifnot(identical(
  .recap_window(ts(c("2026-10-08 00:20", "2026-10-09 00:15", "2026-10-11 13:30",
                     "2026-10-11 17:00", "2026-10-11 20:25", "2026-10-12 00:20",
                     "2026-10-13 00:15", "2026-10-09 20:00", "2026-10-10 20:00", NA))),
  c("Qua", "Qui", "Dom manhã", "Dom 13h", "Dom 16h", "SNF", "MNF", "Sex", "Sáb", NA)
))

# --- stat lines --------------------------------------------------------------
sl <- function(pos, ...) .recap_stat_line(pos, c(...))
stopifnot(
  identical(sl("QB", `0` = 31, `1` = 21, `3` = 325, `4` = 4, `20` = 1, `23` = 4, `24` = 9),
            "21/31 passes, 325 jds, 4 TD, 1 INT; 4 corridas, 9 jds"),
  identical(sl("WR", `0` = 1, `3` = 0, `53` = 7, `58` = 8, `42` = 138, `43` = 1),
            "7/8 rec., 138 jds, 1 TD"),                       # incomplete trick pass hidden
  identical(sl("RB", `23` = 1, `24` = 3, `72` = 1), "1 corrida, 3 jds; 1 fumble perdido"),
  identical(sl("K", `83` = 3, `84` = 4, `74` = 1, `86` = 2, `87` = 2), "FG 3/4 (1 de 50+); XP 2/2"),
  identical(sl("D/ST", `99` = 1, `95` = 2, `120` = 13), "1 sack, 2 INT, 13 pts sofridos"),
  is.na(sl("WR", `155` = 1))
)

# --- lead flow ---------------------------------------------------------------
fl <- .recap_flow(c(5, -3, -1, 0, 2), letters[1:5], 1L, 2L, "HOME")
stopifnot(fl$lead_changes == 2L, fl$largest_lead == 5, fl$largest_lead_team_id == 1L,
          fl$largest_lead_window == "a", fl$winner_max_deficit == 3)

# --- a closed week ---------------------------------------------------------------
# team 1 (home) vs 2: 1 leads after Wed, 2 leads after Thu and Sun 13h, 1 wins on
# MNF 31-23 -> 2 lead changes, largest lead 13 (team 2). Team 1's RB starter is on
# bye (KC) while its bench RB scored 20 -> 20 points left on the bench.
# team 3 vs 4 ends 20-20 (TIE). Team 1's IR player is ignored.
pro <- tibble(pro_team = c("DAL", "NYG", "PHI", "BUF", "DET", "SF", "LAR", "SEA",
                           "TB", "ATL", "CAR", "NO", "GB", "CHI", "KC"),
              pro_team_id = c(6L, 19L, 21L, 2L, 8L, 25L, 14L, 26L, 27L, 1L, 29L, 18L, 9L, 3L, 12L))
id <- function(x) pro$pro_team_id[match(x, pro$pro_team)]
game <- function(home, away, utc) tibble(season = 2026L, week = 5L, game_date = ts(utc),
                                         home_pro_team_id = id(home), away_pro_team_id = id(away))
games <- bind_rows(
  game("DAL", "NYG", "2026-10-08 00:20"),   # Qua
  game("PHI", "BUF", "2026-10-09 00:15"),   # Qui
  game("DET", "SF",  "2026-10-11 17:00"),   # Dom 13h
  game("TB",  "ATL", "2026-10-11 20:25"),   # Dom 16h
  game("GB",  "CHI", "2026-10-11 20:25"),   # Dom 16h
  game("CAR", "NO",  "2026-10-12 00:20"),   # SNF
  game("LAR", "SEA", "2026-10-13 00:15")    # MNF
)                                           # KC: bye

elig <- c(QB = "0,20,21", RB = "2,20,21", WR = "4,20,21")
pl <- function(team_id, player_id, position, pro_team, slot, pts) {
  tibble(team_id, player_id, player_name = paste0("P", player_id), position, pro_team,
         lineup_slot = slot, pts)
}
roster <- bind_rows(
  pl(1L, 101L, "QB", "DAL", "QB", 10), pl(1L, 102L, "RB", "KC", "RB", NA),
  pl(1L, 103L, "WR", "LAR", "WR", 21), pl(1L, 104L, "RB", "NYG", "BE", 20),
  pl(1L, 105L, "WR", "SEA", "IR", 50),
  pl(2L, 201L, "QB", "BUF", "QB", 20), pl(2L, 202L, "RB", "DET", "RB", 0),
  pl(2L, 203L, "WR", "SF", "WR", 3),
  pl(3L, 301L, "QB", "TB", "QB", 10), pl(3L, 302L, "RB", "ATL", "RB", 5),
  pl(3L, 303L, "WR", "CAR", "WR", 5),
  pl(4L, 401L, "QB", "NO", "QB", 12), pl(4L, 402L, "RB", "GB", "RB", 8),
  pl(4L, 403L, "WR", "CHI", "WR", 0)
) |>
  mutate(season = 2026L, week = 5L, tag = "final", timestamp = T5,
         lineup_slot_id = c(QB = 0L, RB = 2L, WR = 4L, BE = 20L, IR = 21L)[lineup_slot],
         is_starter = !lineup_slot %in% c("BE", "IR"), is_ir = lineup_slot == "IR",
         eligible_slot_ids = unname(elig[position]))

points <- roster |>
  filter(!is.na(pts)) |>
  transmute(season = 2026L, week = 5L, tag = "final", timestamp = T5, player_id,
            stat_source_id = 0L, stat_split_type_id = 1L, fantasy_points = pts,
            pro_team_id = id(pro_team))
points <- bind_rows(points,                       # an older snapshot: must be ignored
  points |> mutate(timestamp = ts("2026-10-12 09:00"), fantasy_points = 99))

mu <- function(matchup_id, period, home, away, hp, ap, winner) tibble(
  season = 2026L, week = 5L, tag = "final", timestamp = T5, matchup_id,
  matchup_period_id = period, home_team_id = home, away_team_id = away,
  home_points = hp, away_points = ap, winner, playoff_tier_type = "NONE")

espn_db <- list(
  espn_rosters = select(roster, -pts),
  espn_players_points = points,
  espn_pro_teams = mutate(pro, season = 2026L),
  espn_pro_games = games,
  espn_roster_slots = tibble(season = 2026L, lineup_slot_id = c(0L, 2L, 4L, 20L, 21L),
                             lineup_slot = c("QB", "RB", "WR", "BE", "IR"),
                             count = c(1L, 1L, 1L, 3L, 1L)),
  espn_matchups = bind_rows(mu(1L, 5L, 1L, 2L, 31, 23, "HOME"),
                            mu(2L, 5L, 3L, 4L, 20, 20, "TIE"),
                            mu(3L, 6L, 1L, 3L, 0, 0, "UNDECIDED")),   # next week's schedule
  espn_player_stat_values = tibble(season = 2026L, week = 5L, tag = "final", timestamp = T5,
                                   player_id = 101L, stat_id = c(0L, 1L, 3L, 4L, 20L, 23L, 24L),
                                   value = c(31, 21, 325, 4, 1, 4, 9))
)
decision_db <- list(
  simulation_runs = tibble(run_id = c("W5pre", "W6"), season = 2026L, week = c(5L, 6L),
                           tag = c("preTNF", "preWaivers"),
                           created_at = ts(c("2026-10-07 10:05", "2026-10-14 10:05")),
                           espn_timestamp = ts(c("2026-10-07 10:00", "2026-10-14 10:00")),
                           ffa_timestamp = ts(c("2026-10-07 10:00", "2026-10-14 10:00"))),
  player_forecasts = tibble(run_id = "W5pre", week = 5L, ffa_id = c(11L, 13L, 21L),
                            sim_mean = c(15, 12, 18)),
  current_players = tibble(run_id = "W5pre", espn_id = c(101L, 103L, 201L), ffa_id = c(11L, 13L, 21L)),
  free_agents = tibble(run_id = character(), player_id = integer(), ffa_id = integer()),
  matchup_simulations = tibble(run_id = "W5pre", matchup_id = c(1L, 2L),
                               home_win_probability = c(0.4, 0.5), away_win_probability = c(0.6, 0.5))
)
src <- list(espn_db = espn_db, decision_db = decision_db)
run <- list(season = 2026L, week = 6L, espn_timestamp = ts("2026-10-14 10:00"),
            created_at = ts("2026-10-14 10:05"))

rc <- build_recap(src, run)
p  <- rc$players
m  <- rc$matchups
P  <- function(pid) filter(p, player_id == pid)

stopifnot(
  nrow(rc$weeks) == 1L, nrow(m) == 2L,                     # week 6 schedule ignored
  nrow(p) == 13L, !105L %in% p$player_id,                  # IR left out
  # final snapshot points, roster missing a row -> 0
  P(101L)$points == 10, P(102L)$points == 0,
  # bye starter: no game, no window
  P(102L)$no_game, is.na(P(102L)$window), !P(202L)$no_game,
  identical(P(101L)$window, "Qua"), identical(P(103L)$window, "MNF"),
  identical(P(103L)$nfl_team, "LAR"),
  identical(distinct(filter(p, !is.na(window)), window, window_order) |> arrange(window_order) |> pull(window),
            c("Qua", "Qui", "Dom 13h", "Dom 16h", "SNF", "MNF")),
  # hindsight optimal: bench RB 104 replaces the bye starter 102
  P(104L)$is_optimal, !P(102L)$is_optimal, P(101L)$is_optimal,
  # stat lines: only 101 has one
  identical(P(101L)$stat_line, "21/31 passes, 325 jds, 4 TD, 1 INT; 4 corridas, 9 jds"),
  is.na(P(103L)$stat_line),
  all(p$matchup_id[p$team_id %in% 1:2] == 1L)
)

m1 <- filter(m, matchup_id == 1L); m2 <- filter(m, matchup_id == 2L)
stopifnot(
  m1$home_bench_left == 20, m1$away_bench_left == 0, m1$home_optimal == 51,
  m1$lead_changes == 2L, m1$largest_lead == 13, m1$largest_lead_team_id == 2L,
  identical(m1$largest_lead_window, "Dom 13h"), m1$winner_max_deficit == 13,
  # pre-kickoff projection (final starters' sim_mean) + win probability
  m1$home_projected == 27, m1$away_projected == 18, m1$home_win_probability == 0.4,
  # tie
  identical(m2$winner, "TIE"), m2$lead_changes == 0L, m2$largest_lead == 7,
  m2$largest_lead_team_id == 3L, is.na(m2$winner_max_deficit),
  # no AI text yet
  is.na(m1$headline), is.na(rc$weeks$week_headline)
)

# trophies: best starter, best bench player, best two starters of one team
w <- rc$weeks
stopifnot(w$top_player_id == 103L, w$top_bench_id == 104L, w$best_duo_team_id == 1L,
          identical(w$best_duo_player_ids, "103,101"), w$best_duo_points == 31)

# window totals add up to each team's score
win_tot <- p |> filter(is_starter) |> summarise(pts = sum(points), .by = team_id) |> arrange(team_id)
stopifnot(identical(win_tot$pts, c(31, 23, 20, 20)))

# no stat table (old espn_db) -> every stat line NA, nothing else changes
src_old <- src; src_old$espn_db$espn_player_stat_values <- NULL
rc_old <- build_recap(src_old, run)
stopifnot(all(is.na(rc_old$players$stat_line)), identical(rc_old$matchups, rc$matchups))

# AI text joined from recap_db
src_ai <- src
src_ai$recap_db <- list(
  recap_week_texts = tibble(season = 2026L, week = 5L, week_headline = "Manchete",
                            week_intro = "Intro.", highlights = "a\nb", model = "claude-opus-5-5",
                            generated_at = ts("2026-10-14 11:00")),
  recap_matchup_texts = tibble(season = 2026L, week = 5L, matchup_id = c(1L, 2L),
                               headline = c("H1", "H2"), narrative = c("N1\n\nN1b", "N2"))
)
rc_ai <- build_recap(src_ai, run)
stopifnot(identical(rc_ai$weeks$week_headline, "Manchete"),
          identical(rc_ai$weeks$ai_model, "claude-opus-5-5"),
          identical(rc_ai$matchups$narrative, c("N1\n\nN1b", "N2")))

# no closed week -> typed empty marts
run_early <- modifyList(run, list(espn_timestamp = ts("2026-10-10 00:00")))
e <- build_recap(src, run_early)
stopifnot(all(sapply(e, nrow) == 0L), identical(names(e$matchups), names(rc$matchups)),
          identical(names(e$players), names(rc$players)), identical(names(e$weeks), names(rc$weeks)))

# --- write_recap(): AI text, with a fake request (no network) ---------------------
source("./R/web/recap_ai.R")

src$espn_db$espn_teams <- tibble(season = 2026L, team_id = 1:4, team_name = paste("Time", 1:4),
                                 owners = "Fulano de Tal")          # must never reach the API
answer <- function(ids = c(1L, 2L), stop_reason = "end_turn") {
  ans <- list(week_headline = "Rodada quente", week_intro = "Intro.", highlights = list("um", "dois"),
              matchups = lapply(ids, \(i) list(matchup_id = i, headline = paste0("H", i),
                                               narrative = "P1\n\nP2")))
  list(stop_reason = stop_reason, model = "claude-opus-5-5",
       usage = list(input_tokens = 100L, output_tokens = 50L),
       content = list(list(type = "thinking", thinking = ""),
                      list(type = "text", text = as.character(toJSON(ans, auto_unbox = TRUE)))))
}
calls <- new.env(); calls$n <- 0L
fake <- function(resp) function(body, key) { calls$n <- calls$n + 1L; calls$body <- body; resp }
quiet_warn <- function(expr) {   # -> the warning message, or NULL
  msg <- NULL
  withCallingHandlers(expr, warning = function(w) { msg <<- conditionMessage(w); invokeRestart("muffleWarning") })
  msg
}
tmp <- tempfile(fileext = ".rds")
wr  <- function(...) suppressMessages(write_recap(src = src, key = "k", db_file = tmp, ...))

stopifnot(identical(wr(request = fake(answer())), 5L), calls$n == 1L, file.exists(tmp))
body <- fromJSON(calls$body, simplifyVector = FALSE)
stopifnot(
  identical(body$model, "claude-opus-5-5"), identical(body$fallbacks, "default"),
  identical(unlist(body$output_config$format$schema$required),
            c("week_headline", "week_intro", "highlights", "matchups")),
  grepl("<dados_da_rodada>", body$messages[[1]]$content, fixed = TRUE),
  grepl("Time 1", calls$body, fixed = TRUE), !grepl("Fulano", calls$body, fixed = TRUE),
  grepl("21/31 passes, 325 jds", calls$body, fixed = TRUE)
)
saved <- readRDS(tmp)
stopifnot(nrow(saved$recap_week_texts) == 1L, identical(saved$recap_week_texts$highlights, "um\ndois"),
          identical(saved$recap_matchup_texts$narrative, c("P1\n\nP2", "P1\n\nP2")))
# the bundle joins it
src_db <- src; src_db$recap_db <- saved
stopifnot(identical(build_recap(src_db, run)$matchups$headline, c("H1", "H2")))

# same facts + prompt + model -> no call; force -> call
stopifnot(identical(wr(request = fake(answer())), integer()), calls$n == 1L)
stopifnot(identical(wr(request = fake(answer()), force = TRUE), 5L), calls$n == 2L)

# failures: warning, nothing saved, no error
unlink(tmp)
stopifnot(
  grepl("refusal", quiet_warn(wr(request = fake(answer(stop_reason = "refusal"))))),
  grepl("max_tokens", quiet_warn(wr(request = fake(answer(stop_reason = "max_tokens"))))),
  grepl("matchup ids", quiet_warn(wr(request = fake(answer(ids = 1L))))),
  grepl("HTTP 529", quiet_warn(wr(request = function(body, key) stop("HTTP 529 Overloaded")))),
  !file.exists(tmp)
)
# no key and no claude CLI on PATH -> message only, no error
stopifnot(identical(withr::with_envvar(c(PATH = ""), suppressMessages(
  write_recap(src = src, key = "", db_file = tmp))), integer()), !file.exists(tmp))

# claude CLI result (claude -p --output-format json --json-schema) -> API shape
ans <- fromJSON(answer()$content[[2]]$text, simplifyVector = FALSE)
cli <- as.character(toJSON(list(
  type = "result", subtype = "success", is_error = FALSE, stop_reason = "tool_use",
  result = "...", structured_output = ans,
  usage = list(input_tokens = 2L, cache_creation_input_tokens = 900L,
               cache_read_input_tokens = 100L, output_tokens = 50L),
  modelUsage = list(`claude-opus-5-5` = list(outputTokens = 50L))), auto_unbox = TRUE))
out <- .recap_parse(.recap_cli_resp(cli), c(1L, 2L), 1L)
stopifnot(identical(out$week$model, "claude-opus-5-5"), out$week$input_tokens == 1002L,
          identical(out$week$highlights, "um\ndois"), identical(out$matchups$headline, c("H1", "H2")))
err <- tryCatch(.recap_cli_resp('{"is_error":true,"subtype":"success","result":"Usage limit reached"}'),
                error = conditionMessage)
stopifnot(grepl("Usage limit reached", err))

cat("PASS test_recap.R\n")
