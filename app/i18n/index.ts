import PT_BR from './pt-BR';
import { effectScope, ref, watch } from 'vue';

export type Locale = 'en' | 'pt-BR';

export const LOCALES: { id: Locale, label: string, name: string, htmlLang: string }[] = [
    { id: 'en', label: 'EN', name: 'English', htmlLang: 'en' },
    { id: 'pt-BR', label: 'PT', name: 'Português', htmlLang: 'pt-BR' },
];

/**
 * Translations for every locale other than English. The texts are keyed by the
 * original English text, so the source stays readable and a missing entry falls
 * back to English.
 */
const DICTIONARIES: Record<Exclude<Locale, 'en'>, Record<string, string>> = {
    'pt-BR': PT_BR,
};

const STORAGE_KEY = 'locale';

/**
 * The current locale. Module level on purpose: `t()` can then be called from
 * components, services and data helpers alike. The server always renders English
 * (prerendered pages), the client switches after the app is mounted.
 */
export const locale = ref<Locale>('en');

const reportedMissing = new Set<string>();

export type TranslationParams = Record<string, string | number | undefined | null>;

/**
 * Translates an English text to the current locale.
 * Placeholders like `{count}` are replaced by `params`.
 */
export function t(text: string, params?: TranslationParams): string {
    let result = text;

    if (locale.value !== 'en' && text) {
        const translated = DICTIONARIES[locale.value][text];
        if (translated !== undefined)
            result = translated;
        else if (import.meta.dev && import.meta.client && !reportedMissing.has(text)) {
            reportedMissing.add(text);
            console.warn(`[i18n] missing ${locale.value} translation:`, JSON.stringify(text));
        }
    }

    if (params)
        result = result.replace(/\{(\w+)\}/g, (match, key: string) =>
            params[key] === undefined || params[key] === null ? match : String(params[key]));

    return result;
}

/**
 * Picks the plural or singular form: `tn(count, '{count} match', '{count} matches')`.
 */
export function tn(count: number, singular: string, plural: string, params?: TranslationParams): string {
    return t(count === 1 ? singular : plural, { count, ...params });
}

/** BCP 47 tag of the current locale, for `toLocaleString` & co. */
export function intlLocale(): string {
    return locale.value === 'en' ? 'en-US' : locale.value;
}

export function setLocale(value: Locale) {
    locale.value = value;
}

function isLocale(value: unknown): value is Locale {
    return LOCALES.some(l => l.id === value);
}

/**
 * Restores the saved locale (or guesses it from the browser) and keeps
 * localStorage and `<html lang>` in sync with it. Client only.
 */
export function initLocale() {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (isLocale(saved))
        locale.value = saved;
    else if (navigator.languages?.some(l => l.toLowerCase().startsWith('pt')))
        locale.value = 'pt-BR';

    // detached scope: this may run inside a component that is unmounted when the
    // layout is rebuilt for the new locale, which would stop a plain watcher
    effectScope(true).run(() => watch(locale, value => {
        localStorage.setItem(STORAGE_KEY, value);
        document.documentElement.lang = LOCALES.find(l => l.id === value)!.htmlLang;
    }, { immediate: true }));
}

/**
 * Grammatical gender of heroes in Portuguese (English name as key). Heroes not
 * listed are masculine.
 */
const HERO_GENDERS: Record<string, 'f' | 'pl'> = {
    'Angela': 'f', 'Black Cat': 'f', 'Black Widow': 'f', 'Elsa Bloodstone': 'f', 'Emma Frost': 'f',
    'Hela': 'f', 'Invisible Woman': 'f', 'Jubilee': 'f', 'Luna Snow': 'f', 'Magik': 'f',
    'Mantis': 'f', 'Peni Parker': 'f', 'Phoenix': 'f', 'Psylocke': 'f', 'Rogue': 'f',
    'Scarlet Witch': 'f', 'Squirrel Girl': 'f', 'Storm': 'f', 'White Fox': 'f',
    'Cloak and Dagger': 'pl',
};

/**
 * Picks the form that agrees with the hero in a translated text: "Lendári[o|a|os]"
 * becomes "Lendário", "Lendária" or "Lendários". Texts without brackets are unchanged.
 */
export function genderize(text: string, heroName: string): string {
    const index = { f: 1, pl: 2 }[HERO_GENDERS[heroName] ?? ''] ?? 0;
    return text.replace(/\[([^\]|]*)\|([^\]|]*)\|([^\]|]*)\]/g, (_, m, f, pl) => [m, f, pl][index]);
}
