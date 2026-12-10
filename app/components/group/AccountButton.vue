<template>
    <ClientOnly>
        <button
            v-if="available"
            type="button"
            :class="{ 'account-button': 1, logged: !!player }"
            v-tooltip="({
                text: player ? $t('Logged in as <b>{name}</b>. Click to log out.', { name: player.displayName }) : $t('<b>Log in</b> to your group')
            } satisfies TooltipBinding)"
            @click="onClick"
        >
            {{ player ? player.displayName : $t('Log in') }}
        </button>
    </ClientOnly>
</template>

<style lang="sass" scoped>
.account-button
    max-width: 140px
    padding: 4px 9px

    overflow: hidden
    white-space: nowrap
    text-overflow: ellipsis

    background: none
    border: 2px solid #bcc0cd55
    border-radius: 4px
    cursor: pointer

    font-family: $font-bold
    font-size: 16px
    line-height: 1
    color: #bcc0cd

    transition: background-color .15s, color .15s

    &.logged
        background-color: $color
        color: $dark

    +hover
        color: #fff
</style>

<script setup lang="ts">
import { t } from '~/i18n';
import type { TooltipBinding } from '~/directives/tooltip';
import ConfirmModal from '~/components/modals/ConfirmModal.vue';
import LoginModal from './LoginModal.vue';

const { player, available, logout } = useAuth();
const { openModal } = useModalManager();
const { notify } = useNotificationManager();

function onClick() {
    if (!player.value) {
        openModal(LoginModal).promise
            .then(() => notify(t('Welcome, {name}!', { name: player.value?.displayName ?? '' }), 3000, { image: 'check', color: '#458a14' }))
            .catch(() => null);
        return;
    }

    openModal(ConfirmModal, {
        title: t('Log out'),
        message: t('Do you want to log out of <b>{name}</b>?', { name: player.value.displayName }),
    }).promise
        .then(async () => {
            // send what is still pending while the session is valid
            await flushCloudSync();
            await logout();
        })
        .catch(() => null);
}
</script>
