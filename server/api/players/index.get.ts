/** Every player of the group with a summary of their stats. */
export default defineEventHandler(async (event) => {
    const { results } = await useDb(event).prepare(`
        SELECT p.username, p.display_name AS displayName,
               COUNT(DISTINCT s.hero_id) AS heroes,
               ${statColumnsSum('s')}
        FROM players p
        LEFT JOIN hero_stats s ON s.player_id = p.id
        GROUP BY p.id
        ORDER BY p.display_name COLLATE NOCASE
    `).all();

    return results;
});
