import type { PlayerHeroStore } from "~/assets/data/common";

export const useAllHeroStores = () => {
    return computed(() => {
        if (import.meta.server)
            return [];

        const storageHeroKeys = getAccountStorageKeys()
                                .filter(k => k.startsWith('hero_'));
        const stateHeroKeys = Object.keys(storageState)
                                .filter((key) => key.startsWith('hero_'));

        const allStateHeroStores: [string, PlayerHeroStore][] = stateHeroKeys.map(key =>
            [key, storageState[key]!.value as PlayerHeroStore]
        );
        const allStorageHeroStores: [string, PlayerHeroStore][] =
            storageHeroKeys.map(key => [key, JSON.parse(accountGetItem(key) ?? 'null')]
        );

        const allHeroStores = allStorageHeroStores.map(([key, value]) =>
            allStateHeroStores.find(s => s[0] == key)?.[1] ?? value
        ).filter(s => !!s);

        return allHeroStores;
    });
}
