import type { StatKey } from '#shared/groupStats';

/**
 * Reads the numbers of a screenshot of the game's career stats screen (one hero, one mode),
 * entirely in the browser with Tesseract.js (OCR). Nothing is uploaded anywhere.
 * The result only fills the stats editor: the user checks it before saving.
 */

/** Tesseract.js is loaded from a CDN only when a screenshot is read (it's a few MB). */
const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js';

/**
 * Labels of each stat as the game writes them (English and Portuguese), without accents,
 * lowercase. Longer labels first, so "damage blocked" wins over "damage".
 */
const LABELS: [StatKey, string[]][] = [
    ['damageBlocked', ['damage blocked', 'damage taken', 'dano bloqueado', 'dano recebido', 'dano sofrido']],
    ['finalHits', ['final hits', 'final hit', 'golpes finais', 'golpe final', 'abates finais', 'eliminacoes finais']],
    ['secondsPlayed', ['time played', 'playtime', 'play time', 'tempo de jogo', 'tempo jogado', 'tempo de partida']],
    ['wins', ['matches won', 'wins', 'victories', 'partidas vencidas', 'vitorias']],
    ['matches', ['matches played', 'matches', 'partidas jogadas', 'partidas']],
    ['mvps', ['mvp']],
    ['svps', ['svp']],
    ['kos', ['kos', 'k.o.s', 'kills', 'abates', 'nocautes', 'eliminacoes']],
    ['deaths', ['deaths', 'mortes']],
    ['assists', ['assists', 'assistencias']],
    ['healing', ['healing', 'heal', 'cura total', 'cura']],
    ['damage', ['total damage', 'hero damage', 'damage', 'dano total', 'dano']],
];

export type CareerValues = Partial<Record<StatKey, string>>;

function normalize(text: string) {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Time as the game shows it ("12h 34m", "12:34:56", "754m", "12.5h") -> "h:mm" for the editor. */
function readTime(text: string): string | null {
    let seconds: number | null = null;

    let m = text.match(/(\d+)\s*:\s*(\d{1,2})\s*:\s*(\d{1,2})/);
    if (m)
        seconds = +m[1]! * 3600 + +m[2]! * 60 + +m[3]!;

    if (seconds == null && (m = text.match(/(\d+(?:[.,]\d+)?)\s*h(?:rs?|oras?)?\b(?:\s*(\d+)\s*m)?/i)))
        seconds = Number(m[1]!.replace(',', '.')) * 3600 + Number(m[2] ?? 0) * 60;

    if (seconds == null && (m = text.match(/(\d+)\s*m(?:in)?\b/i)))
        seconds = +m[1]! * 60;

    if (seconds == null && (m = text.match(/(\d+)\s*:\s*(\d{1,2})\b/)))
        seconds = +m[1]! * 3600 + +m[2]! * 60;

    if (seconds == null)
        return null;

    const minutes = Math.round(seconds / 60);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/** First whole number of the text ("12,345", "12.345", "12 345"), ignoring percentages and ratios. */
function readCount(text: string): string | null {
    const cleaned = text.replace(/\d+(?:[.,]\d+)?\s*%/g, ' ');
    const m = cleaned.match(/\d{1,3}(?:[.,\s]\d{3})+(?!\d)|\d+/);
    return m ? m[0].replace(/[.,\s]/g, '') : null;
}

interface Found { key: StatKey, start: number, end: number }

/** Every label of a line, longest match at each position, without overlaps, in reading order. */
function findLabels(line: string): Found[] {
    const all: Found[] = [];
    for (const [key, labels] of LABELS)
        for (const label of labels) {
            const re = new RegExp(`(?<![a-z])${label.replace(/\./g, '\\.')}(?![a-z])`, 'g');
            for (const m of line.matchAll(re))
                all.push({ key, start: m.index!, end: m.index! + label.length });
        }

    all.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const found: Found[] = [];
    for (const f of all)
        if (!found.length || f.start >= found[found.length - 1]!.end)
            found.push(f);

    return found;
}

/**
 * Finds each label in the OCR lines and takes the value after it: on the same line up to
 * the next label, or on the next line when that line has only the value.
 */
export function parseCareerText(text: string): CareerValues {
    const lines = text.split('\n').map(l => normalize(l.trim())).filter(Boolean);
    const values: CareerValues = {};

    lines.forEach((line, i) => {
        const found = findLabels(line);
        found.forEach((f, j) => {
            if (values[f.key] !== undefined)
                return;

            const read = f.key == 'secondsPlayed' ? readTime : readCount;
            let value = read(line.slice(f.end, found[j + 1]?.start ?? line.length));

            const next = lines[i + 1];
            if (value == null && j == found.length - 1 && next && !findLabels(next).length)
                value = read(next);

            if (value != null)
                values[f.key] = value;
        });
    });

    return values;
}

/** Grayscale, light text on dark background turned into dark on light, and upscaled: OCR reads it much better. */
async function prepareImage(file: Blob) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.max(1, Math.min(3, 2400 / bitmap.width));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = image.data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4)
        sum += 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!;
    const invert = sum / (px.length / 4) < 128;

    for (let i = 0; i < px.length; i += 4) {
        let gray = 0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!;
        if (invert)
            gray = 255 - gray;
        px[i] = px[i + 1] = px[i + 2] = gray;
    }
    ctx.putImageData(image, 0, 0);

    return canvas;
}

export async function readCareerScreenshot(file: Blob): Promise<{ values: CareerValues, text: string }> {
    const Tesseract = (await import(/* @vite-ignore */ TESSERACT_URL)).default;
    const worker = await Tesseract.createWorker(['eng', 'por']);
    try {
        const { data } = await worker.recognize(await prepareImage(file));
        const text = String(data.text ?? '');
        return { values: parseCareerText(text), text };
    }
    finally {
        await worker.terminate();
    }
}
