/* Console arcade: `games` opens the menu; `ski`, `trail`, `fish`, `golf` jump straight into a game. */
import { runArcade, type Hooks } from './core';
import { ski } from './ski';
import { trail } from './trail';
import { fish } from './fish';
import { golf } from './golf';

export const GAMES = [ski, trail, fish, golf];
export const GAME_IDS = GAMES.map((g) => g.id);
export function openArcade(h: Hooks, id?: string) { runArcade(GAMES, h, id); }
