<template>
    <div class="hero-ranking-table">
        <table>
            <thead>
                <tr>
                    <th>#</th>
                    <th class="player">{{ $t('Player') }}</th>
                    <th
                        v-for="column in columns"
                        :key="column.id"
                        :class="{ metric: column.id == metric }"
                        :title="column.hint ? $t(column.hint) : undefined"
                    >
                        {{ $t(column.label) }}
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="(row, idx) in ranked"
                    :key="row.username"
                    :class="{
                        first: idx == 0 && eligible(row),
                        ineligible: !eligible(row),
                        me: row.username == player?.username,
                    }"
                >
                    <td>{{ eligible(row) ? idx + 1 : '—' }}</td>
                    <td class="player">
                        <Tex v-if="idx == 0 && eligible(row)" image="star" width="14px" height="14px" color="var(--dark)" />
                        <NuxtLink :to="`/group/${row.username}`">{{ row.displayName }}</NuxtLink>
                    </td>
                    <td
                        v-for="column in columns"
                        :key="column.id"
                        :class="{ metric: column.id == metric }"
                    >
                        {{ column.format(row) }}
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-if="ranked.some(r => !eligible(r))" class="note">
            {{ $t('Players without a position do not have enough matches for this metric.') }}
        </p>
    </div>
</template>

<style lang="sass" scoped>
.hero-ranking-table
    overflow-x: auto
    color: $dark

    table
        width: 100%
        border-collapse: collapse

    th, td
        padding: 5px 10px
        text-align: right
        white-space: nowrap

        &.player
            text-align: left

        &.metric
            font-family: $font-bold

    th
        background: #d6dcee
        font-family: $font-bold
        font-size: 13px
        text-transform: uppercase

        &.metric
            background: $color

    tbody tr
        border-top: 1px solid #bcc0cd88

        &.first
            background: linear-gradient(90deg, #ffe46e, #fff3b800)

        &.ineligible
            opacity: .55

        &.me .player
            font-family: $font-bold

    td.player
        display: flex
        align-items: center
        gap: 4px

        a
            text-decoration: underline

    .note
        margin: 8px 0 0
        font-size: 13px
        opacity: .75
</style>

<script setup lang="ts">
import type { RankingRow } from '~/utils/groupRanking';

/** Ranking of the players of one hero, using the current group filters (metric and minimum matches). */
const props = defineProps<{ rows: RankingRow[] }>();

const { player } = useAuth();
const { metric, metricColumn, minMatchesNumber } = useGroupFilters();

const ranked = computed(() => rankRows(props.rows, metricColumn.value, minMatchesNumber.value));

function eligible(row: RankingRow) {
    return isEligible(row, metricColumn.value, minMatchesNumber.value);
}

const columns = computed(() => {
    const ids = ['score', 'rank', 'matches', 'winRate', 'kda', 'mvps', 'svps', 'wins', 'time', 'damage10', 'healing10'];
    // the chosen metric first
    if (ids.includes(metric.value))
        ids.splice(ids.indexOf(metric.value), 1);
    ids.unshift(metric.value);
    return statColumns(ids);
});
</script>
