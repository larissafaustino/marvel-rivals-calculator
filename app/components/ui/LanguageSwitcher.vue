<template>
    <div
        class="language-switcher"
        role="group"
        :aria-label="$t('Language')"
        v-tooltip="({
            text: $t('Change the <b>language</b>')
        } satisfies TooltipBinding)"
    >
        <button
            v-for="option in LOCALES"
            :key="option.id"

            type="button"
            :class="{ option: 1, selected: locale == option.id }"
            :lang="option.htmlLang"
            :title="option.name"
            :aria-pressed="locale == option.id"

            @click="setLocale(option.id)"
        >
            {{ option.label }}
        </button>
    </div>
</template>

<style lang="sass" scoped>
.language-switcher
    display: flex
    align-items: center

    border: 2px solid #bcc0cd55
    border-radius: 4px
    overflow: hidden

    .option
        padding: 4px 9px

        background: none
        border: none
        cursor: pointer

        font-family: $font-bold
        font-size: 16px
        line-height: 1
        color: #bcc0cd

        transition: background-color .15s, color .15s

        &.selected
            background-color: $color
            color: $dark

        &:not(.selected)
            +hover
                color: #fff
</style>

<script setup lang="ts">
import { LOCALES, locale, setLocale } from '~/i18n';
import type { TooltipBinding } from '~/directives/tooltip';
</script>
