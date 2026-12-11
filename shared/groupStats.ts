/**
 * Hero performance stats of the group, shared by the API (server/) and the pages (app/).
 * One row per player + hero + season + game mode.
 */

/** Stored in hero_stats.mode: never rename a value, only add new ones. */
export const GAME_MODES = [
    'quick',
    'competitive',
    'giant_brain',
    'conquest',
    'doom_match',
    'tournament',
    'clone_rumble',
    'conquest_annihilation',
    'free_fight',
    'annihilation',
    'bounty_annihilation',
    'chrono_annihilation',
] as const;
export type GameMode = typeof GAME_MODES[number];

export const GAME_MODE_LABELS: Record<GameMode, string> = {
    quick: 'Quick Match',
    competitive: 'Competitive',
    giant_brain: 'Giant Brain',
    conquest: 'Conquest',
    doom_match: 'Doom Match',
    tournament: 'Tournaments',
    clone_rumble: 'Clone Rumble',
    conquest_annihilation: 'Conquest (Annihilation)',
    free_fight: 'Free Fight',
    annihilation: '18v18 Annihilation',
    bounty_annihilation: 'Bounty Annihilation - 18v18',
    chrono_annihilation: 'Chrono Annihilation - 18v18',
};

/** Modes always shown in the stats editor; the others are added when needed. */
export const MAIN_GAME_MODES: GameMode[] = ['quick', 'competitive'];

export const STAT_FIELDS = [
    { key: 'secondsPlayed', column: 'seconds_played', label: 'Time Played', kind: 'time' },
    { key: 'matches', column: 'matches', label: 'Matches', kind: 'count' },
    { key: 'wins', column: 'wins', label: 'Wins', kind: 'count' },
    // not in the game's career stats list
    { key: 'mvps', column: 'mvps', label: 'MVP', kind: 'count' },
    { key: 'svps', column: 'svps', label: 'SVP', kind: 'count' },
    { key: 'deaths', column: 'deaths', label: 'Deaths', kind: 'count' },
    // same order as the game's career stats list
    { key: 'kos', column: 'kos', label: 'KOs', kind: 'count' },
    { key: 'assists', column: 'assists', label: 'Assists', kind: 'count' },
    { key: 'finalHits', column: 'final_hits', label: 'Final Hits', kind: 'count' },
    { key: 'damage', column: 'damage', label: 'Damage', kind: 'count' },
    { key: 'healing', column: 'healing', label: 'Healing', kind: 'count' },
    { key: 'damageBlocked', column: 'damage_blocked', label: 'Damage Blocked', kind: 'count' },
] as const;

/* seasons, as listed in the game's career stats (each season has a .0 and a .5 half) */

const SEASON_NAMES: Record<number, string> = {
    0: "Doom's Rise",
    1: 'Eternal Night Falls',
    2: 'Hellfire Gala',
    3: 'The Abyss Awakens',
    4: 'Heart of the Dragon',
    5: 'Love Is a Battlefield',
    6: 'Night at the Museum',
    7: 'The Hunt Begins',
    8: 'Sins of Alchemax',
    9: 'Mystery of Thebes',
    10: "Butcher's Blasphemy",
    11: 'Judgment Day',
};

export interface StatSeason {
    /** Stored in hero_stats.season / season_ranks.season: "10" is 10.0, "10.5" its second half. */
    value: string
    /** As the game shows it: "10.0", "10.5"; season 0 has no halves. */
    number: string
    name: string
}

/** Newest first. Add the next half here when it starts. */
export const STAT_SEASONS: StatSeason[] = Object.keys(SEASON_NAMES)
    .map(Number)
    .flatMap(n => n == 0
        ? [{ value: '0', number: '0', name: SEASON_NAMES[0]! }]
        : [
            { value: String(n), number: `${n}.0`, name: SEASON_NAMES[n]! },
            { value: `${n}.5`, number: `${n}.5`, name: SEASON_NAMES[n]! },
        ])
    .reverse();

/** Halves already announced but not started yet (UTC date). */
const SEASON_STARTS: Record<string, string> = {
    '11.5': '2026-12-11',
};

/** The season being played now: the editor opens on it. */
export function currentStatSeason(now = Date.now()) {
    return STAT_SEASONS.find(s => !SEASON_STARTS[s.value] || Date.parse(SEASON_STARTS[s.value]!) <= now)!;
}

export function isStatSeason(value: string) {
    return STAT_SEASONS.some(s => s.value == value);
}

export function findStatSeason(value: string) {
    return STAT_SEASONS.find(s => s.value == value);
}

export type StatKey = typeof STAT_FIELDS[number]['key'];
export type StatValues = Record<StatKey, number>;

