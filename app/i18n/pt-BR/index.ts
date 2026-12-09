import UI from './ui';
import DATA from './data';
import ACHIEVEMENTS from './achievements';
import CHANGELOG from './changelog';
import HEROES from './heroes';

export default {
    ...CHANGELOG,
    ...ACHIEVEMENTS,
    ...HEROES,
    ...DATA,
    ...UI,
} as Record<string, string>;
