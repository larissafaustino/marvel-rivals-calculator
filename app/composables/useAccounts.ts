/**
 * Multi-account support.
 *
 * Every account-scoped value lives in localStorage under `acc_<accountId>:<key>`.
 * Global values (preferences, unknown/custom heroes, the account registry itself)
 * keep their plain key and are shared by every account.
 *
 * The active account is resolved once per page load: first from sessionStorage
 * (so each browser tab can stay on its own account), then from the registry's
 * last used account. Switching accounts reloads the page so every cached
 * store is rebuilt from the new account's data.
 */

export interface Account {
    id: string
    createdAt: number
}

interface AccountsRegistry {
    activeId: string
    accounts: Account[]
}

export const ACCOUNTS_STORAGE_KEY = 'accounts';
const SESSION_ACTIVE_ACCOUNT_KEY = 'active_account';
const ACCOUNT_KEY_PREFIX = 'acc_';
const DEFAULT_ACCOUNT_ID = 'main';

/** Keys whose value belongs to a single account. */
export const ACCOUNT_SCOPED_KEYS = [
    'profile',
    'achievements',
    'achievements-my-list',
    'nameplates_owned',
    'frames_owned',
    'favourite_heroes',
    'costume_collections',
];
/** Key prefixes whose values belong to a single account. */
export const ACCOUNT_SCOPED_PREFIXES = ['hero_', 'cosmetics_owned_'];

export function isAccountScopedKey(key: string) {
    return ACCOUNT_SCOPED_KEYS.includes(key)
        || ACCOUNT_SCOPED_PREFIXES.some(prefix => key.startsWith(prefix));
}

function accountPrefix(accountId: string) {
    return `${ACCOUNT_KEY_PREFIX}${accountId}:`;
}

function hasStorage() {
    return import.meta.client && typeof localStorage !== 'undefined';
}

function readRegistry(): AccountsRegistry | null {
    try {
        const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
        if (!raw)
            return null;

        const parsed = JSON.parse(raw);
        if (
            parsed
         && typeof parsed.activeId === 'string'
         && Array.isArray(parsed.accounts)
         && parsed.accounts.length
         && parsed.accounts.every((a: any) => a && typeof a.id === 'string')
        ) {
            if (!parsed.accounts.some((a: Account) => a.id === parsed.activeId))
                parsed.activeId = parsed.accounts[0].id;

            return parsed as AccountsRegistry;
        }
    }
    catch {}

    return null;
}

function writeRegistry(registry: AccountsRegistry) {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(registry));
    registryState.value = registry;
}

/**
 * Builds the registry when it doesn't exist (first run after the update, or
 * after the data was wiped): recovers accounts that already have prefixed data
 * and moves legacy, unprefixed data into the default account.
 */
function createRegistry(): AccountsRegistry {
    const allKeys = Object.keys(localStorage);

    const existingIds = new Set<string>();
    for (const key of allKeys) {
        if (!key.startsWith(ACCOUNT_KEY_PREFIX))
            continue;
        const separator = key.indexOf(':');
        if (separator > ACCOUNT_KEY_PREFIX.length)
            existingIds.add(key.substring(ACCOUNT_KEY_PREFIX.length, separator));
    }

    const legacyKeys = allKeys.filter(isAccountScopedKey);
    if (legacyKeys.length || !existingIds.size) {
        existingIds.add(DEFAULT_ACCOUNT_ID);

        const prefix = accountPrefix(DEFAULT_ACCOUNT_ID);
        for (const key of legacyKeys) {
            const value = localStorage.getItem(key);
            if (value !== null && localStorage.getItem(prefix + key) === null)
                localStorage.setItem(prefix + key, value);
            localStorage.removeItem(key);
        }
    }

    const now = Date.now();
    const accounts = [...existingIds].map(id => ({ id, createdAt: now }));
    const registry: AccountsRegistry = {
        activeId: existingIds.has(DEFAULT_ACCOUNT_ID) ? DEFAULT_ACCOUNT_ID : accounts[0]!.id,
        accounts,
    };

    writeRegistry(registry);
    return registry;
}

function getRegistry(): AccountsRegistry {
    return readRegistry() ?? createRegistry();
}

const registryState = ref<AccountsRegistry | null>(null);
let activeAccountId: string | null = null;

/** The account this page load is bound to. Stable until the page reloads. */
export function getActiveAccountId(): string {
    if (activeAccountId)
        return activeAccountId;

    const registry = getRegistry();
    registryState.value = registry;

    let sessionId: string | null = null;
    try {
        sessionId = sessionStorage.getItem(SESSION_ACTIVE_ACCOUNT_KEY);
    }
    catch {}

    activeAccountId = sessionId && registry.accounts.some(a => a.id === sessionId) ?
        sessionId : registry.activeId;

    try {
        sessionStorage.setItem(SESSION_ACTIVE_ACCOUNT_KEY, activeAccountId);
    }
    catch {}

    return activeAccountId;
}

