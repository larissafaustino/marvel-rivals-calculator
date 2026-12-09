/**
 * Group login (shared database on Cloudflare).
 *
 * On the static GitHub Pages build there is no API: `available` stays false
 * and the site keeps working 100% locally, as before.
 */

export interface GroupPlayer {
    id: number
    username: string
    displayName: string
}

const player = ref<GroupPlayer | null>(null);
/** Whether the group API answered (false on the static build or while offline). */
const available = ref(false);
const loaded = ref(false);
let loading: Promise<void> | null = null;

/** Turns an API error into a message for the user. */
export function apiErrorMessage(error: any): string {
    return error?.data?.statusMessage || error?.statusMessage || error?.message || 'Error';
}

export function useAuth() {
    function refresh() {
        if (import.meta.server)
            return Promise.resolve();

        loading ??= $fetch<{ player: GroupPlayer | null }>('/api/auth/me')
            .then((res) => {
                player.value = res?.player ?? null;
                available.value = !!res && typeof res === 'object' && 'player' in res;
            })
            .catch(() => {
                player.value = null;
                available.value = false;
            })
            .finally(() => {
                loaded.value = true;
                loading = null;
            });

        return loading;
    }

    async function login(username: string, password: string) {
        player.value = await $fetch<GroupPlayer>('/api/auth/login', {
            method: 'POST',
            body: { username, password },
        });
    }

    async function register(data: { username: string, displayName: string, password: string, inviteCode: string }) {
        player.value = await $fetch<GroupPlayer>('/api/auth/register', {
            method: 'POST',
            body: data,
        });
    }

    async function logout() {
        await $fetch('/api/auth/logout', { method: 'POST' });
        player.value = null;
    }

    if (import.meta.client && !loaded.value)
        refresh();

    return {
        player: readonly(player),
        available: readonly(available),
        loaded: readonly(loaded),
        refresh,
        login,
        register,
        logout,
    };
}
