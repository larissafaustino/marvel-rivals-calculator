import { STAT_FIELDS } from '#shared/groupStats';

/** "seconds_played AS secondsPlayed, matches AS matches, ..." optionally prefixed by a table alias. */
export function statColumnsSelect(alias = '') {
    const prefix = alias ? `${alias}.` : '';
    return STAT_FIELDS.map(f => `${prefix}${f.column} AS ${f.key}`).join(', ');
}

/** "SUM(seconds_played) AS secondsPlayed, ..." */
export function statColumnsSum(alias = '') {
    const prefix = alias ? `${alias}.` : '';
    return STAT_FIELDS.map(f => `COALESCE(SUM(${prefix}${f.column}), 0) AS ${f.key}`).join(', ');
}

export async function findPlayerByUsername(event: Parameters<typeof useDb>[0], username: string) {
    const player = await useDb(event)
        .prepare('SELECT id, username, display_name AS displayName FROM players WHERE username = ?')
        .bind(username.toLowerCase())
        .first<{ id: number, username: string, displayName: string }>();

    if (!player)
        throw createError({ statusCode: 404, statusMessage: 'Player not found' });

    return player;
}
