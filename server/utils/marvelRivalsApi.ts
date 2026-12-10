import type { H3Event } from 'h3';
import type { GameMode, StatValues } from '#shared/groupStats';

/**
 * Client of MarvelRivalsAPI.com (community API, not official): https://docs.marvelrivalsapi.com
 * Only works for players whose career profile is public in the game.
 *
 * Some details are not documented and were guessed; they are isolated here so they are
 * easy to fix after testing with `npx tsx scripts/test-marvel-api.ts <uid>`:
 *   - apiSeason(): how the API numbers seasons;
 *   - UPDATE_PATH: the "Update player" endpoint;
 *   - parsePlayTime(): the unit of play_time.
 */

const BASE_URL = 'https://marvelrivalsapi.com/api/v1';
const PLAYER_PATH = (uid: string) => `/player/${encodeURIComponent(uid)}`;
const UPDATE_PATH = (uid: string) => `/player/${encodeURIComponent(uid)}/update`;

/** Our season value ("11", "11.5") -> the API's `season` query parameter. */
export function apiSeason(season: string) {
    return season;
}

/** Hero stats as the API returns them inside heroes_ranked / heroes_unranked. */
export interface ApiHeroStats {
    hero_id?: number | string
    hero_name?: string
    matches?: number | string
    wins?: number | string
    mvp?: number | string
    svp?: number | string
    kills?: number | string
    deaths?: number | string
    assists?: number | string
    play_time?: number | string
    damage?: number | string
    heal?: number | string
    damage_taken?: number | string
}

export interface ApiPlayer {
    isPrivate?: boolean
    player?: { name?: string, uid?: number | string, isPrivate?: boolean }
    heroes_ranked?: ApiHeroStats[]
    heroes_unranked?: ApiHeroStats[]
}

/** Which list of the API fills which of our game modes. */
export const API_MODE_LISTS: { list: 'heroes_ranked' | 'heroes_unranked', mode: GameMode }[] = [
    { list: 'heroes_ranked', mode: 'competitive' },
    // the API doesn't split unranked modes: Quick Match gets all of them (events included)
    { list: 'heroes_unranked', mode: 'quick' },
];

/**
 * Columns filled by the API; final_hits doesn't exist there and is kept as typed.
 * The API's damage_taken is the game's "Damage Blocked".
 */
export const API_STAT_KEYS = ['secondsPlayed', 'matches', 'wins', 'mvps', 'svps', 'kos', 'deaths', 'assists', 'damage', 'healing', 'damageBlocked'] as const;
export type ApiStatKey = typeof API_STAT_KEYS[number];

export function useMarvelRivalsApiKey(event: H3Event) {
    const key = useCloudflareEnv(event).MARVEL_RIVALS_API_KEY
        ?? (globalThis as any).process?.env?.MARVEL_RIVALS_API_KEY;
    if (!key)
        throw createError({ statusCode: 503, statusMessage: 'MarvelRivalsAPI key is not configured' });

    return key as string;
}

async function apiGet<T>(key: string, path: string, query?: Record<string, string>) {
    return await $fetch<T>(BASE_URL + path, {
        headers: { 'x-api-key': key },
        query,
        timeout: 20_000,
    });
}

/** Asks the API to refresh the player from the game. Failures are ignored (data may just be older). */
export async function requestPlayerUpdate(key: string, uid: string) {
    try {
        await apiGet(key, UPDATE_PATH(uid));
        return true;
    }
    catch {
        return false;
    }
}

export async function fetchPlayer(key: string, uid: string, season: string) {
    try {
        return await apiGet<ApiPlayer>(key, PLAYER_PATH(uid), { season: apiSeason(season) });
    }
    catch (e: any) {
        const status = e?.response?.status ?? e?.statusCode;
        if (status == 404)
            throw createError({ statusCode: 404, statusMessage: 'Player not found in MarvelRivalsAPI' });
        if (status == 401 || status == 403)
            throw createError({ statusCode: 502, statusMessage: 'MarvelRivalsAPI refused the key' });
        if (status == 429)
            throw createError({ statusCode: 429, statusMessage: 'MarvelRivalsAPI rate limit reached, try again later' });

        throw createError({ statusCode: 502, statusMessage: 'MarvelRivalsAPI is unavailable' });
    }
}

/* values */

function toInt(value: unknown) {
    const n = typeof value == 'string' ? Number(value.replace(/,/g, '')) : Number(value ?? 0);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** play_time may come as seconds or as text like "12h 3m 4s". */
export function parsePlayTime(value: unknown) {
    if (typeof value == 'string' && /[hms]/i.test(value)) {
        const part = (unit: string) => Number(value.match(new RegExp(`([\\d.]+)\\s*${unit}`, 'i'))?.[1] ?? 0);
        return Math.round(part('h') * 3600 + part('m') * 60 + part('s'));
    }
    return toInt(value);
}

export function apiHeroToStats(hero: ApiHeroStats): Pick<StatValues, ApiStatKey> {
    const stats = {
        secondsPlayed: parsePlayTime(hero.play_time),
        matches: toInt(hero.matches),
        wins: toInt(hero.wins),
        mvps: toInt(hero.mvp),
        svps: toInt(hero.svp),
        kos: toInt(hero.kills),
        deaths: toInt(hero.deaths),
        assists: toInt(hero.assists),
        damage: toInt(hero.damage),
        healing: toInt(hero.heal),
        damageBlocked: toInt(hero.damage_taken),
    };
    // keep the rows valid for validateStats()
    stats.wins = Math.min(stats.wins, stats.matches);
    stats.svps = Math.min(stats.svps, stats.matches - Math.min(stats.mvps, stats.matches));
    stats.mvps = Math.min(stats.mvps, stats.matches);
    return stats;
}
