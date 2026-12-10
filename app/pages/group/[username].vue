<template>
    <div class="common-page group-page">
        <h1>{{ data?.player.displayName ?? '…' }}</h1>
        <p class="subtitle">
            @{{ username }}
            <span v-if="isMe" class="tag">{{ $t('You') }}</span>
        </p>

        <GroupUnavailable v-if="loaded && !available" />

        <p v-else-if="error" class="message error">{{ error }}</p>

        <template v-else-if="data">
            <div class="filters">
                <GroupFilters
                    ranking
                    v-model:season="season"
                    v-model:mode="mode"
                    v-model:metric="metric"
                    v-model:min-matches="minMatches"
                />

                <div class="spacer" />

                <FormButton
                    v-if="player"
                    size="small"
                    @click="openEditor()"
                >
                    {{ $t('Add stats') }}
                </FormButton>
            </div>

            <GroupGameSync
                v-if="player"
                :username="data.player.username"
                :game-uid="data.player.gameUid"
                :synced-at="data.player.gameSyncedAt"
                :season="season"
                @updated="Promise.all([load(), reloadRanking()])"
            />

            <dl class="totals group-panel">
                <div>
                    <dt>{{ $t('Time Played') }}</dt>
                    <dd>{{ formatDuration(totals.secondsPlayed) }}</dd>
                </div>
                <div>
                    <dt>{{ $t('Matches') }}</dt>
                    <dd>{{ formatNumber(totals.matches) }}</dd>
                </div>
                <div>
                    <dt>{{ $t('Wins') }}</dt>
                    <dd>{{ formatNumber(totals.wins) }}</dd>
                </div>
                <div>
                    <dt>{{ $t('Win Rate') }}</dt>
                    <dd>{{ totals.matches ? formatPercent(winRate(totals)) : '—' }}</dd>
                </div>
                <div>
                    <dt>{{ $t('MVP') }} / {{ $t('SVP') }}</dt>
                    <dd>{{ formatNumber(totals.mvps) }} / {{ formatNumber(totals.svps) }}</dd>
                </div>
                <div>
                    <dt>{{ $t('Rank') }}</dt>
                    <dd>{{ rankName(currentRank) }}</dd>
                </div>
                <div>
                    <dt>{{ $t('Best in the group') }}</dt>
                    <dd>{{ highlights.length }} {{ highlights.length == 1 ? $t('hero') : $t('heroes') }}</dd>
                </div>
            </dl>

            <section v-if="highlights.length" class="highlights">
                <h2>
                    <Tex image="star" width="22px" height="22px" color="var(--dark)" />
                    {{ $t('Best in the group with') }}
                    <small>({{ $t(metricColumn.label) }})</small>
                </h2>
                <div class="highlight-list">
                    <NuxtLink
                        v-for="row in highlights"
                        :key="row.heroId"
                        :to="`/group/heroes?hero=${row.heroId}`"
                        class="highlight"
                    >
                        <img v-if="row.hero" :src="useHeroImage('head', row.hero).value" alt="" />
                        <div>
                            <div class="name">{{ row.hero ? $t(row.hero.name) : row.heroId }}</div>
                            <div class="value">{{ metricColumn.format(row.best!) }}</div>
                        </div>
                    </NuxtLink>
                </div>
            </section>

            <p v-if="!heroRows.length" class="message">
                {{ data.stats.length ? $t('No stats for this season and mode.') : $t('No stats yet.') }}
                <template v-if="player">{{ $t('Use "Add stats" to fill them in.') }}</template>
            </p>

            <div v-else class="table-wrapper group-panel">
                <table class="stats-table">
                    <thead>
                        <tr>
                            <th
                                :class="{ sortable: 1, sorted: sortBy == 'hero', hero: 1 }"
                                @click="sort('hero')"
                            >
                                {{ $t('Hero') }}
                                <span v-if="sortBy == 'hero'" class="arrow">{{ sortDesc ? '▼' : '▲' }}</span>
                            </th>
                            <th
                                :class="{ sortable: 1, sorted: sortBy == 'best', best: 1 }"
                                :title="$t('Best player of the group with this hero, by {metric}', { metric: $t(metricColumn.label) })"
                                @click="sort('best')"
                            >
                                {{ $t('Best in the group') }}
                                <span v-if="sortBy == 'best'" class="arrow">{{ sortDesc ? '▼' : '▲' }}</span>
                            </th>
                            <th
                                v-for="column in COLUMNS"
                                :key="column.id"
                                :class="{ sortable: 1, sorted: sortBy == column.id, metric: column.id == metric }"
                                :title="column.hint ? $t(column.hint) : undefined"
                                @click="sort(column.id)"
                            >
                                {{ $t(column.label) }}
                                <span v-if="sortBy == column.id" class="arrow">{{ sortDesc ? '▼' : '▲' }}</span>
                            </th>
                            <th v-if="player" />
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="row in sortedRows"
                            :key="row.heroId"
                            :class="{ 'is-best': row.best?.username == username }"
                        >
                            <td class="hero">
                                <NuxtLink :to="row.hero ? `/heroes/${row.hero.id}` : undefined" class="hero-cell">
                                    <img
                                        v-if="row.hero"
                                        :src="useHeroImage('head', row.hero).value"
                                        alt=""
                                        loading="lazy"
                                    />
                                    <span>{{ row.hero ? $t(row.hero.name) : row.heroId }}</span>
                                </NuxtLink>
                            </td>
                            <td class="best">
                                <span v-if="row.best?.username == username" class="best-self">
                                    <Tex image="star" width="16px" height="16px" color="var(--dark)" />
                                    {{ row.best.displayName }}
                                </span>
                                <NuxtLink
                                    v-else-if="row.best"
                                    :to="`/group/${row.best.username}`"
                                    v-tooltip="({ text: `${$t(metricColumn.label)}: <b>${metricColumn.format(row.best)}</b>` } satisfies TooltipBinding)"
                                >
                                    {{ row.best.displayName }}
                                </NuxtLink>
                                <span v-else class="none">—</span>
                            </td>
                            <td
                                v-for="column in COLUMNS"
                                :key="column.id"
                                :class="{ metric: column.id == metric }"
                            >
                                {{ column.format(row.stats) }}
                            </td>
                            <td v-if="player" class="actions">
                                <button
                                    type="button"
                                    class="edit"
                                    v-tooltip="({ text: $t('Edit stats'), icon: 'mouseLeft' } satisfies TooltipBinding)"
                                    @click="openEditor(row.heroId)"
                                >
                                    <Tex image="edit" width="20px" height="20px" color="var(--dark)" />
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <p v-if="lastUpdate" class="last-update">
                {{ $t('Last update by {name} on {date}.', lastUpdate) }}
            </p>
        </template>

        <p v-else class="message">{{ $t('Loading...') }}</p>
    </div>
