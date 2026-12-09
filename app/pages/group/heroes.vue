<template>
    <div class="common-page group-page">
        <h1>{{ $t('STATS BY HERO') }}</h1>
        <p class="subtitle">{{ $t('Who plays each hero best in your group. Click a hero to see the full ranking.') }}</p>

        <GroupUnavailable v-if="loaded && !available" />

        <p v-else-if="error" class="message error">{{ $t(error) }}</p>

        <template v-else-if="rows">
            <div class="filters">
                <GroupFilters
                    ranking
                    v-model:season="season"
                    v-model:mode="mode"
                    v-model:metric="metric"
                    v-model:min-matches="minMatches"
                />
            </div>

            <p v-if="!heroes.length" class="message">{{ $t('No stats for this season and mode.') }}</p>

            <div v-else class="heroes">
                <div
                    v-for="entry in heroes"
                    :key="entry.heroId"
                    :ref="el => setCardRef(entry.heroId, el)"
                    :class="{ 'hero-card': 1, 'group-panel': 1, expanded: expanded == entry.heroId }"
                >
                    <button type="button" class="summary" @click="toggle(entry.heroId)">
                        <img v-if="entry.hero" :src="useHeroImage('head', entry.hero).value" alt="" />
                        <div class="info">
                            <div class="hero-name">{{ entry.hero ? $t(entry.hero.name) : entry.heroId }}</div>
                            <div v-if="entry.best" class="best">
                                <Tex image="star" width="16px" height="16px" color="var(--dark)" />
                                <b>{{ entry.best.displayName }}</b>
                                · {{ metricColumn.format(entry.best) }}
                            </div>
                            <div v-else class="best none">{{ $t('Nobody qualifies yet') }}</div>
                            <div class="players">
                                {{ $t('{n} players', { n: entry.ranked.length }) }}
                            </div>
                        </div>
                        <Tex
                            :image="expanded == entry.heroId ? 'chevronUp' : 'chevronDown'"
                            width="20px"
                            height="20px"
                            color="var(--dark)"
                        />
                    </button>

                    <div v-if="expanded == entry.heroId" class="ranking">
                        <table>
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th class="player">{{ $t('Player') }}</th>
                                    <th
                                        v-for="column in tableColumns"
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
                                    v-for="(row, idx) in entry.ranked"
                                    :key="row.username"
                                    :class="{
                                        first: idx == 0 && isEligible(row, metricColumn, minMatchesNumber),
                                        ineligible: !isEligible(row, metricColumn, minMatchesNumber),
                                        me: row.username == player?.username,
                                    }"
                                >
                                    <td>{{ isEligible(row, metricColumn, minMatchesNumber) ? idx + 1 : '—' }}</td>
                                    <td class="player">
                                        <NuxtLink :to="`/group/${row.username}`">{{ row.displayName }}</NuxtLink>
                                    </td>
                                    <td
                                        v-for="column in tableColumns"
                                        :key="column.id"
                                        :class="{ metric: column.id == metric }"
                                    >
                                        {{ column.format(row) }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <p v-if="entry.ranked.some(r => !isEligible(r, metricColumn, minMatchesNumber))" class="note">
                            {{ $t('Players without a position do not have enough matches for this metric.') }}
                        </p>
                    </div>
                </div>
            </div>
        </template>

        <p v-else class="message">{{ $t('Loading...') }}</p>
    </div>
</template>

<style src="@/assets/style/pages/group.sass" scoped></style>
<style lang="sass" scoped>
.heroes
    width: 100%
    max-width: 1100px
    padding: 0 20px 40px

    display: grid
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr))
    gap: 12px

.hero-card
    color: $dark

    &.expanded
        grid-column: 1 / -1
        border-color: $dark

    .summary
        width: 100%
        padding: 10px 14px 10px 10px

        display: flex
        align-items: center
        gap: 12px

        background: none
        border: none
        cursor: pointer
        text-align: left
        color: inherit
        font-family: $font-body

        +hover
            background: #ffffff88

        img
            width: 56px
            height: 56px
            object-fit: contain

        .info
            flex-grow: 1
            min-width: 0

        .hero-name
            font-family: $font-bold
            font-size: 20px
            text-transform: uppercase

        .best
            display: flex
            align-items: center
            gap: 5px

            &.none
                opacity: .6

        .players
            font-size: 13px
            opacity: .7

.ranking
    padding: 0 14px 14px
    overflow-x: auto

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

    td.player a
        text-decoration: underline

    .note
        margin: 8px 0 0
        font-size: 13px
        opacity: .75
</style>

<script setup lang="ts">
import { intlLocale, t } from '~/i18n';
import type { HeroData } from '~/assets/data/common';
import { HERO_LIST } from '~/assets/data/heroes';
import type { RankingRow } from '~/utils/groupRanking';

useHead({ title: () => t('Stats by hero') });

const route = useRoute();
const router = useRouter();

const { player, available, loaded } = useAuth();
const { season, mode, metric, minMatches, metricColumn, minMatchesNumber } = useGroupFilters();
const { rows, error } = useRankingRows();

const tableColumns = computed(() => {
    const ids = ['score', 'rank', 'matches', 'winRate', 'kda', 'mvps', 'svps', 'wins', 'time', 'damage10', 'healing10'];
    if (!ids.includes(metric.value))
        ids.unshift(metric.value);
    else {
        // the chosen metric first
        ids.splice(ids.indexOf(metric.value), 1);
        ids.unshift(metric.value);
    }
    return statColumns(ids);
});

const heroes = computed(() => {
    const byHero: Record<string, RankingRow[]> = {};
    for (const row of rows.value ?? [])
        (byHero[row.heroId] ??= []).push(row);

    return Object.entries(byHero)
        .map(([heroId, heroRows]) => {
            const ranked = rankRows(heroRows, metricColumn.value, minMatchesNumber.value);
            const first = ranked[0];
            return {
                heroId,
                hero: HERO_LIST.find(h => h.id == heroId) as HeroData | undefined,
                ranked,
                best: first && isEligible(first, metricColumn.value, minMatchesNumber.value) ? first : undefined,
            };
        })
        .sort((a, b) => t(a.hero?.name ?? a.heroId).localeCompare(t(b.hero?.name ?? b.heroId), intlLocale()));
});

/* expanded hero, kept in the URL (?hero=) so it can be linked */

const expanded = ref(String(route.query.hero ?? ''));
const cardRefs: Record<string, HTMLElement> = {};

function setCardRef(heroId: string, el: any) {
    if (el)
        cardRefs[heroId] = el as HTMLElement;
}

function toggle(heroId: string) {
    expanded.value = expanded.value == heroId ? '' : heroId;
    router.replace({ query: { ...route.query, hero: expanded.value || undefined } });
}

// scroll to the hero opened from a link once the list is rendered
watch(heroes, async (list) => {
    if (!expanded.value || !list.length)
        return;
    await nextTick();
    cardRefs[expanded.value]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}, { once: true });
</script>
