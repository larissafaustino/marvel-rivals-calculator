/**
 * Keeps the site's own data (proficiency, achievements, costumes, profile...) of the
 * logged in player in the group database, so it follows her to other devices.
 *
 * The player uses a local account of her own (`p_<playerId>`, see useAccounts). Its values
 * are compared every few seconds with a fingerprint of what was last sent, so every way the
 * site writes data is covered; only changed keys are uploaded. Values changed on another
 * device are downloaded when the site opens and when the tab gets focus again.
 */
import { t } from '~/i18n';
import ConfirmModal from '~/components/modals/ConfirmModal.vue';
import type { GroupPlayer } from './useAuth';

const CLOUD_ACCOUNT_PREFIX = 'p_';
const META_KEY_PREFIX = 'cloud_sync_meta:';
const PUSH_INTERVAL = 5_000;
const PULL_ON_FOCUS_AFTER = 60_000;

interface SyncMeta {
    /** Fingerprint of each value as last sent to / received from the server. */
    hashes: Record<string, string>
    /** Server timestamp (unix seconds) of each value we already have. */
    known: Record<string, number>
}

interface ServerEntry {
    key: string
    value: string
    updatedAt: number
}

export function cloudAccountId(playerId: number) {
    return `${CLOUD_ACCOUNT_PREFIX}${playerId}`;
}

export function isCloudAccount(accountId: string) {
    return accountId.startsWith(CLOUD_ACCOUNT_PREFIX);
}

/** FNV-1a: a cheap fingerprint, only used to notice changes. */
function hash(text: string) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return `${(h >>> 0).toString(36)}.${text.length}`;
}

function readMeta(accountId: string): SyncMeta {
    try {
        const parsed = JSON.parse(localStorage.getItem(META_KEY_PREFIX + accountId) ?? '');
        if (parsed?.hashes && parsed?.known)
            return parsed;
    }
    catch {}
    return { hashes: {}, known: {} };
}

function writeMeta(accountId: string, meta: SyncMeta) {
    localStorage.setItem(META_KEY_PREFIX + accountId, JSON.stringify(meta));
}

async function fetchEntries() {
    return (await $fetch<{ entries: ServerEntry[] }>('/api/me/data')).entries;
}

/** Replaces the local data of an account with the server's. */
function storeEntries(accountId: string, entries: ServerEntry[]) {
    clearAccountData(accountId);
    const meta: SyncMeta = { hashes: {}, known: {} };
    for (const entry of entries) {
        localStorage.setItem(accountStorageKey(entry.key, accountId), entry.value);
        meta.hashes[entry.key] = hash(entry.value);
        meta.known[entry.key] = entry.updatedAt;
    }
    writeMeta(accountId, meta);
}

let syncing: { accountId: string, timer: ReturnType<typeof setInterval> } | null = null;
let pushing: Promise<void> | null = null;
let lastPull = 0;

/** Uploads the values that changed since the last sync. */
async function push(keepalive = false) {
    if (!syncing)
        return;
    if (pushing)
        return pushing;

    const { accountId } = syncing;
    const meta = readMeta(accountId);
    const entries = getAccountStorageEntries(accountId);

    const set: Record<string, string> = {};
    for (const [key, value] of entries)
        if (meta.hashes[key] !== hash(value))
            set[key] = value;

    const present = new Set(entries.map(([key]) => key));
    const remove = Object.keys(meta.hashes).filter(key => !present.has(key));

    if (!Object.keys(set).length && !remove.length)
        return;

    pushing = (async () => {
        try {
            const body = JSON.stringify({ set, remove });
            const { updatedAt } = keepalive
                // the page is closing: fetch with keepalive outlives it
                ? await fetch('/api/me/data', { method: 'PUT', body, keepalive: true, headers: { 'content-type': 'application/json' } }).then(r => r.json())
                : await $fetch<{ updatedAt: number }>('/api/me/data', { method: 'PUT', body: { set, remove } });

            const latest = readMeta(accountId);
            for (const [key, value] of Object.entries(set)) {
                latest.hashes[key] = hash(value);
                latest.known[key] = updatedAt;
            }
            for (const key of remove) {
                delete latest.hashes[key];
                delete latest.known[key];
            }
            writeMeta(accountId, latest);
        }
        catch {
            // offline or logged out: the changes stay pending and are sent next time
        }
        finally {
            pushing = null;
        }
    })();

    return pushing;
}

