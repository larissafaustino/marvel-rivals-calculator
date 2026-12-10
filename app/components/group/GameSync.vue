<template>
    <div class="game-sync group-panel">
        <label class="uid">
            <span>{{ $t('Game UID') }}</span>
            <input
                v-model="uid"
                class="input"
                inputmode="numeric"
                maxlength="20"
                placeholder="539549677"
                :disabled="busy"
                @keydown.enter="saveUid"
            />
        </label>
        <FormButton
            v-if="uidChanged"
            size="small"
            color-scheme="white"
            :disabled="busy || !uidValid"
            @click="saveUid"
        >
            {{ $t('Save') }}
        </FormButton>

        <FormButton
            size="small"
            :disabled="busy || !gameUid || uidChanged"
            v-tooltip="({ text: $t('Fetches the stats of season {season} from MarvelRivalsAPI.com. The career profile must be public in the game.', { season: targetSeason.number }) } satisfies TooltipBinding)"
            @click="sync"
        >
            {{ busy ? $t('Updating...') : $t('Update from the game') }}
        </FormButton>

        <small v-if="syncedAt" class="synced">
            {{ $t('Last fetched on {date}.', { date: new Date(syncedAt * 1000).toLocaleString(intlLocale()) }) }}
        </small>
    </div>
</template>

<style lang="sass" scoped>
.game-sync
    width: calc(100% - 40px)
    max-width: 1060px
    margin: 0 0 16px
    padding: 10px 20px

    display: flex
    flex-wrap: wrap
    align-items: center
    gap: 10px
    color: $dark

    .uid
        display: flex
        align-items: center
        gap: 8px

        span
            font-family: $font-bold
            font-size: 14px
            text-transform: uppercase

    .input
        width: 140px
        padding: 4px 8px
        background: #d6dcee

        border: 2px solid $light-blue-highlight
        outline: none

        font-size: 16px
        font-family: $font-body

        &:focus
            border-color: $dark

    .synced
        opacity: .75
</style>

<script setup lang="ts">
import { intlLocale, t } from '~/i18n';
import type { TooltipBinding } from '~/directives/tooltip';
import { currentStatSeason, findStatSeason } from '#shared/groupStats';

const props = defineProps<{
    username: string
    gameUid: string | null
    syncedAt: number | null
    /** Season selected in the filters, or "all". */
    season: string
}>();
const emit = defineEmits<{ updated: [] }>();

const { notify } = useNotificationManager();

const uid = ref(props.gameUid ?? '');
watch(() => props.gameUid, value => uid.value = value ?? '');

const uidValid = computed(() => /^\d{0,20}$/.test(uid.value.trim()));
const uidChanged = computed(() => uid.value.trim() != (props.gameUid ?? ''));

/** The filtered season, else the one being played now. */
const targetSeason = computed(() => findStatSeason(props.season) ?? currentStatSeason());

const busy = ref(false);

async function saveUid() {
    if (!uidChanged.value || !uidValid.value)
        return;

    busy.value = true;
    try {
        await $fetch(`/api/players/${encodeURIComponent(props.username)}/game-uid`, {
            method: 'PUT',
            body: { gameUid: uid.value.trim() },
        });
        emit('updated');
    }
    catch (e) {
        notify(t(apiErrorMessage(e)), 4000, { image: 'close', color: '#b3261e' });
    }
    finally {
        busy.value = false;
    }
}

async function sync() {
    busy.value = true;
    try {
        const res = await $fetch<{ heroes: number, unknownHeroes: string[] }>(
            `/api/players/${encodeURIComponent(props.username)}/sync`,
            { method: 'POST', body: { season: targetSeason.value.value } },
        );
        notify(t('{count} heroes updated from the game.', { count: res.heroes }), 4000, { image: 'check', color: '#458a14' });
        if (res.unknownHeroes.length)
            notify(t('Heroes not recognized: {names}', { names: res.unknownHeroes.join(', ') }), 6000, { image: 'close', color: '#b3261e' });
        emit('updated');
    }
    catch (e) {
        notify(t(apiErrorMessage(e)), 5000, { image: 'close', color: '#b3261e' });
    }
    finally {
        busy.value = false;
    }
}
</script>
