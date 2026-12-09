export default defineEventHandler(async (event) => {
    return { player: await getPlayer(event) };
});