export interface HeroStatRow extends StatValues {
    heroId: string
    season: string
    mode: GameMode
    /** Display name of who saved the row last. */
    updatedBy?: string | null
    /** Unix seconds. */
    updatedAt?: number
}

export const STAT_KEYS = STAT_FIELDS.map(f => f.key) as StatKey[];

export function emptyStats(): StatValues {
    return Object.fromEntries(STAT_KEYS.map(k => [k, 0])) as StatValues;
}

export function isEmptyStats(values: Partial<StatValues>) {
    return STAT_KEYS.every(k => !values[k]);
}

export function sumStats(rows: Partial<StatValues>[]): StatValues {
    const total = emptyStats();
    for (const row of rows)
        for (const key of STAT_KEYS)
            total[key] += row[key] ?? 0;

    return total;
}

/** Problems that make a row inconsistent (English texts, translated by the caller). */
export function validateStats(values: StatValues): string[] {
    const problems: string[] = [];
    if (values.wins > values.matches)
        problems.push('Wins cannot be higher than matches.');
    if (values.mvps + values.svps > values.matches)
        problems.push('MVPs plus SVPs cannot be higher than matches.');

    return problems;
}

/* derived metrics */

export function winRate(s: StatValues) {
    return s.matches ? s.wins / s.matches : 0;
}
export function kda(s: StatValues) {
    return (s.kos + s.assists) / Math.max(s.deaths, 1);
}
/** Value per 10 minutes played. */
export function per10Minutes(value: number, s: StatValues) {
    return s.secondsPlayed ? value / (s.secondsPlayed / 600) : 0;
}
export function vpsPerMatch(s: StatValues) {
    return s.matches ? (s.mvps + s.svps) / s.matches : 0;
}

/* competitive ranks */

const DIVISIONS = ['III', 'II', 'I'];
const TIERS_WITH_DIVISIONS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Grandmaster', 'Celestial'];

/**
 * Competitive ranks, lowest first. The stored value is the position in this list
 * starting at 1 (0 = no rank), so new ranks must only be appended at the end.
 */
export const COMPETITIVE_RANKS: { tier: string, division?: string }[] = [
    ...TIERS_WITH_DIVISIONS.flatMap(tier => DIVISIONS.map(division => ({ tier, division }))),
    { tier: 'Eternity' },
    { tier: 'One Above All' },
];

/* weighted score */

/** Weights of the hero score: skill first, matches only as confidence in the numbers. */
export const SCORE_WEIGHTS = {
    rank: 0.30,
    winRate: 0.30,
    matches: 0.15,
    kda: 0.15,
    vps: 0.10,
};

/** Matches from which the numbers of a player are fully trusted (more matches add nothing). */
export const SCORE_FULL_CONFIDENCE_MATCHES = 30;
/** Imaginary matches (half won) added to the win rate, so a few matches don't give 0% or 100%. */
const WIN_RATE_PRIOR_MATCHES = 10;
/** Adjusted win rate worth 0 and the full weight. */
const WIN_RATE_FLOOR = 0.3;
const WIN_RATE_CEILING = 0.7;

/** Win rate pulled toward 50% when there are few matches. */
export function adjustedWinRate(s: StatValues) {
    return (s.wins + WIN_RATE_PRIOR_MATCHES / 2) / (s.matches + WIN_RATE_PRIOR_MATCHES);
}

/**
 * Score from 0 to 100 of each player with the same hero. Rank, adjusted win rate and confidence
 * (matches up to SCORE_FULL_CONFIDENCE_MATCHES) are absolute; KDA and MVP+SVP per match are
 * relative to the best player of the group with that hero.
 */
export function heroScores<T extends StatValues & { rank?: number }>(rows: T[]): number[] {
    const max = (fn: (row: T) => number) => Math.max(0, ...rows.map(fn));
    const maxKda = max(r => r.matches ? kda(r) : 0);
    const maxVps = max(vpsPerMatch);
    const relative = (value: number, best: number) => best ? value / best : 0;
    const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

    return rows.map(r => 100 * (
        SCORE_WEIGHTS.rank * ((r.rank ?? 0) / COMPETITIVE_RANKS.length)
      + SCORE_WEIGHTS.winRate * (r.matches ? clamp01((adjustedWinRate(r) - WIN_RATE_FLOOR) / (WIN_RATE_CEILING - WIN_RATE_FLOOR)) : 0)
      + SCORE_WEIGHTS.matches * Math.min(r.matches / SCORE_FULL_CONFIDENCE_MATCHES, 1)
      + SCORE_WEIGHTS.kda * relative(r.matches ? kda(r) : 0, maxKda)
      + SCORE_WEIGHTS.vps * relative(vpsPerMatch(r), maxVps)
    ));
}
