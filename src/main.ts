import { createGame } from './game/create-game.ts';
import { GameInterface } from './ui/interface.ts';
import './ui/style.css';

createGame(new GameInterface());

import { items } from './game/alchemy/catalog.ts';
for (const icon of new Set(['cauldron', ...items.map(item => item.icon)])) {
  const image = new Image(); image.src = import.meta.env.BASE_URL + 'art/alchemy/' + icon + '.png';
}
