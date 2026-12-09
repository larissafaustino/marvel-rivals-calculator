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
    { key: 'mvps', column: 'mvps', label: 'MVP', kind: 'count' },
    { key: 'svps', column: 'svps', label: 'SVP', kind: 'count' },
    { key: 'kos', column: 'kos', label: 'KOs', kind: 'count' },
    { key: 'deaths', column: 'deaths', label: 'Deaths', kind: 'count' },
    { key: 'assists', column: 'assists', label: 'Assists', kind: 'count' },
    { key: 'finalHits', column: 'final_hits', label: 'Final Hits', kind: 'count' },
    { key: 'damage', column: 'damage', label: 'Damage', kind: 'count' },
    { key: 'damageBlocked', column: 'damage_blocked', label: 'Damage Blocked', kind: 'count' },
    { key: 'healing', column: 'healing', label: 'Healing', kind: 'count' },
] as const;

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

/** Weights of the hero score (same idea as the per-hero leaderboards of Rivals Meta). */
export const SCORE_WEIGHTS = {
    rank: 0.38,
    matches: 0.32,
    winRate: 0.15,
    kda: 0.10,
    mvps: 0.03,
    svps: 0.02,
};

/**
 * Score from 0 to 100 of each player with the same hero. Rank and win rate are absolute;
 * matches, KDA, MVPs and SVPs are relative to the best player of the group with that hero.
 */
export function heroScores<T extends StatValues & { rank?: number }>(rows: T[]): number[] {
    const max = (fn: (row: T) => number) => Math.max(0, ...rows.map(fn));
    const maxMatches = max(r => r.matches);
    const maxKda = max(r => r.matches ? kda(r) : 0);
    const maxMvps = max(r => r.mvps);
    const maxSvps = max(r => r.svps);
    const relative = (value: number, best: number) => best ? value / best : 0;

    return rows.map(r => 100 * (
        SCORE_WEIGHTS.rank * ((r.rank ?? 0) / COMPETITIVE_RANKS.length)
      + SCORE_WEIGHTS.matches * relative(r.matches, maxMatches)
      + SCORE_WEIGHTS.winRate * winRate(r)
      + SCORE_WEIGHTS.kda * relative(r.matches ? kda(r) : 0, maxKda)
      + SCORE_WEIGHTS.mvps * relative(r.mvps, maxMvps)
      + SCORE_WEIGHTS.svps * relative(r.svps, maxSvps)
    ));
}
