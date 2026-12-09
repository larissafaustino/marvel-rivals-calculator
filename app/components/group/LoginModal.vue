<template>
    <div class="modal">
        <h2>{{ mode == 'login' ? $t('Log in') : $t('Create account') }}</h2>
        <p class="modal-subtitle">
            {{ $t('Log in to share your stats with your group and see the hero rankings.') }}
        </p>
        <UiSeparator class="separator" />

        <form class="fields" @submit.prevent="submit">
            <label>
                <span>{{ $t('Username') }}</span>
                <input
                    ref="firstInput"
                    v-model="username"
                    class="input"
                    autocomplete="username"
                    autocapitalize="none"
                    spellcheck="false"
                    maxlength="24"
                    required
                />
            </label>

            <label v-if="mode == 'register'">
                <span>{{ $t('Display name') }}</span>
                <input v-model="displayName" class="input" autocomplete="nickname" maxlength="40" required />
            </label>

            <label>
                <span>{{ $t('Password') }}</span>
                <input
                    v-model="password"
                    class="input"
                    type="password"
                    :autocomplete="mode == 'login' ? 'current-password' : 'new-password'"
                    :minlength="mode == 'register' ? 6 : undefined"
                    required
                />
            </label>

            <label v-if="mode == 'register'">
                <span>{{ $t('Group code') }}</span>
                <input v-model="inviteCode" class="input" autocomplete="off" required />
            </label>

            <p v-if="mode == 'register'" class="hint">
                {{ $t('Usernames use 3 to 24 lowercase letters, numbers, dots, dashes or underscores. Passwords need at least 6 characters.') }}
            </p>

            <p v-if="error" class="error">{{ error }}</p>

            <!-- lets Enter submit the form -->
            <button type="submit" hidden />
        </form>

        <div class="buttons">
            <FormButton size="small" :disabled="busy" @click="submit">
                {{ mode == 'login' ? $t('Log in') : $t('Create account') }}
            </FormButton>
            <FormButton size="small" color-scheme="white" @click="$emit('cancel')">{{ $t('Cancel') }}</FormButton>
        </div>

        <button type="button" class="switch-mode" @click="toggleMode">
            {{ mode == 'login' ? $t("Don't have an account? Create one") : $t('Already have an account? Log in') }}
        </button>
    </div>
</template>

<style lang="sass" scoped>
.fields
    width: 100%
    max-width: 500px
    padding: 0 20px

    display: flex
    flex-direction: column
    gap: 14px

    label
        display: flex
        flex-direction: column
        gap: 4px

        span
            font-family: $font-bold
            text-transform: uppercase
            color: $dark

    .input
        width: 100%
        padding: 8px 16px
        background: #d6dcee

        border: 3px solid $light-blue-highlight
        outline: none

        font-size: 18px
        font-family: $font-body

        &:focus
            border-color: $dark

    .hint
        margin: 0
        font-size: 14px
        opacity: .75

    .error
        margin: 0
        color: #b3261e
        font-family: $font-bold

.switch-mode
    margin-top: 12px
    background: none
    border: none
    cursor: pointer

    font-family: $font-body
    font-size: 15px
    text-decoration: underline
    color: $dark
</style>

<script setup lang="ts">
import { t } from '~/i18n';

const emit = defineEmits(['confirm', 'cancel']);

const { login, register } = useAuth();

const mode = ref<'login' | 'register'>('login');
const username = ref('');
const displayName = ref('');
const password = ref('');
const inviteCode = ref('');
const error = ref('');
const busy = ref(false);

const firstInput = ref<HTMLInputElement | null>(null);
onMounted(() => firstInput.value?.focus());

function toggleMode() {
    mode.value = mode.value == 'login' ? 'register' : 'login';
    error.value = '';
}

async function submit() {
    if (busy.value)
        return;

    error.value = '';
    busy.value = true;
    try {
        if (mode.value == 'login')
            await login(username.value, password.value);
        else
            await register({
                username: username.value,
                displayName: displayName.value || username.value,
                password: password.value,
                inviteCode: inviteCode.value,
            });

        emit('confirm', true);
    }
    catch (e) {
        error.value = t(apiErrorMessage(e));
    }
    finally {
        busy.value = false;
    }
}
</script>
