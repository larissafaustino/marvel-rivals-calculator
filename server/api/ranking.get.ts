import { GAME_MODES, isStatSeason } from '#shared/groupStats';

/**
 * Stats summed per hero and player, for the hero rankings and the group totals.
 * Query: season ('all' or a season number) and mode ('all' or a game mode).
 */
export default defineEventHandler(async (event) => {
    const { season = 'all', mode = 'all' } = getQuery(event) as Record<string, string>;

    const where: string[] = [];
    const params: string[] = [];

    if (season != 'all') {
        if (!isStatSeason(season))
            throw createError({ statusCode: 400, statusMessage: 'Invalid data' });
        where.push('s.season = ?');
        params.push(season);
    }
    if (mode != 'all') {
        if (!(GAME_MODES as readonly string[]).includes(mode))
            throw createError({ statusCode: 400, statusMessage: 'Invalid data' });
        where.push('s.mode = ?');
        params.push(mode);
    }

    const { results } = await useDb(event).prepare(`
        SELECT s.hero_id AS heroId, p.username, p.display_name AS displayName, ${statColumnsSum('s')},
               COALESCE(r.rank, 0) AS rank
        FROM hero_stats s
        JOIN players p ON p.id = s.player_id
        -- rank of the chosen season, or the highest rank of all seasons
        LEFT JOIN (
            SELECT player_id, MAX(rank) AS rank FROM season_ranks
            ${season != 'all' ? 'WHERE season = ?' : ''}
            GROUP BY player_id
        ) r ON r.player_id = p.id
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        GROUP BY s.hero_id, p.id
    `).bind(...(season != 'all' ? [season] : []), ...params).all();

    return results;
});
