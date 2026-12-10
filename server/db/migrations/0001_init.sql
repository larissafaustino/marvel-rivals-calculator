-- Players of the group: each friend has one login.
CREATE TABLE players (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    NOT NULL UNIQUE,            -- lowercase, used in URLs
    display_name  TEXT    NOT NULL,
    password_hash TEXT    NOT NULL,                   -- PBKDF2-SHA256, base64
    password_salt TEXT    NOT NULL,                   -- base64
    created_at    INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Login sessions. The cookie carries the raw token, only its SHA-256 is stored.
CREATE TABLE sessions (
    token_hash TEXT    PRIMARY KEY,
    player_id  INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_player ON sessions(player_id);

-- Hero performance, one row per player + hero + season + game mode.
CREATE TABLE hero_stats (
    player_id      INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    hero_id        TEXT    NOT NULL,
    season         TEXT    NOT NULL,                  -- SEASONS[].number ('0', '1', ...)
    mode           TEXT    NOT NULL CHECK (mode IN ('quick', 'competitive', 'arcade')),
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
CREATE INDEX hero_stats_ranking ON hero_stats(hero_id, season, mode);

-- The site's existing per-account data (proficiency, achievements, costumes...),
-- stored as the same JSON strings the browser keeps in localStorage.
CREATE TABLE player_data (
    player_id  INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    key        TEXT    NOT NULL,
    value      TEXT    NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    PRIMARY KEY (player_id, key)
);
