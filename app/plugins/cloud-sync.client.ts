/** Syncs the logged in player's site data with the group database (see useCloudSync). */
export default defineNuxtPlugin(() => {
    onNuxtReady(() => setupCloudSync());
});
