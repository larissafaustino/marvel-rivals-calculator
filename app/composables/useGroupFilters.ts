import { withScores, type RankingRow } from '~/utils/groupRanking';

/** Filters of the group pages, kept while navigating between them. */
const season = ref('all');
const mode = ref('all');
const metric = ref(DEFAULT_METRIC);
const minMatches = ref(String(DEFAULT_MIN_MATCHES));

export function useGroupFilters() {
    const metricColumn = computed(() => RANKING_METRICS.find(m => m.id == metric.value) ?? RANKING_METRICS[0]!);
    const minMatchesNumber = computed(() => Number(minMatches.value) || 0);

    return { season, mode, metric, minMatches, metricColumn, minMatchesNumber };
}

/** Stats summed per hero and player with the current season/mode filters. */
export function useRankingRows() {
    const { season, mode } = useGroupFilters();
    const rows = ref<RankingRow[] | null>(null);
    const error = ref('');

    async function load() {
        if (import.meta.server)
            return;
        try {
            rows.value = withScores(await $fetch<RankingRow[]>('/api/ranking', { query: { season: season.value, mode: mode.value } }));
            error.value = '';
        }
        catch (e) {
            error.value = apiErrorMessage(e);
        }
    }

    onMounted(load);
    watch([season, mode], load);

    return { rows, error, reload: load };
}
