import type { H3Event } from 'h3';

/**
 * Minimal typing of the Cloudflare D1 API used by the server routes
 * (avoids pulling @cloudflare/workers-types just for these few methods).
 */
export interface D1Result<T = Record<string, unknown>> {
    results: T[]
    meta: { changes: number, last_row_id: number }
}
export interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement
    first<T = Record<string, unknown>>(): Promise<T | null>
    all<T = Record<string, unknown>>(): Promise<D1Result<T>>
    run(): Promise<D1Result>
}
export interface D1Database {
    prepare(query: string): D1PreparedStatement
    batch(statements: D1PreparedStatement[]): Promise<D1Result[]>
}

interface CloudflareEnv {
    DB?: D1Database
    INVITE_CODE?: string
    /** Key of MarvelRivalsAPI.com (secret: .dev.vars locally, Cloudflare Pages secret in production). */
    MARVEL_RIVALS_API_KEY?: string
}

/** Bindings and secrets of the Cloudflare environment (wrangler.toml / .dev.vars locally). */
export function useCloudflareEnv(event: H3Event): CloudflareEnv {
    return (event.context as any).cloudflare?.env ?? {};
}

export function useDb(event: H3Event): D1Database {
    const db = useCloudflareEnv(event).DB;
    if (!db)
        throw createError({ statusCode: 503, statusMessage: 'Database unavailable' });

    return db;
}
