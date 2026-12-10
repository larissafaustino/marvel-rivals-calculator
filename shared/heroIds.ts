/**
 * Ids of every hero of the site (file names in app/assets/data/heroes), for server code that can't
 * import the hero data. Add the id here when a new hero is added.
 */
export const HERO_IDS = [
    'adam-warlock',
    'angela',
    'black-cat',
    'black-panther',
    'black-widow',
    'blade',
    'bruce-banner',
    'captain-america',
    'cloak-and-dagger',
    'cyclops',
    'daredevil',
    'deadpool',
    'devil-dinosaur',
    'doctor-strange',
    'elsa-bloodstone',
    'emma-frost',
    'gambit',
    'gorr-the-god-butcher',
    'groot',
    'hawkeye',
    'hela',
    'human-torch',
    'invisible-woman',
    'iron-fist',
    'ironman',
    'jeff-the-land-shark',
    'jubilee',
    'loki',
    'luna-snow',
    'magik',
    'magneto',
    'mantis',
    'mister-fantastic',
    'moon-knight',
    'namor',
    'nightcrawler',
    'peni-parker',
    'phoenix',
    'psylocke',
    'rocket-raccoon',
    'rogue',
    'scarlet-witch',
    'spider-man',
    'squirrel-girl',
    'star-lord',
    'storm',
    'the-hood',
    'the-punisher',
    'the-thing',
    'thor',
    'ultron',
    'venom',
    'white-fox',
    'winter-soldier',
    'wolverine',
] as const;

/** Hero names as MarvelRivalsAPI.com writes them -> ids of this site. */
const HERO_ALIASES: Record<string, string> = {
    'iron-man': 'ironman',
    'hulk': 'bruce-banner',
    'the-hulk': 'bruce-banner',
    'punisher': 'the-punisher',
    'thing': 'the-thing',
    'hood': 'the-hood',
    'gorr': 'gorr-the-god-butcher',
    'jeff': 'jeff-the-land-shark',
    'mr-fantastic': 'mister-fantastic',
    'starlord': 'star-lord',
    'rocket': 'rocket-raccoon',
    'invisible-woman-sue-storm': 'invisible-woman',
};

export function heroIdFromApiName(name: string) {
    const slug = name
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

    return HERO_ALIASES[slug] ?? slug;
}
