import { createGame } from './game/create-game.ts';
import { GameInterface } from './ui/interface.ts';
import './ui/style.css';

createGame(new GameInterface());
