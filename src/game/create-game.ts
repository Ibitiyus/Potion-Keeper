import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './metrics.ts';
import { ShopScene } from './scenes/shop-scene.ts';
import type { GameInterface } from '../ui/interface.ts';

export function createGame(ui: GameInterface): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'canvas-slot',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#17171d',
    pixelArt: true,
    roundPixels: true,
    fps: { target: 60 },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, fps: 60 } },
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER },
    scene: [new ShopScene(ui)],
  });
}
