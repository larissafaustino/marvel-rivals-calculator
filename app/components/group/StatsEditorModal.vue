<template>
    <div class="modal">
        <h2 v-html="$t('Stats of <b>{name}</b>', { name: displayName })" />
        <p v-if="!isOwnProfile" class="modal-subtitle warning">
            {{ $t('This is not your profile: saving will ask for confirmation twice.') }}
        </p>
        <UiSeparator class="separator" />

        <div class="selectors">
            <FormDropdown
                :options="heroOptions"
                v-model="heroId"
                :placeholder="$t('Choose a hero')"
                search
                small
            />
            <FormDropdown
                :options="seasonOptions"
                v-model="season"
                class="season-select"
                small
                fit-content
            />
        </div>

        <div class="rank-row">
            <span>{{ $t('Highest competitive rank in {season}', { season: statSeasonLabel(season) }) }}</span>
            <FormDropdown
                :options="rankOptions"
                v-model="rankDraft"
                class="rank-select"
                small
                fit-content
                opened-direction="down"
            />
        </div>

        <div v-if="heroId && hiddenModeOptions.length" class="rank-row">
            <span>{{ $t('Other game modes') }}</span>
            <FormDropdown
                :options="hiddenModeOptions"
                v-model="modeToAdd"
                :placeholder="$t('Add mode')"
                class="mode-select"
                small
                fit-content
                opened-direction="down"
            />
        </div>

        <div v-if="heroId" class="rank-row">
            <span>{{ $t('Fill from a screenshot of the career stats') }}</span>
            <FormDropdown
                :options="screenshotModeOptions"
                v-model="screenshotMode"
                class="screenshot-mode-select"
                small
                fit-content
                opened-direction="down"
            />
            <FormButton
                size="small"
                color-scheme="white"
                :disabled="reading"
                v-tooltip="({ text: $t('Choose or paste (Ctrl+V) a screenshot of the hero\'s career stats in this mode. The numbers are read in your browser; check them before saving.') } satisfies TooltipBinding)"
                @click="fileInput?.click()"
            >
                {{ reading ? $t('Reading...') : $t('Choose image') }}
            </FormButton>
            <input ref="fileInput" type="file" accept="image/*" hidden @change="onScreenshotFile" />
        </div>

        <div class="grid-wrapper">
            <table class="grid">
                <thead>
                    <tr>
                        <th />
                        <th v-for="m in visibleModes" :key="m">{{ $t(GAME_MODE_LABELS[m]) }}</th>
                        <th class="total">{{ $t('Total') }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="field in STAT_FIELDS" :key="field.key">
                        <th>
                            {{ $t(field.label) }}
                            <small v-if="field.kind == 'time'">{{ $t('(h:mm)') }}</small>
                        </th>
                        <td v-for="m in visibleModes" :key="m">
                            <input
                                v-model="currentDraft[m][field.key]"
                                :class="{ input: 1, invalid: isInvalid(m, field.key) }"
                                :disabled="!heroId"
                                :inputmode="field.kind == 'time' ? 'text' : 'numeric'"
                                :placeholder="field.kind == 'time' ? '0:00' : '0'"
                                :aria-label="`${$t(field.label)} - ${$t(GAME_MODE_LABELS[m])}`"
                            />
                        </td>
                        <td class="total">{{ formatTotal(field.key) }}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <p class="hint">
            {{ $t('Time accepts "12:30", "12h 30m" or decimal hours ("12.5"). Empty fields count as 0.') }}
        </p>

        <ul v-if="problems.length" class="problems">
            <li v-for="problem in problems" :key="problem">{{ problem }}</li>
        </ul>

        <div class="buttons">
            <FormButton size="small" :disabled="busy || !dirty" @click="save">
                {{ $t('Save') }}
            </FormButton>
            <FormButton size="small" color-scheme="white" @click="$emit('cancel')">{{ $t('Cancel') }}</FormButton>
        </div>
    </div>
</template>

<style lang="sass" scoped>
.warning
    color: #b3261e
    font-family: $font-bold

.rank-row
    width: 100%
    max-width: 860px
    padding: 0 20px 12px

    display: flex
    flex-wrap: wrap
    align-items: center
    gap: 10px

    color: $dark
    font-family: $font-bold

    .rank-select
        min-width: 170px

    .mode-select
        min-width: 290px

    .screenshot-mode-select
        min-width: 200px

.selectors
    width: 100%
    max-width: 860px
    padding: 0 20px 12px

    display: flex
    flex-wrap: wrap
    gap: 10px

    > :first-child
        flex-grow: 1

    .season-select
        min-width: 290px

.grid-wrapper
    width: 100%
    max-width: 860px
    padding: 0 20px
    overflow-x: auto

.grid
    width: 100%
    border-collapse: collapse
    color: $dark

    th, td
        padding: 3px 5px

    thead th
        font-family: $font-bold
        font-size: 14px
        text-transform: uppercase

    tbody th
        text-align: left
        white-space: nowrap
        font-family: $font-bold
        font-size: 15px

        small
            font-family: $font-body
            opacity: .7

    .total
        text-align: right
        white-space: nowrap
        font-family: $font-bold

    .input
        width: 100%
        min-width: 80px
        padding: 4px 8px
        background: #d6dcee

        border: 2px solid $light-blue-highlight
        outline: none

        font-size: 16px
        font-family: $font-body
        text-align: right

        &:focus
            border-color: $dark

        &:disabled
            opacity: .5

        &.invalid
            border-color: #b3261e
            background: #f6d6d4

.hint
    margin: 8px 20px 0
    max-width: 660px
    font-size: 13px
    opacity: .75

.problems
    margin: 8px 20px 0
    color: #b3261e
    font-family: $font-bold
</style>

<script setup lang="ts">
import { t } from '~/i18n';
import { HERO_LIST } from '~/assets/data/heroes';
import {
    COMPETITIVE_RANKS, STAT_SEASONS, currentStatSeason, GAME_MODES, GAME_MODE_LABELS, MAIN_GAME_MODES, STAT_FIELDS, sumStats, validateStats,
    type GameMode, type HeroStatRow, type StatKey, type StatValues,
} from '#shared/groupStats';
import ConfirmModal from '~/components/modals/ConfirmModal.vue';
import type { TooltipBinding } from '~/directives/tooltip';
import { readCareerScreenshot } from '~/utils/careerScreenshot';

const props = defineProps<{
    username: string
    displayName: string
    isOwnProfile: boolean
    heroId?: string
    season?: string
    rows: HeroStatRow[]
    ranks?: { season: string, rank: number }[]
}>();

const emit = defineEmits(['confirm', 'cancel']);

const { openModal } = useModalManager();
const { notify } = useNotificationManager();


const heroId = ref(props.heroId ?? '');
const season = ref(props.season ?? currentStatSeason().value);

const heroOptions = computed(() => HERO_LIST
    .map(h => ({
        label: h.name,
        value: h.id,
        leftIcon: { url: useHeroImage('head', h).value },
    }))
    .sort((a, b) => t(a.label).localeCompare(t(b.label))));

const seasonOptions = computed(() => STAT_SEASONS.map(s => ({ label: statSeasonLabel(s.value), value: s.value })));

/* drafts: what is typed, per hero and season, so switching keeps the edits */

type Draft = Record<GameMode, Record<StatKey, string>>;

const drafts = reactive<Record<string, Draft>>({});
const originals: Record<string, string> = {};

function draftKey() {
    return `${heroId.value}|${season.value}`;
}

function toInput(key: StatKey, value: number) {
    if (!value)
        return '';

    return key == 'secondsPlayed' ? durationToInput(value) : String(value);
}

function ensureDraft(): Draft {
    const key = draftKey();
    if (!drafts[key]) {
        const draft = {} as Draft;
        for (const m of GAME_MODES) {
            const row = props.rows.find(r => r.heroId == heroId.value && r.season == season.value && r.mode == m);
            draft[m] = Object.fromEntries(STAT_FIELDS.map(f => [f.key, toInput(f.key, row?.[f.key] ?? 0)])) as Record<StatKey, string>;
        }
        drafts[key] = draft;
        originals[key] = JSON.stringify(draft);
    }

    return drafts[key]!;
}

// creates the draft of the selected hero/season before it is rendered
watch([heroId, season], () => {
    if (heroId.value)
        ensureDraft();
}, { immediate: true });

// without a hero the grid is shown empty and disabled
const blankDraft = Object.fromEntries(GAME_MODES.map(m => [m, Object.fromEntries(STAT_FIELDS.map(f => [f.key, '']))])) as Draft;
const currentDraft = computed(() => heroId.value ? drafts[draftKey()] ?? ensureDraft() : blankDraft);

function parseField(key: StatKey, text: string) {
    return key == 'secondsPlayed' ? parseDuration(text) : parseCount(text);
}

function isInvalid(mode: GameMode, key: StatKey) {
    return Number.isNaN(parseField(key, currentDraft.value[mode][key]));
}

function parseDraft(draft: Draft): Record<GameMode, StatValues> {
    return Object.fromEntries(GAME_MODES.map(m => [
        m,
        Object.fromEntries(STAT_FIELDS.map(f => [f.key, parseField(f.key, draft[m][f.key])])) as StatValues,
    ])) as Record<GameMode, StatValues>;
}

function formatTotal(key: StatKey) {
    const total = sumStats(Object.values(parseDraft(currentDraft.value)).filter(s => !Number.isNaN(s[key])))[key];
    if (Number.isNaN(total))
        return '—';

    return key == 'secondsPlayed' ? formatDuration(total) : formatNumber(total);
}

/* game modes: the main ones, the ones with data and the ones added by hand */

const addedModes = ref<GameMode[]>([]);
const modeToAdd = ref('');

watch([heroId, season], () => addedModes.value = []);

const visibleModes = computed(() => GAME_MODES.filter(m =>
    MAIN_GAME_MODES.includes(m)
 || addedModes.value.includes(m)
 || Object.values(currentDraft.value[m]).some(v => v.trim() != '')));

const hiddenModeOptions = computed(() => GAME_MODES
    .filter(m => !visibleModes.value.includes(m))
    .map(m => ({ label: GAME_MODE_LABELS[m], value: m })));

watch(modeToAdd, (mode) => {
    if (!mode)
        return;
    addedModes.value.push(mode as GameMode);
    nextTick(() => modeToAdd.value = '');
});

/* filling from a screenshot of the game's career stats */

const screenshotMode = ref<string>('competitive');
const screenshotModeOptions = GAME_MODES.map(m => ({ label: GAME_MODE_LABELS[m], value: m }));
const fileInput = ref<HTMLInputElement | null>(null);
const reading = ref(false);

async function fillFromScreenshot(file: Blob) {
    if (!heroId.value || reading.value)
        return;

    reading.value = true;
    try {
        const { values } = await readCareerScreenshot(file);
        const mode = screenshotMode.value as GameMode;
        const keys = Object.keys(values) as StatKey[];
        if (!keys.length) {
            notify(t('No stats found in the image.'), 4000, { image: 'close', color: '#b3261e' });
            return;
        }

        const draft = currentDraft.value[mode];
        for (const key of keys)
            draft[key] = values[key]!;
        if (!visibleModes.value.includes(mode))
            addedModes.value.push(mode);

        const missing = STAT_FIELDS.filter(f => !values[f.key]).map(f => t(f.label));
        notify(
            missing.length
                ? t('{count} values read. Not found: {fields}', { count: keys.length, fields: missing.join(', ') })
                : t('{count} values read. Check them before saving.', { count: keys.length }),
            6000,
            { image: 'check', color: '#458a14' },
        );
    }
    catch (e) {
        console.error(e);
        notify(t('Could not read the image.'), 4000, { image: 'close', color: '#b3261e' });
    }
    finally {
        reading.value = false;
    }
}

function onScreenshotFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file)
        fillFromScreenshot(file);
}

