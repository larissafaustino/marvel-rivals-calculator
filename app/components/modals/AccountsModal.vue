<template>
    <div class="modal">
        <h2>Accounts</h2>
        <p class="modal-subtitle">
            Each account keeps its own heroes, cosmetics, achievements and profile.<br/>
            <i>Every browser tab can stay on a different account.</i>
        </p>
        <UiSeparator class="separator" />

        <ul class="accounts">
            <li
                v-for="account in accounts"
                :key="account.id"
                :class="{ active: account.isActive }"
            >
                <div class="account-name">
                    <span class="name">{{ account.name }}</span>
                    <span v-if="account.isActive" class="tag">Current</span>
                </div>

                <div class="account-actions">
                    <FormButton
                        v-if="!account.isActive"
                        size="tiny"
                        @click="switchAccount(account.id)"
                    >
                        Switch
                    </FormButton>
                    <div
                        v-if="accounts.length > 1"
                        class="delete"
                        @click="confirmDelete(account)"
                        v-tooltip="({ text: 'Delete account', icon: 'mouseLeft' } satisfies TooltipBinding)"
                    >
                        <Tex image="delete" width="24px" height="24px" color="#454658" />
                    </div>
                </div>
            </li>
        </ul>

        <div class="buttons">
            <FormButton size="small" @click="createAccount">
                New Account
            </FormButton>
            <FormButton size="small" color-scheme="white" @click="$emit('cancel')">Close</FormButton>
        </div>
    </div>
</template>

<style lang="sass" scoped>
.accounts
    width: 100%
    max-width: 650px
    padding: 0 20px
    margin: 0

    list-style: none

    display: flex
    flex-direction: column
    gap: 8px

    li
        display: flex
        align-items: center
        justify-content: space-between
        gap: 10px

        min-height: 56px
        padding: 8px 15px

        background: #d6dcee
        border: 3px solid transparent

        &.active
            border: 3px solid $light-blue-highlight

    .account-name
        min-width: 0
        display: flex
        align-items: center
        gap: 10px

        .name
            font-size: 22px
            font-family: $font-body
            white-space: nowrap
            overflow: hidden
            text-overflow: ellipsis

        .tag
            flex-shrink: 0
            padding: 2px 8px

            background: $dark
            color: #fff

            font-size: 14px
            font-family: $font-body
            text-transform: uppercase

    .account-actions
        flex-shrink: 0
        display: flex
        align-items: center
        gap: 8px

        .delete
            padding: 3px
            border: 2px solid transparent
            cursor: pointer

            +hover
                border: 2px solid $dark
</style>

<script setup lang="ts">
import type { TooltipBinding } from '~/directives/tooltip';
import ConfirmModal from './ConfirmModal.vue';

defineEmits(['confirm', 'cancel']);

const { accounts, switchAccount, createAccount, deleteAccount } = useAccounts();
const { openModal } = useModalManager();
const { notify } = useNotificationManager();

function confirmDelete(account: { id: string, name: string, isActive: boolean }) {
    openModal(ConfirmModal, {
        title: 'Delete Account',
        message: `Are you sure you want to delete the account "${account.name}" and all of its data? This action is irreversible.`,
    })
    .promise
    .then(() => {
        if (deleteAccount(account.id) && !account.isActive)
            notify(`The account "${account.name}" was deleted.`, 3000, { image: 'check', color: '#458a14' });
    })
    .catch(() => null);
}
</script>