</template>

<style src="@/assets/style/pages/group.sass" scoped></style>
<style lang="sass" scoped>
.totals
    width: calc(100% - 40px)
    max-width: 1060px
    margin: 0 0 16px
    padding: 12px 20px

    display: grid
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr))
    gap: 10px
    color: $dark

    dt
        font-size: 13px
        text-transform: uppercase
        opacity: .7

    dd
        margin: 0
        font-family: $font-bold
        font-size: 22px

.highlights
    width: calc(100% - 40px)
    max-width: 1060px
    margin: 0 0 16px
    padding: 12px 20px

    background: linear-gradient(90deg, #ffe46ef2, #fff3b8f2)
    border: 3px solid $color
    color: $dark

    h2
        margin: 0 0 10px

        display: flex
        align-items: center
        gap: 8px

        font-size: 20px
        text-transform: uppercase

        small
            font-family: $font-body
            font-size: 14px
            text-transform: none
            opacity: .75

    .highlight-list
        display: flex
        flex-wrap: wrap
        gap: 10px

    .highlight
        padding: 6px 14px 6px 6px

        display: flex
        align-items: center
        gap: 8px

        background: #ffffffaa
        border: 2px solid transparent
        color: $dark

        transition: border-color .15s

        +hover
            border-color: $dark

        img
            width: 44px
            height: 44px
            object-fit: contain

        .name
            font-family: $font-bold
            text-transform: uppercase

        .value
            font-size: 14px

.table-wrapper
    width: calc(100% - 40px)
    max-width: 1060px
    overflow-x: auto

.stats-table
    width: 100%
    border-collapse: collapse
    color: $dark

    th, td
        padding: 6px 10px
        text-align: right
        white-space: nowrap

        &.hero, &.best
            text-align: left

        &.metric
            font-family: $font-bold

    th
        position: sticky
        top: 0
        background: #d6dcee

        font-family: $font-bold
        font-size: 14px
        text-transform: uppercase

        &.sortable
            cursor: pointer
            user-select: none

        &.sorted
            background: $color

        .arrow
            font-size: 10px

    tbody tr
        border-top: 1px solid #bcc0cd88

        +hover
            background: #ffffff88

        &.is-best
            background: linear-gradient(90deg, #ffe46e, #fff3b800)

            .best
                font-family: $font-bold

    td.best
        .best-self
            display: inline-flex
            align-items: center
            gap: 4px

        a
            text-decoration: underline

        .none
            opacity: .5

    .hero-cell
        display: flex
        align-items: center
        gap: 8px

        font-family: $font-bold
        text-transform: uppercase

        img
            width: 32px
            height: 32px
            object-fit: contain

    .actions
        width: 1%

    .edit
        padding: 4px
        display: flex

        background: none
        border: 2px solid transparent
        cursor: pointer

        +hover
            border-color: $dark

.last-update
    margin: 10px 20px 40px
    font-size: 14px
    color: $dark
    opacity: .8
</style>

<script setup lang="ts">
import { intlLocale, t } from '~/i18n';
import type { TooltipBinding } from '~/directives/tooltip';
import type { HeroData } from '~/assets/data/common';
import { HERO_LIST } from '~/assets/data/heroes';
import { sumStats, winRate, type HeroStatRow } from '#shared/groupStats';
import StatsEditorModal from '~/components/group/StatsEditorModal.vue';

const route = useRoute();
const username = computed(() => String(route.params.username ?? '').toLowerCase());

const { player, available, loaded } = useAuth();
const { openModal } = useModalManager();
const { season, mode, metric, minMatches, metricColumn, minMatchesNumber } = useGroupFilters();
const { rows: rankingRows, reload: reloadRanking } = useRankingRows();

interface PlayerStats {
    player: { username: string, displayName: string, gameUid: string | null, gameSyncedAt: number | null }
    stats: HeroStatRow[]
    ranks: { season: string, rank: number }[]
}

const data = ref<PlayerStats | null>(null);
const error = ref('');
const isMe = computed(() => player.value?.username == username.value);

useHead({ title: () => data.value ? t('Stats of {name}', { name: data.value.player.displayName }) : t('Group') });

async function load() {
    try {
        data.value = await $fetch<PlayerStats>(`/api/players/${encodeURIComponent(username.value)}`);
        error.value = '';
    }
    catch (e) {
        error.value = t(apiErrorMessage(e));
    }
}
onMounted(load);
watch(username, load);

/* filtered data */

const filteredStats = computed(() => (data.value?.stats ?? []).filter(row =>
    (season.value == 'all' || row.season == season.value)
 && (mode.value == 'all' || row.mode == mode.value)));

const totals = computed(() => sumStats(filteredStats.value));

/** Rank of the filtered season, or the highest one. */
const currentRank = computed(() => {
    const ranks = (data.value?.ranks ?? []).filter(r => season.value == 'all' || r.season == season.value);
    return Math.max(0, ...ranks.map(r => r.rank));
});

const best = computed(() => bestByHero(rankingRows.value ?? [], metricColumn.value, minMatchesNumber.value));

const heroRows = computed(() => {
    const byHero: Record<string, HeroStatRow[]> = {};
    for (const row of filteredStats.value)
        (byHero[row.heroId] ??= []).push(row);

    return Object.entries(byHero).map(([heroId, rows]) => ({
        heroId,
        hero: HERO_LIST.find(h => h.id == heroId) as HeroData | undefined,
        stats: sumStats(rows),
        best: best.value[heroId],
    }));
});

/** Heroes this player is the best of the group with, best value first. */
const highlights = computed(() => heroRows.value
    .filter(row => row.best?.username == username.value)
    .sort((a, b) => metricColumn.value.value(b.best!) - metricColumn.value.value(a.best!)));

const lastUpdate = computed(() => {
    const latest = (data.value?.stats ?? []).reduce<HeroStatRow | null>(
        (last, row) => (row.updatedAt ?? 0) > (last?.updatedAt ?? 0) ? row : last, null);

    if (!latest?.updatedAt)
        return null;

    return {
        name: latest.updatedBy ?? '?',
        date: new Date(latest.updatedAt * 1000).toLocaleDateString(intlLocale()),
    };
});

/* table */

const COLUMNS = statColumns(['time', 'matches', 'wins', 'winRate', 'mvps', 'svps', 'vps', 'kda', 'damage10', 'healing10', 'blocked10']);

const sortBy = ref('time');
const sortDesc = ref(true);

function sort(id: string) {
    if (sortBy.value == id)
        sortDesc.value = !sortDesc.value;
    else {
        sortBy.value = id;
        sortDesc.value = id != 'hero' && id != 'best';
    }
}

const sortedRows = computed(() => {
    const rows = heroRows.value.slice();
    const direction = sortDesc.value ? -1 : 1;

    if (sortBy.value == 'hero')
        return rows.sort((a, b) => direction * t(a.hero?.name ?? a.heroId).localeCompare(t(b.hero?.name ?? b.heroId), intlLocale()));

    if (sortBy.value == 'best') {
        // own heroes first, then by the best player's name
        const key = (row: typeof rows[number]) => row.best?.username == username.value ? '' : (row.best?.displayName ?? '~');
        return rows.sort((a, b) => direction * key(a).localeCompare(key(b), intlLocale()));
    }

    const column = COLUMNS.find(c => c.id == sortBy.value)!;
    return rows.sort((a, b) => direction * (column.value(a.stats) - column.value(b.stats)));
});

/* editing */

function latestSeasonOf(heroId?: string) {
    const seasons = (data.value?.stats ?? [])
        .filter(row => row.heroId == heroId)
        .map(row => Number(row.season));

    return seasons.length ? String(Math.max(...seasons)) : undefined;
}

function openEditor(heroId?: string) {
    if (!data.value)
        return;

    openModal(StatsEditorModal, {
        username: data.value.player.username,
        displayName: data.value.player.displayName,
        isOwnProfile: isMe.value,
        heroId,
        // the filtered season, else the latest one this hero has stats in
        season: season.value != 'all' ? season.value : latestSeasonOf(heroId),
        rows: data.value.stats,
        ranks: data.value.ranks,
    }).promise
        .then(() => Promise.all([load(), reloadRanking()]))
        .catch(() => null);
}
</script>
