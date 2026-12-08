<template>
    <div>
        <NuxtLoadingIndicator color="#fbdc2c" />
        <!-- keyed by locale: switching the language rebuilds the page, so text split by
             animations and values computed once in setup are rendered again -->
        <NuxtLayout :name="appLayout" :key="locale">
            <NuxtPage />
        </NuxtLayout>

        <ClientOnly>
            <ModalsDevloperLetter />

            <UiModalsInjector />
            <UiNotificationsInjector />
            <UiTooltipInjector />
        </ClientOnly>
    </div>
</template>

<style src="@/assets/style/components/notifications.sass"></style>

<script setup lang="ts">
import { updateUnknownHeroes, setupProfile } from './assets/data/common';
import { injectTexturesCss } from './assets/data/textures';
import { locale } from './i18n';

const route = useRoute();
const appLayout = computed(() => route.meta.layout ?? 'default');

injectTexturesCss();

onMounted(() => {
    setupProfile();
    updateUnknownHeroes();
});
</script>