function onPaste(event: ClipboardEvent) {
    const file = [...(event.clipboardData?.items ?? [])].find(i => i.type.startsWith('image/'))?.getAsFile();
    if (file && heroId.value) {
        event.preventDefault();
        fillFromScreenshot(file);
    }
}
onMounted(() => window.addEventListener('paste', onPaste));
onBeforeUnmount(() => window.removeEventListener('paste', onPaste));

const changedKeys = computed(() => Object.keys(drafts).filter(k => JSON.stringify(drafts[k]) != originals[k]));

/* competitive rank of each season (shared by every hero) */

const rankOptions = [
    { label: 'No rank', value: '0' },
    ...COMPETITIVE_RANKS.map((_, idx) => ({ label: rankName(idx + 1), value: String(idx + 1) })).reverse(),
];

const originalRanks = Object.fromEntries((props.ranks ?? []).map(r => [r.season, String(r.rank)]));
const rankDrafts = reactive<Record<string, string>>({ ...originalRanks });

const rankDraft = computed({
    get: () => rankDrafts[season.value] ?? '0',
    set: (value: string) => rankDrafts[season.value] = value,
});

const changedRanks = computed(() => Object.fromEntries(Object.entries(rankDrafts)
    .filter(([seasonNumber, value]) => value != (originalRanks[seasonNumber] ?? '0'))
    .map(([seasonNumber, value]) => [seasonNumber, Number(value)])));

