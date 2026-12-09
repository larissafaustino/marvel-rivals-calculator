import { z } from 'zod';

const LoginSchema = z.object({
    username: z.string().trim().toLowerCase(),
    password: z.string(),
});

export default defineEventHandler(async (event) => {
    const body = await readValidatedBody(event, LoginSchema.safeParse);
    if (!body.success)
        throw createError({ statusCode: 400, statusMessage: 'Invalid data' });

    const row = await useDb(event)
        .prepare('SELECT id, username, display_name AS displayName, password_hash AS hash, password_salt AS salt FROM players WHERE username = ?')
        .bind(body.data.username)
        .first<{ id: number, username: string, displayName: string, hash: string, salt: string }>();

    if (!row || !await verifyPassword(body.data.password, row.hash, row.salt))
        throw createError({ statusCode: 401, statusMessage: 'Wrong username or password' });

    await createSession(event, row.id);

    return { id: row.id, username: row.username, displayName: row.displayName };
});
