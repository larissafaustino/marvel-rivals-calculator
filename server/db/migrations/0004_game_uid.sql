-- In-game UID of each player, used to fetch their hero stats from MarvelRivalsAPI.com.
ALTER TABLE players ADD COLUMN game_uid TEXT;
-- Last time their stats were fetched from the API (unix seconds), to limit how often it happens.
ALTER TABLE players ADD COLUMN game_synced_at INTEGER;