const dirty = computed(() => changedKeys.value.length > 0 || Object.keys(changedRanks.value).length > 0);

/** Problems of every edited hero/season, in the user's language. */
const problems = computed(() => {
    const list: string[] = [];
    for (const key of changedKeys.value) {
        const [hero, seasonNumber] = key.split('|');
        const heroName = t(HERO_LIST.find(h => h.id == hero)?.name ?? hero!);
        const seasonName = statSeasonLabel(seasonNumber!);
        const parsed = parseDraft(drafts[key]!);

        for (const m of GAME_MODES) {
            const where = `${heroName} · ${seasonName} · ${t(GAME_MODE_LABELS[m])}`;
            if (STAT_FIELDS.some(f => Number.isNaN(parsed[m][f.key])))
                list.push(`${where}: ${t('Some values are not valid numbers.')}`);
            else
                for (const problem of validateStats(parsed[m]))
                    list.push(`${where}: ${t(problem)}`);
        }
    }
    return list;
});

/* saving */

const busy = ref(false);

async function confirmTwice() {
    const name = props.displayName;
    await openModal(ConfirmModal, {
        title: t('Editing another profile'),
        message: t('You are editing the stats of <b>{name}</b>, not your own. Do you want to continue?', { name }),
    }).promise;
    await openModal(ConfirmModal, {
        title: t('Are you sure?'),
        message: t('Confirm saving the changes to the profile of <b>{name}</b>?', { name }),
    }).promise;
}

