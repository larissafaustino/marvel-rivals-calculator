import { z } from 'zod';

/** Same logical keys the site keeps in localStorage, e.g. "hero_luna-snow" or "cosmetics_owned_groot". */
const KeySchema = z.string().regex(/^[\w.:-]{1,120}$/);
/** The biggest values (cosmetics lists) are a few KB; this only stops abuse. */
const ValueSchema = z.string().max(512 * 1024);

const BodySchema = z.object({
    set: z.record(KeySchema, ValueSchema).default({}),
    remove: z.array(KeySchema).max(1000).default([]),
}).refine(body => Object.keys(body.set).length <= 1000);

/** Saves changed values of the player's site data and removes deleted ones. */
export default defineEventHandler(async (event) => {
    const player = await requirePlayer(event);

    const body = await readValidatedBody(event, BodySchema.safeParse);
    if (!body.success)
        throw createError({ statusCode: 400, statusMessage: 'Invalid data' });

    const db = useDb(event);
    const now = Math.floor(Date.now() / 1000);

    const statements = [
        ...Object.entries(body.data.set).map(([key, value]) => db.prepare(`
            INSERT INTO player_data (player_id, key, value, updated_at) VALUES (?, ?, ?, ?)
            ON CONFLICT (player_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        `).bind(player.id, key, value, now)),
        ...body.data.remove.map(key => db
            .prepare('DELETE FROM player_data WHERE player_id = ? AND key = ?')
            .bind(player.id, key)),
    ];

    // D1 batches are limited, send big uploads (first sync) in chunks
    for (let i = 0; i < statements.length; i += 100)
        await db.batch(statements.slice(i, i + 100));

    return { updatedAt: now };
});
