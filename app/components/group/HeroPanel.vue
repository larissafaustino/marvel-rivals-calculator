<template>
    <div class="group-hero-panel">
        <h2>{{ $t('Group ranking') }}</h2>
        <p class="subtitle">{{ $t('Who plays {hero} best in your group.', { hero: $t(hero.name) }) }}</p>

        <GroupUnavailable v-if="loaded && !available" class="panel-message" />

        <p v-else-if="error" class="panel-message error">{{ $t(error) }}</p>

        <template v-else-if="rows">
            <div class="toolbar">
                <GroupFilters
                    ranking
                    v-model:season="season"
                    v-model:mode="mode"
                    v-model:metric="metric"
                    v-model:min-matches="minMatches"
                />
                <div class="spacer" />
                <FormButton v-if="player" size="small" @click="addMyStats">
                    {{ $t('My stats') }}
                </FormButton>
            </div>

            <GroupHeroRankingTable v-if="heroRows.length" :rows="heroRows" class="table" />

            <p v-else class="panel-message">
                {{ $t('Nobody in the group has stats with this hero for this season and mode.') }}
            </p>

            <NuxtLink to="/group/heroes" class="all-heroes">
                {{ $t('See the ranking of every hero') }} →
            </NuxtLink>
        </template>

        <p v-else class="panel-message">{{ $t('Loading...') }}</p>
    </div>
</template>

<style lang="sass" scoped>
.group-hero-panel
    width: 100%
    max-width: 1100px
    margin: 20px auto
    padding: 16px 20px 20px

    background: #e9ecf6f2
    border: 3px solid $light-blue-highlight
    color: $dark

    h2
        margin: 0

    .subtitle
        margin: 4px 0 14px

    .toolbar
        margin-bottom: 12px

        display: flex
        flex-wrap: wrap
        align-items: center
        gap: 10px

        .spacer
            flex-grow: 1

    .panel-message
        margin: 14px 0

        &.error
            color: #b3261e
            font-family: $font-bold

    .all-heroes
        margin-top: 14px
        display: inline-block

        font-family: $font-bold
        text-decoration: underline
</style>

<script setup lang="ts">
import { t } from '~/i18n';
import type { HeroData } from '~/assets/data/common';
import type { HeroStatRow } from '#shared/groupStats';
import StatsEditorModal from './StatsEditorModal.vue';

const props = defineProps<{ hero: HeroData }>();

const { player, available, loaded } = useAuth();
const { season, mode, metric, minMatches } = useGroupFilters();
const { rows, error, reload } = useRankingRows();
const { openModal } = useModalManager();
const { notify } = useNotificationManager();

const heroRows = computed(() => (rows.value ?? []).filter(row => row.heroId == props.hero.id));

/** Opens the editor on the logged in player's own stats for this hero. */
async function addMyStats() {
    if (!player.value)
        return;

    try {
        const data = await $fetch<{ stats: HeroStatRow[], ranks: { season: string, rank: number }[] }>(
            `/api/players/${encodeURIComponent(player.value.username)}`);

        const seasons = data.stats.filter(r => r.heroId == props.hero.id).map(r => Number(r.season));

        await openModal(StatsEditorModal, {
            username: player.value.username,
            displayName: player.value.displayName,
            isOwnProfile: true,
            heroId: props.hero.id,
            season: season.value != 'all' ? season.value : seasons.length ? String(Math.max(...seasons)) : undefined,
            rows: data.stats,
            ranks: data.ranks,
        }).promise;

        await reload();
    }
    catch (e) {
        // closing the editor rejects the promise without an error
        if (e)
            notify(t(apiErrorMessage(e)), 4000, { image: 'close', color: '#b3261e' });
    }
}
</script>
