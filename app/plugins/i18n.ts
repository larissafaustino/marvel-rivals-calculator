import { initLocale, locale, LOCALES, t, tn } from '~/i18n';

export default defineNuxtPlugin((nuxtApp) => {
    nuxtApp.vueApp.config.globalProperties.$t = t;
    nuxtApp.vueApp.config.globalProperties.$tn = tn;

    if (!import.meta.client)
        return;

    // keeps <html lang> in step with the locale (unhead would otherwise put back the 'en'
    // from nuxt.config on its next update); translate="no" stops the browser translator
    // from translating our Portuguese again
    useHead({
        htmlAttrs: {
            lang: () => LOCALES.find(l => l.id === locale.value)!.htmlLang,
            translate: () => locale.value === 'en' ? undefined : 'no',
        },
    });

    // Prerendered pages are in English: switch only once hydration is over, so it doesn't
    // mismatch (app.vue remounts the layout when the locale changes). 'app:mounted' is too
    // early: the root <Suspense> is still hydrating then, and remounting the layout inside it
    // leaves the page stuck, never interactive. Pages rendered on the client only can start
    // in the right locale straight away.
    if (nuxtApp.payload.serverRendered)
        nuxtApp.hooks.hookOnce('app:suspense:resolve', () => initLocale());
    else
        initLocale();
});

declare module 'vue' {
    interface ComponentCustomProperties {
        $t: typeof t,
        $tn: typeof tn,
    }
}