/** Translates a logical key (e.g. `hero_luna-snow`) into the real localStorage key. */
export function accountStorageKey(key: string, accountId?: string) {
    if (!hasStorage() || !isAccountScopedKey(key))
        return key;

    return accountPrefix(accountId ?? getActiveAccountId()) + key;
}

export function accountGetItem(key: string) {
    return localStorage.getItem(accountStorageKey(key));
}
export function accountSetItem(key: string, value: string) {
    localStorage.setItem(accountStorageKey(key), value);
}
export function accountRemoveItem(key: string) {
    localStorage.removeItem(accountStorageKey(key));
}

/** Logical keys of every value stored for an account. */
export function getAccountStorageKeys(accountId?: string): string[] {
    if (!hasStorage())
        return [];

    const prefix = accountPrefix(accountId ?? getActiveAccountId());
    return Object.keys(localStorage)
        .filter(key => key.startsWith(prefix))
        .map(key => key.substring(prefix.length));
}

/** `[logicalKey, rawValue]` pairs of every value stored for an account. */
export function getAccountStorageEntries(accountId?: string): [string, string][] {
    const id = accountId ?? getActiveAccountId();
    return getAccountStorageKeys(id)
        .map(key => [key, localStorage.getItem(accountStorageKey(key, id))] as [string, string | null])
        .filter((entry): entry is [string, string] => entry[1] !== null);
}

/** Removes every value stored for an account (the account itself is kept). */
export function clearAccountData(accountId?: string) {
    const id = accountId ?? getActiveAccountId();
    getAccountStorageKeys(id).forEach(key => localStorage.removeItem(accountStorageKey(key, id)));
}

function getAccountName(accountId: string): string | null {
    try {
        const raw = localStorage.getItem(accountStorageKey('profile', accountId));
        const name = raw ? JSON.parse(raw)?.name : null;
        return typeof name === 'string' ? name : null;
    }
    catch {
        return null;
    }
}

function activateAndReload(accountId: string) {
    const registry = getRegistry();
    registry.activeId = accountId;
    writeRegistry(registry);

    try {
        sessionStorage.setItem(SESSION_ACTIVE_ACCOUNT_KEY, accountId);
    }
    catch {}

    window.location.reload();
}

/** Ids of every account of this browser. */
export function getAccountIds(): string[] {
    return hasStorage() ? getRegistry().accounts.map(a => a.id) : [];
}

/** Makes an account active (creating it when it doesn't exist yet) and reloads the page. */
export function activateAccount(accountId: string) {
    const registry = getRegistry();
    if (!registry.accounts.some(a => a.id === accountId)) {
        registry.accounts.push({ id: accountId, createdAt: Date.now() });
        writeRegistry(registry);
    }

    activateAndReload(accountId);
}

export function useAccounts() {
    if (hasStorage())
        getActiveAccountId();

    const accounts = computed(() => {
        // the active profile is usually already loaded, read it reactively
        const activeName = (storageState['profile']?.value as { name?: string } | undefined)?.name;
        const registry = registryState.value;
        if (!registry)
            return [];

        return registry.accounts.map(account => {
            const isActive = account.id === activeAccountId;
            return {
                ...account,
                isActive,
                name: (isActive ? activeName : null) ?? getAccountName(account.id) ?? 'New Account',
            };
        });
    });

    function switchAccount(accountId: string) {
        if (accountId === activeAccountId)
            return;
        if (!getRegistry().accounts.some(a => a.id === accountId))
            return;

        activateAndReload(accountId);
    }

    function createAccount() {
        const registry = getRegistry();
        const id = randomId();
        registry.accounts.push({ id, createdAt: Date.now() });
        writeRegistry(registry);

        activateAndReload(id);
    }

    /** Deletes an account and all of its data. The last account can't be deleted. */
    function deleteAccount(accountId: string) {
        const registry = getRegistry();
        if (registry.accounts.length <= 1)
            return false;

        clearAccountData(accountId);
        registry.accounts = registry.accounts.filter(a => a.id !== accountId);
        if (registry.activeId === accountId)
            registry.activeId = registry.accounts[0]!.id;
        writeRegistry(registry);

        if (accountId === activeAccountId)
            activateAndReload(registry.activeId);

        return true;
    }

    return {
        accounts,
        activeAccountId: computed(() => activeAccountId),
        switchAccount,
        createAccount,
        deleteAccount,
    };
}
