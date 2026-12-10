import { intlLocale, t } from '~/i18n';
import { findStatSeason } from '#shared/groupStats';

/** "10.5" -> "S10.5 (Butcher's Blasphemy)", in PT "T10.5 (Blasfêmia do Carniceiro)", like the game. */
export function statSeasonLabel(value: string) {
    const season = findStatSeason(value);
    if (!season)
        return value;

    return t('S{number} ({name})', { number: season.number, name: t(season.name) });
}

/** 45296 -> "12h 34m" */
export function formatDuration(seconds: number) {
    const totalMinutes = Math.round(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (!hours)
        return `${minutes}m`;

    return `${hours.toLocaleString(intlLocale())}h ${String(minutes).padStart(2, '0')}m`;
}

/** 45296 -> "12:34" (value of the time inputs) */
export function durationToInput(seconds: number) {
    if (!seconds)
        return '';

    const totalMinutes = Math.round(seconds / 60);
    return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, '0')}`;
}

/**
 * Reads a time typed by the user: "12:34" (hours:minutes), "12h 34m", "12h",
 * "34m" or decimal hours ("12.5" / "12,5"). Empty is 0, invalid is NaN.
 */
export function parseDuration(text: string): number {
    const value = text.trim().toLowerCase();
    if (!value)
        return 0;

    let match = value.match(/^(\d+):([0-5]?\d)$/);
    if (match)
        return Number(match[1]) * 3600 + Number(match[2]) * 60;

    match = value.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?$/);
    if (match && (match[1] || match[2]))
        return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60;

    match = value.match(/^\d+(?:[.,]\d+)?$/);
    if (match)
        return Math.round(Number(value.replace(',', '.')) * 3600);

    return NaN;
}

/** Reads a whole number typed by the user, ignoring thousands separators. Empty is 0, invalid is NaN. */
export function parseCount(text: string): number {
    const value = text.trim().replace(/[\s.,]/g, '');
    if (!value)
        return 0;

    return /^\d+$/.test(value) ? Number(value) : NaN;
}

export function formatNumber(value: number, maximumFractionDigits = 0) {
    return value.toLocaleString(intlLocale(), { maximumFractionDigits });
}

export function formatPercent(value: number) {
    return value.toLocaleString(intlLocale(), { style: 'percent', maximumFractionDigits: 1 });
}
