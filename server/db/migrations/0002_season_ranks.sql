-- Highest competitive rank of each player in each season (one rank for all heroes).
-- `rank` is the position in COMPETITIVE_RANKS (shared/groupStats.ts), starting at 1.
CREATE TABLE season_ranks (
    player_id  INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    season     TEXT    NOT NULL,
    rank       INTEGER NOT NULL,
    updated_by INTEGER REFERENCES players(id) ON DELETE SET NULL,
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    PRIMARY KEY (player_id, season)
);
