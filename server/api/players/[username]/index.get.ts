/** A player, every stats row they have (all heroes, seasons and modes) and their rank in each season. */
export default defineEventHandler(async (event) => {
    const player = await findPlayerByUsername(event, getRouterParam(event, 'username') ?? '');
    const db = useDb(event);

    const [stats, ranks, game] = await Promise.all([
        db.prepare(`
            SELECT s.hero_id AS heroId, s.season, s.mode, ${statColumnsSelect('s')},
                   u.display_name AS updatedBy, s.updated_at AS updatedAt
            FROM hero_stats s
            LEFT JOIN players u ON u.id = s.updated_by
            WHERE s.player_id = ?
        `).bind(player.id).all(),
        db.prepare('SELECT season, rank FROM season_ranks WHERE player_id = ?').bind(player.id).all(),
        db.prepare('SELECT game_uid AS gameUid, game_synced_at AS syncedAt FROM players WHERE id = ?')
            .bind(player.id).first<{ gameUid: string | null, syncedAt: number | null }>(),
    ]);

    return {
        player: {
            username: player.username,
            displayName: player.displayName,
            gameUid: game?.gameUid ?? null,
            gameSyncedAt: game?.syncedAt ?? null,
        },
        stats: stats.results,
        ranks: ranks.results,
    };
});
