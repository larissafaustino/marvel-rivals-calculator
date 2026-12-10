-- Every game mode of the game, not only Quick Match, Competitive and "Arcade".
-- SQLite can't change a CHECK constraint, so the table is rebuilt; the allowed modes
-- are now validated by the API (GAME_MODES in shared/groupStats.ts).

CREATE TABLE hero_stats_new (
    player_id      INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    hero_id        TEXT    NOT NULL,
    season         TEXT    NOT NULL,                  -- SEASONS[].number
    mode           TEXT    NOT NULL,
    seconds_played INTEGER NOT NULL DEFAULT 0,
    matches        INTEGER NOT NULL DEFAULT 0,
    wins           INTEGER NOT NULL DEFAULT 0,
    mvps           INTEGER NOT NULL DEFAULT 0,
    svps           INTEGER NOT NULL DEFAULT 0,
    kos            INTEGER NOT NULL DEFAULT 0,
    deaths         INTEGER NOT NULL DEFAULT 0,
    assists        INTEGER NOT NULL DEFAULT 0,
    final_hits     INTEGER NOT NULL DEFAULT 0,
    damage         INTEGER NOT NULL DEFAULT 0,
    damage_blocked INTEGER NOT NULL DEFAULT 0,
    healing        INTEGER NOT NULL DEFAULT 0,
    updated_by     INTEGER REFERENCES players(id) ON DELETE SET NULL,
    updated_at     INTEGER NOT NULL DEFAULT (unixepoch()),
    PRIMARY KEY (player_id, hero_id, season, mode)
);

-- "arcade" grouped every other mode and has no equivalent anymore
INSERT INTO hero_stats_new SELECT * FROM hero_stats WHERE mode <> 'arcade';

DROP TABLE hero_stats;
ALTER TABLE hero_stats_new RENAME TO hero_stats;

CREATE INDEX hero_stats_ranking ON hero_stats(hero_id, season, mode);
