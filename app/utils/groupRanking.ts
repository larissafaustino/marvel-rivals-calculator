import { t } from '~/i18n';
import { COMPETITIVE_RANKS, SCORE_WEIGHTS, heroScores, kda, per10Minutes, vpsPerMatch, winRate, type StatValues } from '#shared/groupStats';

/**
 * A column of the stats tables, also used as a ranking metric when `rankable`.
 * `value` returns -1 when there is no data to compute it.
 */
export interface StatColumn {
    id: string
    label: string
    hint?: string
    value: (s: StatValues) => number
    format: (s: StatValues) => string
    /** Ratio metrics only rank players with the minimum number of matches. */
    ratio?: boolean
    rankable?: boolean
}

function count(id: string, label: string, key: keyof StatValues, rankable = false): StatColumn {
    return { id, label, rankable, value: s => s[key], format: s => formatNumber(s[key]) };
}

function ratio(
    id: string, label: string,
    fn: (s: StatValues) => number,
    show: (value: number) => string,
    needs: keyof StatValues = 'matches',
    hint?: string,
): StatColumn {
    return {
        id, label, hint, ratio: true, rankable: true,
        value: s => s[needs] ? fn(s) : -1,
        format: s => s[needs] ? show(fn(s)) : '—',
    };
}

const decimals = (digits: number) => (v: number) => formatNumber(v, digits);

export const STAT_COLUMNS: StatColumn[] = [
    { id: 'time', label: 'Time Played', rankable: true, value: s => s.secondsPlayed, format: s => formatDuration(s.secondsPlayed) },
    count('matches', 'Matches', 'matches', true),
    count('wins', 'Wins', 'wins', true),
    ratio('winRate', 'Win %', winRate, formatPercent),
    count('mvps', 'MVP', 'mvps', true),
    count('svps', 'SVP', 'svps', true),
    ratio('vps', 'MVP+SVP %', vpsPerMatch, formatPercent, 'matches', 'Matches with MVP or SVP'),
    count('kos', 'KOs', 'kos'),
    count('deaths', 'Deaths', 'deaths'),
    count('assists', 'Assists', 'assists'),
    ratio('kda', 'KDA', kda, decimals(2), 'matches', '(KOs + Assists) / Deaths'),
    count('finalHits', 'Final Hits', 'finalHits'),
    count('damage', 'Damage', 'damage'),
    count('damageBlocked', 'Damage Blocked', 'damageBlocked'),
    count('healing', 'Healing', 'healing'),
    ratio('damage10', 'Damage/10min', s => per10Minutes(s.damage, s), decimals(0), 'secondsPlayed'),
    ratio('healing10', 'Healing/10min', s => per10Minutes(s.healing, s), decimals(0), 'secondsPlayed'),
    ratio('blocked10', 'Blocked/10min', s => per10Minutes(s.damageBlocked, s), decimals(0), 'secondsPlayed'),
];

/** "Diamond II" in the current language, or "—". */
export function rankName(rank?: number) {
    const entry = rank ? COMPETITIVE_RANKS[rank - 1] : undefined;
    if (!entry)
        return '—';

    return entry.division ? `${t(entry.tier)} ${entry.division}` : t(entry.tier);
}

export const RANK_COLUMN: StatColumn = {
    id: 'rank',
    label: 'Rank',
    value: s => (s as RankingRow).rank ?? 0,
    format: s => rankName((s as RankingRow).rank),
};

const pct = (weight: number) => `${Math.round(weight * 100)}%`;

/** Weighted score of a player with a hero, computed by withScores(). */
export const SCORE_COLUMN: StatColumn = {
    id: 'score',
    label: 'Score',
    hint: `Rank ${pct(SCORE_WEIGHTS.rank)} · Matches ${pct(SCORE_WEIGHTS.matches)} · Win % ${pct(SCORE_WEIGHTS.winRate)} · KDA ${pct(SCORE_WEIGHTS.kda)} · MVP ${pct(SCORE_WEIGHTS.mvps)} · SVP ${pct(SCORE_WEIGHTS.svps)}`,
    ratio: true,
    rankable: true,
    value: s => (s as RankingRow).score ?? -1,
    format: s => (s as RankingRow).score !== undefined ? formatNumber((s as RankingRow).score!, 1) : '—',
};

export function statColumns(ids: string[]) {
    const all = [SCORE_COLUMN, RANK_COLUMN, ...STAT_COLUMNS];
    return ids.map(id => all.find(c => c.id == id)!);
}

export const RANKING_METRICS = [SCORE_COLUMN, ...STAT_COLUMNS.filter(c => c.rankable)];
export const DEFAULT_METRIC = 'score';
export const DEFAULT_MIN_MATCHES = 10;
export const MIN_MATCHES_OPTIONS = [0, 5, 10, 20, 50, 100];

export interface RankingRow extends StatValues {
    heroId: string
    username: string
    displayName: string
    /** Competitive rank (position in COMPETITIVE_RANKS, 0 = none). */
    rank: number
    /** Weighted score with this hero among the group, see withScores(). */
    score?: number
}

/** Adds the weighted score to every row, comparing the players of the same hero. */
export function withScores(rows: RankingRow[]): RankingRow[] {
    const byHero: Record<string, RankingRow[]> = {};
    for (const row of rows)
        (byHero[row.heroId] ??= []).push(row);

    return Object.values(byHero).flatMap((heroRows) => {
        const scores = heroScores(heroRows);
        return heroRows.map((row, idx) => ({ ...row, score: scores[idx] }));
    });
}

/** Whether a row can be ranked by this metric. */
export function isEligible(row: StatValues, metric: StatColumn, minMatches: number) {
    return metric.value(row) >= 0
        && (!metric.ratio || row.matches >= minMatches)
        && (metric.value(row) > 0 || !!row.matches);
}

/** Rows of one hero, best first; players without enough data at the end. */
export function rankRows<T extends StatValues>(rows: T[], metric: StatColumn, minMatches: number) {
    const score = (row: T) => isEligible(row, metric, minMatches) ? metric.value(row) : -Infinity;
    return rows.slice().sort((a, b) => score(b) - score(a) || b.matches - a.matches || b.secondsPlayed - a.secondsPlayed);
}

/** Best eligible player of every hero. */
export function bestByHero(rows: RankingRow[], metric: StatColumn, minMatches: number) {
    const byHero: Record<string, RankingRow[]> = {};
    for (const row of rows)
        (byHero[row.heroId] ??= []).push(row);

    const best: Record<string, RankingRow> = {};
    for (const [heroId, heroRows] of Object.entries(byHero)) {
        const first = rankRows(heroRows, metric, minMatches)[0];
        if (first && isEligible(first, metric, minMatches))
            best[heroId] = first;
    }
    return best;
}
