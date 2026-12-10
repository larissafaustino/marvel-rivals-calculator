/** Every value of the site's own data (proficiency, achievements, costumes...) saved by the logged in player. */
export default defineEventHandler(async (event) => {
    const player = await requirePlayer(event);

    const { results } = await useDb(event)
        .prepare('SELECT key, value, updated_at AS updatedAt FROM player_data WHERE player_id = ?')
        .bind(player.id)
        .all<{ key: string, value: string, updatedAt: number }>();

    return { entries: results };
});
