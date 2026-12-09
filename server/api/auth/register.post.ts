import { z } from 'zod';

const RESERVED_USERNAMES = ['heroes', 'stats', 'ranking', 'me'];

const RegisterSchema = z.object({
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{3,24}$/)
        // used by pages under /group/
        .refine(name => !RESERVED_USERNAMES.includes(name)),
    displayName: z.string().trim().min(1).max(40),
    password: z.string().min(6).max(200),
    inviteCode: z.string().trim(),
});

export default defineEventHandler(async (event) => {
    const body = await readValidatedBody(event, RegisterSchema.safeParse);
    if (!body.success)
        throw createError({ statusCode: 400, statusMessage: 'Invalid data' });

    const { username, displayName, password, inviteCode } = body.data;

    const expectedCode = useCloudflareEnv(event).INVITE_CODE;
    if (!expectedCode || inviteCode !== expectedCode)
        throw createError({ statusCode: 403, statusMessage: 'Invalid invite code' });

    const db = useDb(event);
    if (await db.prepare('SELECT 1 FROM players WHERE username = ?').bind(username).first())
        throw createError({ statusCode: 409, statusMessage: 'Username already taken' });

    const { hash, salt } = await hashPassword(password);
    const result = await db
        .prepare('INSERT INTO players (username, display_name, password_hash, password_salt) VALUES (?, ?, ?, ?)')
        .bind(username, displayName, hash, salt)
        .run();

    const id = result.meta.last_row_id;
    await createSession(event, id);

    return { id, username, displayName };
});
