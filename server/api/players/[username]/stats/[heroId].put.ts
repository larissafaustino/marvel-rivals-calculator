import { z } from 'zod';
import { GAME_MODES, STAT_FIELDS, isEmptyStats, isStatSeason, validateStats, type StatKey, type StatValues } from '#shared/groupStats';

const statNumber = z.number().int().min(0).max(2_000_000_000);

const BodySchema = z.object({
    rows: z.array(z.object({
        season: z.string().refine(isStatSeason),
        mode: z.enum(GAME_MODES),
        ...Object.fromEntries(STAT_FIELDS.map(f => [f.key, statNumber])) as Record<StatKey, typeof statNumber>,
    })).max(200),
});

/**
 * Saves the stats of one hero of a player (any logged in player can edit any profile;
 * the page asks for confirmation when it isn't her own). Rows with only zeros are removed.
 */
export default defineEventHandler(async (event) => {
    const editor = await requirePlayer(event);
    const player = await findPlayerByUsername(event, getRouterParam(event, 'username') ?? '');

    const heroId = getRouterParam(event, 'heroId') ?? '';
    if (!/^[a-z0-9_-]{1,80}$/.test(heroId))
        throw createError({ statusCode: 400, statusMessage: 'Invalid hero' });

    const body = await readValidatedBody(event, BodySchema.safeParse);
    if (!body.success)
        throw createError({ statusCode: 400, statusMessage: 'Invalid data' });

    for (const row of body.data.rows) {
        const problem = validateStats(row as StatValues)[0];
        if (problem)
            throw createError({ statusCode: 400, statusMessage: problem });
    }

    const db = useDb(event);
    const columns = STAT_FIELDS.map(f => f.column);
    const upsert = `
        INSERT INTO hero_stats (player_id, hero_id, season, mode, ${columns.join(', ')}, updated_by, updated_at)
        VALUES (?, ?, ?, ?, ${columns.map(() => '?').join(', ')}, ?, unixepoch())
        ON CONFLICT (player_id, hero_id, season, mode) DO UPDATE SET
            ${columns.map(c => `${c} = excluded.${c}`).join(', ')},
            updated_by = excluded.updated_by,
            updated_at = excluded.updated_at
    `;

    const statements = body.data.rows.map((row) => {
        if (isEmptyStats(row as StatValues))
            return db.prepare('DELETE FROM hero_stats WHERE player_id = ? AND hero_id = ? AND season = ? AND mode = ?')
                .bind(player.id, heroId, row.season, row.mode);

        return db.prepare(upsert).bind(
            player.id, heroId, row.season, row.mode,
            ...STAT_FIELDS.map(f => (row as StatValues)[f.key]),
            editor.id,
        );
    });

    if (statements.length)
        await db.batch(statements);

    return { ok: true };
});
