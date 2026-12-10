import { z } from 'zod';

const BodySchema = z.object({
    // the in-game UID is numeric; empty removes it
    gameUid: z.string().trim().regex(/^\d{0,20}$/),
});

/** Saves the in-game UID of a player (used to fetch their stats from the game). */
export default defineEventHandler(async (event) => {
    await requirePlayer(event);
    const player = await findPlayerByUsername(event, getRouterParam(event, 'username') ?? '');

    const body = await readValidatedBody(event, BodySchema.safeParse);
    if (!body.success)
        throw createError({ statusCode: 400, statusMessage: 'Invalid UID' });

    await useDb(event)
        .prepare('UPDATE players SET game_uid = ? WHERE id = ?')
        .bind(body.data.gameUid || null, player.id)
        .run();

    return { ok: true };
});
