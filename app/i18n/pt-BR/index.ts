import UI from './ui';
import DATA from './data';
import ACHIEVEMENTS from './achievements';
import CHANGELOG from './changelog';

export default {
    ...CHANGELOG,
    ...ACHIEVEMENTS,
    ...DATA,
    ...UI,
} as Record<string, string>;
