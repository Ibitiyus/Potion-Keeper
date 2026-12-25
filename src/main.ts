import { createGame } from './game/create-game.ts';
import { GameInterface } from './ui/interface.ts';
import '@fontsource/press-start-2p';
import './ui/style.css';

const ui=new GameInterface();
const boot=()=>createGame(ui);
// Wait for local Latin and Cyrillic glyphs before Phaser rasterizes shop signs.
if(document.fonts) void Promise.all([
  document.fonts.load('8px "Press Start 2P"','POTION'),
  document.fonts.load('8px "Press Start 2P"','ЗАКРЫТО'),
]).then(boot,boot);
else boot();
