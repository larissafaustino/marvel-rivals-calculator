import { z } from 'zod';
import { COMPETITIVE_RANKS, isStatSeason } from '#shared/groupStats';

const BodySchema = z.object({
    // season number -> position in COMPETITIVE_RANKS (1..n), 0 removes it
    ranks: z.record(z.string().refine(isStatSeason), z.number().int().min(0).max(COMPETITIVE_RANKS.length)),
});

/** Saves the competitive rank of a player in one or more seasons. */
export default defineEventHandler(async (event) => {
    const editor = await requirePlayer(event);
    const player = await findPlayerByUsername(event, getRouterParam(event, 'username') ?? '');

    const body = await readValidatedBody(event, BodySchema.safeParse);
    if (!body.success)
        throw createError({ statusCode: 400, statusMessage: 'Invalid data' });

    const db = useDb(event);
    const statements = Object.entries(body.data.ranks).map(([season, rank]) => rank
        ? db.prepare(`
            INSERT INTO season_ranks (player_id, season, rank, updated_by, updated_at) VALUES (?, ?, ?, ?, unixepoch())
            ON CONFLICT (player_id, season) DO UPDATE SET
                rank = excluded.rank, updated_by = excluded.updated_by, updated_at = excluded.updated_at
        `).bind(player.id, season, rank, editor.id)
        : db.prepare('DELETE FROM season_ranks WHERE player_id = ? AND season = ?').bind(player.id, season));

    if (statements.length)
        await db.batch(statements);

    return { ok: true };
});
