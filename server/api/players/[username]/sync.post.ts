import { z } from 'zod';
import { isStatSeason } from '#shared/groupStats';
import { HERO_IDS, heroIdFromApiName } from '#shared/heroIds';
import type { ApiStatKey } from '../../../utils/marvelRivalsApi';

/** Minimum time between two refresh requests of the same player (the API has a rate limit). */
const COOLDOWN_SECONDS = 30 * 60;

const BodySchema = z.object({
    season: z.string().refine(isStatSeason),
});

const API_COLUMNS: Record<ApiStatKey, string> = {
    secondsPlayed: 'seconds_played',
    matches: 'matches',
    wins: 'wins',
    mvps: 'mvps',
    svps: 'svps',
    kos: 'kos',
    deaths: 'deaths',
    assists: 'assists',
    damage: 'damage',
    healing: 'healing',
    damageBlocked: 'damage_blocked',
};

/**
 * Fetches the hero stats of a player from MarvelRivalsAPI.com and saves them in one season
 * (ranked -> Competitive, unranked -> Quick Match). Final Hits isn't in the API,
 * so whatever was typed there is kept.
 */
export default defineEventHandler(async (event) => {
    const editor = await requirePlayer(event);
    const player = await findPlayerByUsername(event, getRouterParam(event, 'username') ?? '');

    const body = await readValidatedBody(event, BodySchema.safeParse);
    if (!body.success)
        throw createError({ statusCode: 400, statusMessage: 'Invalid season' });
    const { season } = body.data;

    const db = useDb(event);
    const info = await db
        .prepare('SELECT game_uid AS gameUid, game_synced_at AS syncedAt FROM players WHERE id = ?')
        .bind(player.id)
        .first<{ gameUid: string | null, syncedAt: number | null }>();

    if (!info?.gameUid)
        throw createError({ statusCode: 400, statusMessage: 'This player has no game UID yet' });

    const now = Math.floor(Date.now() / 1000);
    const key = useMarvelRivalsApiKey(event);

    // asks the API to read the game again only once in a while; other seasons can still be fetched
    const refresh = (info.syncedAt ?? 0) + COOLDOWN_SECONDS <= now;
    if (refresh)
        await requestPlayerUpdate(key, info.gameUid);

    const data = await fetchPlayer(key, info.gameUid, season);

    if (data.isPrivate || data.player?.isPrivate)
        throw createError({ statusCode: 403, statusMessage: 'This career profile is private in the game' });

    const keys = Object.keys(API_COLUMNS) as ApiStatKey[];
    const columns = keys.map(k => API_COLUMNS[k]);
    const upsert = `
        INSERT INTO hero_stats (player_id, hero_id, season, mode, ${columns.join(', ')}, updated_by, updated_at)
        VALUES (?, ?, ?, ?, ${columns.map(() => '?').join(', ')}, ?, unixepoch())
        ON CONFLICT (player_id, hero_id, season, mode) DO UPDATE SET
            ${columns.map(c => `${c} = excluded.${c}`).join(', ')},
            updated_by = excluded.updated_by,
            updated_at = excluded.updated_at
    `;

    const statements = [];
    const unknownHeroes = new Set<string>();
    let heroes = 0;

    for (const { list, mode } of API_MODE_LISTS) {
        for (const hero of data[list] ?? []) {
            if (!hero || typeof hero != 'object' || !hero.hero_name)
                continue;

            const heroId = heroIdFromApiName(hero.hero_name);
            if (!(HERO_IDS as readonly string[]).includes(heroId)) {
                unknownHeroes.add(hero.hero_name);
                continue;
            }

            const stats = apiHeroToStats(hero);
            if (!stats.matches && !stats.secondsPlayed)
                continue;

            statements.push(db.prepare(upsert).bind(
                player.id, heroId, season, mode,
                ...keys.map(k => stats[k]),
                editor.id,
            ));
            heroes++;
        }
    }

    if (refresh)
        statements.push(db.prepare('UPDATE players SET game_synced_at = ? WHERE id = ?').bind(now, player.id));
    if (statements.length)
        await db.batch(statements);

    return { ok: true, heroes, unknownHeroes: [...unknownHeroes] };
});