async function save() {
    if (busy.value || !dirty.value)
        return;
    if (problems.value.length) {
        notify(t('Fix the highlighted values before saving.'), 3000, { image: 'close', color: '#b3261e' });
        return;
    }

    if (!props.isOwnProfile) {
        try {
            await confirmTwice();
        }
        catch {
            return;
        }
    }

    busy.value = true;
    try {
        // one request per edited hero
        const requests: Record<string, (StatValues & { season: string, mode: GameMode })[]> = {};
        for (const key of changedKeys.value) {
            const [hero, seasonNumber] = key.split('|') as [string, string];
            const parsed = parseDraft(drafts[key]!);
            for (const m of GAME_MODES)
                (requests[hero] ??= []).push({ season: seasonNumber, mode: m, ...parsed[m] });
        }

        if (Object.keys(changedRanks.value).length)
            await $fetch(`/api/players/${encodeURIComponent(props.username)}/ranks`, {
                method: 'PUT',
                body: { ranks: changedRanks.value },
            });

        for (const [hero, rows] of Object.entries(requests))
            await $fetch(`/api/players/${encodeURIComponent(props.username)}/stats/${encodeURIComponent(hero)}`, {
                method: 'PUT',
                body: { rows },
            });

        notify(t('Stats saved!'), 3000, { image: 'check', color: '#458a14' });
        emit('confirm', true);
    }
    catch (e) {
        notify(t(apiErrorMessage(e)), 4000, { image: 'close', color: '#b3261e' });
    }
    finally {
        busy.value = false;
    }
}
</script>
