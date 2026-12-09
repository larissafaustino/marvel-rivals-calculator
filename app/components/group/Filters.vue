<template>
    <div class="group-filters">
        <FormDropdown :options="seasonOptions" v-model="season" small fit-content />
        <FormDropdown :options="modeOptions" v-model="mode" class="mode" small fit-content />

        <template v-if="ranking">
            <FormDropdown
                :options="metricOptions"
                v-model="metric"
                class="metric"
                small
                fit-content
                v-tooltip="({ text: $t('Metric used to decide who is the best') } satisfies TooltipBinding)"
            />
            <FormDropdown
                v-if="metricIsRatio"
                :options="minMatchesOptions"
                v-model="minMatches"
                small
                fit-content
            />
        </template>
    </div>
</template>

<style lang="sass" scoped>
.group-filters
    display: flex
    flex-wrap: wrap
    align-items: center
    gap: 10px

    // wide enough for the longest metric name in the opened list
    .metric
        min-width: 180px

    // long names like "Aniquilação de recompensa - 18 VS. 18"
    .mode
        min-width: 290px
</style>

<script setup lang="ts">
import { t } from '~/i18n';
import type { TooltipBinding } from '~/directives/tooltip';
import { SEASONS } from '~/assets/data/common';
import { GAME_MODES, GAME_MODE_LABELS } from '#shared/groupStats';

defineProps<{ ranking?: boolean }>();

const season = defineModel<string>('season', { default: 'all' });
const mode = defineModel<string>('mode', { default: 'all' });
const metric = defineModel<string>('metric', { default: DEFAULT_METRIC });
const minMatches = defineModel<string>('minMatches', { default: String(DEFAULT_MIN_MATCHES) });

const seasonOptions = [
    { label: 'All seasons', value: 'all' },
    ...SEASONS.filter(s => s.number != 'default').slice().reverse().map(s => ({ label: s.name, value: s.number })),
];
const modeOptions = [
    { label: 'All modes', value: 'all' },
    ...GAME_MODES.map(m => ({ label: GAME_MODE_LABELS[m], value: m })),
];
const metricOptions = RANKING_METRICS.map(m => ({ label: m.label, value: m.id }));
const minMatchesOptions = computed(() => MIN_MATCHES_OPTIONS.map(n => ({
    label: n ? t('At least {n} matches', { n }) : t('Any number of matches'),
    value: String(n),
})));

const metricIsRatio = computed(() => !!RANKING_METRICS.find(m => m.id == metric.value)?.ratio);
</script>