/** Downloads values changed on other devices and applies them to the open page. */
async function pull() {
    if (!syncing)
        return;

    const { accountId } = syncing;
    lastPull = Date.now();

    let entries: ServerEntry[];
    try {
        entries = await fetchEntries();
    }
    catch {
        return;
    }

    const meta = readMeta(accountId);
    let changed = false;

    for (const entry of entries) {
        if ((meta.known[entry.key] ?? 0) >= entry.updatedAt)
            continue;

        // newer on the server: the other device wins
        localStorage.setItem(accountStorageKey(entry.key, accountId), entry.value);
        meta.hashes[entry.key] = hash(entry.value);
        meta.known[entry.key] = entry.updatedAt;
        changed = true;
    }

    // removed on another device
    const onServer = new Set(entries.map(e => e.key));
    for (const key of Object.keys(meta.known)) {
        if (onServer.has(key))
            continue;
        localStorage.removeItem(accountStorageKey(key, accountId));
        delete meta.hashes[key];
        delete meta.known[key];
        changed = true;
    }

    writeMeta(accountId, meta);

    if (changed)
        resetLocalStorageCache();
}

function onVisibilityChange() {
    if (document.visibilityState === 'hidden')
        push(true);
    else if (Date.now() - lastPull > PULL_ON_FOCUS_AFTER)
        push().then(pull);
}

function onPageHide() {
    push(true);
}

function startSync(accountId: string) {
    if (syncing?.accountId === accountId)
        return;
    stopSync();

    syncing = { accountId, timer: setInterval(() => push(), PUSH_INTERVAL) };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);

    pull().then(() => push());
}

function stopSync() {
    if (!syncing)
        return;

    clearInterval(syncing.timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    syncing = null;
}

/**
 * Right after logging in: moves to the player's own account, downloading her data,
 * or (first time) offering to upload the data of the account in use.
 */
async function enterCloudAccount(player: GroupPlayer) {
    const cloudId = cloudAccountId(player.id);
    const currentId = getActiveAccountId();
    if (currentId === cloudId) {
        startSync(cloudId);
        return;
    }

    let entries: ServerEntry[];
    try {
        entries = await fetchEntries();
    }
    catch {
        return;
    }

    if (!entries.length) {
        const currentEntries = getAccountStorageEntries(currentId);
        let upload = false;

        if (currentEntries.length) {
            const { openModal } = useModalManager();
            upload = await openModal(ConfirmModal, {
                title: t('Save your data in the group'),
                message: t('Your group account has no proficiency, achievement or costume data yet. Do you want to send the data of the account in use now? It will be available on any device you log in.'),
            }).promise.then(() => true).catch(() => false);
        }

        clearAccountData(cloudId);
        writeMeta(cloudId, { hashes: {}, known: {} });

        if (upload) {
            for (const [key, value] of currentEntries)
                localStorage.setItem(accountStorageKey(key, cloudId), value);

            // sent by the first sync after the reload
        }
    }
    else {
        storeEntries(cloudId, entries);
    }

    activateAccount(cloudId);
}

/** After logging out: leaves the player's account for a local one. */
async function leaveCloudAccount() {
    stopSync();

    const currentId = getActiveAccountId();
    if (!isCloudAccount(currentId))
        return;

    const localId = getAccountIds().find(id => !isCloudAccount(id));
    if (localId)
        activateAccount(localId);
    else
        useAccounts().createAccount();
}

/** Sends pending changes now (e.g. before logging out). */
export function flushCloudSync() {
    return push();
}

/** Called once by the cloud-sync plugin. */
export function setupCloudSync() {
    const { player, refresh } = useAuth();

    refresh().then(() => {
        // page load: sync only when the player's own account is the one in use
        const current = player.value;
        if (current) {
            const cloudId = cloudAccountId(current.id);
            if (getActiveAccountId() === cloudId)
                startSync(cloudId);
            // logged in (e.g. before this feature existed) but this browser never got her account
            else if (!getAccountIds().includes(cloudId))
                enterCloudAccount(current);
        }

        watch(player, (now, before) => {
            if (now && !before)
                enterCloudAccount(now);
            else if (!now && before)
                leaveCloudAccount();
        });
    });
}
