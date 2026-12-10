<template>
    <div class="common-page group-page">
        <h1>{{ $t('GROUP STATS') }}</h1>
        <p class="subtitle">{{ $t('Every stat of every player with every hero, one row each. The best value of each column is highlighted.') }}</p>

        <GroupUnavailable v-if="loaded && !available" />

        <p v-else-if="error" class="message error">{{ $t(error) }}</p>

        <template v-else-if="rows">
            <div class="filters">
                <GroupFilters v-model:season="season" v-model:mode="mode" />
                <div class="spacer" />
                <FormSearchBox v-model="search" small />
            </div>

            <p v-if="!tableRows.length" class="message">{{ $t('No stats for this season and mode.') }}</p>

            <div v-else class="table-wrapper group-panel">
                <table class="stats-table">
                    <thead>
                        <tr>
                            <th
                                v-for="column in TEXT_COLUMNS"
                                :key="column.id"
                                :class="{ sortable: 1, sorted: sortBy == column.id, [column.id]: 1 }"
                                @click="sort(column.id)"
                            >
                                {{ $t(column.label) }}
                                <span v-if="sortBy == column.id" class="arrow">{{ sortDesc ? '▼' : '▲' }}</span>
                            </th>
                            <th
                                v-for="column in COLUMNS"
                                :key="column.id"
                                :class="{ sortable: 1, sorted: sortBy == column.id }"
                                :title="column.hint ? $t(column.hint) : undefined"
                                @click="sort(column.id)"
                            >
                                {{ $t(column.label) }}
                                <span v-if="sortBy == column.id" class="arrow">{{ sortDesc ? '▼' : '▲' }}</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="row in sortedRows"
                            :key="`${row.username}|${row.heroId}`"
                            :class="{ me: row.username == player?.username }"
                        >
                            <td class="player">
                                <NuxtLink :to="`/group/${row.username}`">{{ row.displayName }}</NuxtLink>
                            </td>
                            <td class="hero">
                                <NuxtLink :to="`/group/heroes?hero=${row.heroId}`" class="hero-cell">
                                    <img
                                        v-if="row.hero"
                                        :src="useHeroImage('head', row.hero).value"
                                        alt=""
                                        loading="lazy"
                                    />
                                    <span>{{ row.hero ? $t(row.hero.name) : row.heroId }}</span>
                                </NuxtLink>
                            </td>
                            <td
                                v-for="column in COLUMNS"
                                :key="column.id"
                                :class="{ leader: isLeader(column, row) }"
                            >
                                {{ column.format(row) }}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p class="note">
                {{ $t('The score compares players with the same hero. For Deaths, the lowest value is highlighted.') }}
            </p>
        </template>

        <p v-else class="message">{{ $t('Loading...') }}</p>
    </div>
</template>

<style src="@/assets/style/pages/group.sass" scoped></style>
<style lang="sass" scoped>
.table-wrapper
    width: calc(100% - 40px)
    max-width: 1300px
    max-height: 70vh
    overflow: auto

.stats-table
    width: 100%
    border-collapse: collapse
    color: $dark

    th, td
        padding: 6px 10px
        text-align: right
        white-space: nowrap

        &.player, &.hero
            text-align: left

        &.player
            position: sticky
            left: 0
            z-index: 1

    th
        position: sticky
        top: 0
        z-index: 2
        background: #d6dcee

        font-family: $font-bold
        font-size: 13px
        text-transform: uppercase

        &.player
            z-index: 3

        &.sortable
            cursor: pointer
            user-select: none

        &.sorted
            background: $color

        .arrow
            font-size: 10px

    td.player
        background: #e9ecf6
        font-family: $font-bold

        a
            text-decoration: underline

    .hero-cell
        display: flex
        align-items: center
        gap: 8px

        font-family: $font-bold
        text-transform: uppercase

        img
            width: 28px
            height: 28px
            object-fit: contain

    tbody tr
        border-top: 1px solid #bcc0cd88

        +hover
            background: #ffffff88

        &.me td.player
            background: #fff3b8

    td.leader
        background: #ffe46e
        font-family: $font-bold

.note
    margin: 8px 20px 40px
    font-size: 13px
    color: $dark
    opacity: .75
</style>

<script setup lang="ts">
import { intlLocale, t } from '~/i18n';
import type { HeroData } from '~/assets/data/common';
import { HERO_LIST } from '~/assets/data/heroes';
import type { RankingRow, StatColumn } from '~/utils/groupRanking';

useHead({ title: () => t('Group stats') });

const { player, available, loaded } = useAuth();
const { season, mode } = useGroupFilters();
const { rows, error } = useRankingRows();

const TEXT_COLUMNS = [
    { id: 'player', label: 'Player' },
    { id: 'hero', label: 'Hero' },
];
const COLUMNS = statColumns(['score', 'rank', ...STAT_COLUMNS.map(c => c.id)]);

type TableRow = RankingRow & { hero?: HeroData, heroName: string };

const search = ref('');

/** One row per player and hero, filtered by the search (player or hero name). */
const tableRows = computed<TableRow[]>(() => {
    const query = normalize(search.value.trim());

    return (rows.value ?? [])
        .map((row) => {
            const hero = HERO_LIST.find(h => h.id == row.heroId);
            return { ...row, hero, heroName: t(hero?.name ?? row.heroId) };
        })
        .filter(row => !query
            || normalize(row.displayName).includes(query)
            || normalize(row.heroName).includes(query)
            || normalize(row.hero?.name ?? '').includes(query));
});

function normalize(text: string) {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Best value of each column among the shown rows (lowest for deaths). */
const leaders = computed(() => {
    const result: Record<string, number> = {};
    for (const column of COLUMNS) {
        const values = tableRows.value.map(row => column.value(row)).filter(v => v >= 0);
        if (values.length)
            result[column.id] = column.id == 'deaths' ? Math.min(...values) : Math.max(...values);
    }
    return result;
});

function isLeader(column: StatColumn, row: TableRow) {
    const value = column.value(row);
    return tableRows.value.length > 1
        && value >= 0
        && value == leaders.value[column.id]
        && (value > 0 || column.id == 'deaths' && row.kos + row.assists > 0);
}

const sortBy = ref('score');
const sortDesc = ref(true);

function sort(id: string) {
    if (sortBy.value == id)
        sortDesc.value = !sortDesc.value;
    else {
        sortBy.value = id;
        sortDesc.value = id != 'player' && id != 'hero';
    }
}

const sortedRows = computed(() => {
    const list = tableRows.value.slice();
    const direction = sortDesc.value ? -1 : 1;

    if (sortBy.value == 'player')
        return list.sort((a, b) => direction * a.displayName.localeCompare(b.displayName, intlLocale())
                                || a.heroName.localeCompare(b.heroName, intlLocale()));
    if (sortBy.value == 'hero')
        return list.sort((a, b) => direction * a.heroName.localeCompare(b.heroName, intlLocale())
                                || a.displayName.localeCompare(b.displayName, intlLocale()));

    const column = COLUMNS.find(c => c.id == sortBy.value)!;
    return list.sort((a, b) => direction * (column.value(a) - column.value(b)));
});
</script>
