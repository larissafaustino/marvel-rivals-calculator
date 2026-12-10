<template>
    <div class="common-page group-page">
        <h1>{{ $t('GROUP') }}</h1>
        <p class="subtitle">{{ $t('Everyone in your group and how much they have played.') }}</p>

        <GroupUnavailable v-if="loaded && !available" />

        <p v-else-if="error" class="message error">{{ error }}</p>

        <p v-else-if="players && !players.length" class="message">
            {{ $t('Nobody joined the group yet. Log in to be the first!') }}
        </p>

        <div v-else-if="players" class="players">
            <NuxtLink to="/group/stats" class="player-card group-panel link-card">
                <Tex image="chart" width="40px" height="40px" color="var(--dark)" />
                <div class="name">{{ $t('Group stats') }}</div>
                <p>{{ $t('Every stat of every player with every hero.') }}</p>
            </NuxtLink>

            <NuxtLink to="/group/heroes" class="player-card group-panel link-card">
                <Tex image="star" width="40px" height="40px" color="var(--dark)" />
                <div class="name">{{ $t('Stats by hero') }}</div>
                <p>{{ $t('Every hero with the best player of the group and the full ranking.') }}</p>
            </NuxtLink>

            <NuxtLink
                v-for="p in sortedPlayers"
                :key="p.username"
                :to="`/group/${p.username}`"
                :class="{ 'player-card': 1, 'group-panel': 1, me: p.username == player?.username }"
            >
                <div class="name">
                    {{ p.displayName }}
                    <span v-if="p.username == player?.username" class="tag">{{ $t('You') }}</span>
                </div>
                <div class="username">@{{ p.username }}</div>

                <dl class="summary">
                    <div>
                        <dt>{{ $t('Time Played') }}</dt>
                        <dd>{{ formatDuration(p.secondsPlayed) }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('Matches') }}</dt>
                        <dd>{{ formatNumber(p.matches) }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('Win Rate') }}</dt>
                        <dd>{{ p.matches ? formatPercent(winRate(p)) : '—' }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('Heroes') }}</dt>
                        <dd>{{ p.heroes }}</dd>
                    </div>
                </dl>
            </NuxtLink>

        </div>

        <p v-else class="message">{{ $t('Loading...') }}</p>
    </div>
</template>

<style src="@/assets/style/pages/group.sass" scoped></style>
<style lang="sass" scoped>


.players
    width: 100%
    max-width: 1100px
    padding: 0 20px 40px

    display: grid
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr))
    gap: 16px

.player-card

    padding: 16px 20px

    display: flex
    flex-direction: column
    gap: 2px

    color: $dark
    transition: transform .15s, border-color .15s

    &.me
        border-color: $color

    +hover
        transform: translateY(-3px)
        border-color: $dark

    .name
        display: flex
        align-items: center
        gap: 8px

        font-family: $font-bold
        font-size: 24px
        text-transform: uppercase

    .username
        opacity: .65

    &.link-card
        align-items: center
        justify-content: center
        gap: 6px

        text-align: center
        background: #fff3b8f2
        border-color: $color

        p
            margin: 0
            font-size: 14px

    .summary
        margin: 12px 0 0

        display: grid
        grid-template-columns: 1fr 1fr
        gap: 8px

        dt
            font-size: 13px
            text-transform: uppercase
            opacity: .7

        dd
            margin: 0
            font-family: $font-bold
            font-size: 18px
</style>

<script setup lang="ts">
import { intlLocale, t } from '~/i18n';
import { winRate, type StatValues } from '#shared/groupStats';

useHead({ title: () => t('Group') });

type PlayerSummary = StatValues & { username: string, displayName: string, heroes: number };

const { player, available, loaded } = useAuth();

const players = ref<PlayerSummary[] | null>(null);
const error = ref('');

const sortedPlayers = computed(() => (players.value ?? []).slice()
    .sort((a, b) => a.displayName.localeCompare(b.displayName, intlLocale(), { sensitivity: 'base' })));

onMounted(async () => {
    try {
        players.value = await $fetch<PlayerSummary[]>('/api/players');
    }
    catch (e) {
        error.value = t(apiErrorMessage(e));
    }
});
</script>
