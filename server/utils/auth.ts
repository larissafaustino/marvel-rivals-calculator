import type { H3Event } from 'h3';

export const SESSION_COOKIE = 'mrc_session';
const SESSION_DAYS = 30;
/** Sessions are extended when fewer than this many days are left. */
const SESSION_RENEW_DAYS = 15;
/** Cloudflare Workers caps PBKDF2 at 100k iterations. */
const PBKDF2_ITERATIONS = 100_000;

export interface PublicPlayer {
    id: number
    username: string
    displayName: string
}

function toBase64(bytes: ArrayBuffer | Uint8Array) {
    return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
function fromBase64(text: string) {
    return Uint8Array.from(atob(text), c => c.charCodeAt(0));
}
function toHex(bytes: ArrayBuffer) {
    return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string, salt?: Uint8Array) {
    salt ??= crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
        key,
        256,
    );
    return { hash: toBase64(bits), salt: toBase64(salt) };
}

export async function verifyPassword(password: string, hash: string, salt: string) {
    const attempt = await hashPassword(password, fromBase64(salt));
    // constant-time comparison
    let diff = attempt.hash.length ^ hash.length;
    for (let i = 0; i < Math.min(attempt.hash.length, hash.length); i++)
        diff |= attempt.hash.charCodeAt(i) ^ hash.charCodeAt(i);

    return diff === 0;
}

async function hashToken(token: string) {
    return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
}

function setSessionCookie(event: H3Event, token: string, expiresAt: number) {
    setCookie(event, SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: !import.meta.dev,
        path: '/',
        expires: new Date(expiresAt * 1000),
    });
}

export async function createSession(event: H3Event, playerId: number) {
    const token = toHex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;

    await useDb(event)
        .prepare('INSERT INTO sessions (token_hash, player_id, expires_at) VALUES (?, ?, ?)')
        .bind(await hashToken(token), playerId, expiresAt)
        .run();

    setSessionCookie(event, token, expiresAt);
}

export async function destroySession(event: H3Event) {
    const token = getCookie(event, SESSION_COOKIE);
    if (token)
        await useDb(event).prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashToken(token)).run();

    deleteCookie(event, SESSION_COOKIE, { path: '/' });
}

/** The logged in player, or null. Renews the session when it is getting old. */
export async function getPlayer(event: H3Event): Promise<PublicPlayer | null> {
    if (event.context.player !== undefined)
        return event.context.player;

    const token = getCookie(event, SESSION_COOKIE);
    let player: PublicPlayer | null = null;

    if (token) {
        const db = useDb(event);
        const tokenHash = await hashToken(token);
        const now = Math.floor(Date.now() / 1000);

        const row = await db.prepare(`
            SELECT p.id, p.username, p.display_name AS displayName, s.expires_at AS expiresAt
            FROM sessions s JOIN players p ON p.id = s.player_id
            WHERE s.token_hash = ? AND s.expires_at > ?
        `).bind(tokenHash, now).first<PublicPlayer & { expiresAt: number }>();

        if (row) {
            player = { id: row.id, username: row.username, displayName: row.displayName };

            if (row.expiresAt - now < SESSION_RENEW_DAYS * 86400) {
                const expiresAt = now + SESSION_DAYS * 86400;
                await db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').bind(expiresAt, tokenHash).run();
                setSessionCookie(event, token, expiresAt);
            }
        }
        else {
            deleteCookie(event, SESSION_COOKIE, { path: '/' });
        }
    }

    event.context.player = player;
    return player;
}

export async function requirePlayer(event: H3Event): Promise<PublicPlayer> {
    const player = await getPlayer(event);
    if (!player)
        throw createError({ statusCode: 401, statusMessage: 'Not logged in' });

    return player;
}

declare module 'h3' {
    interface H3EventContext {
        /** Cached result of getPlayer() for the current request. */
        player?: PublicPlayer | null
    }
}
