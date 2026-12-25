import type Phaser from 'phaser';
import { texture } from './pixels.ts';

export function makeDetails(textures: Phaser.Textures.TextureManager): void {
  texture(textures, 'books', 76, 65, r => {
    r('#302720', 1, 0, 74, 64);
    r('#62442F', 5, 4, 66, 54);
    for (const y of [8, 24, 40]) {
      r('#171D24', 8, y, 60, 13);
      for (let i = 0; i < 10; i++) {
        const height = 7 + (i * 3 + y) % 6;
        r(['#8B79AC', '#64836A', '#A47B4E', '#874850'][i % 4], 9 + i * 6, y + 13 - height, 5, height);
        r('#E8C48A', 10 + i * 6, y + 10, 3, 1);
      }
      r('#A47B4E', 6, y + 13, 64, 2);
    }
    r('#62442F', 5, 57, 8, 8);
    r('#62442F', 63, 57, 8, 8);
  });
  texture(textures, 'bed', 64, 87, r => {
    r('#302720', 1, 4, 62, 82);
    r('#62442F', 4, 7, 56, 76);
    r('#A47B4E', 3, 6, 58, 8);
    r('#C9B89B', 9, 15, 46, 61);
    r('#E8C48A', 15, 19, 34, 17);
    r('#f4d9af', 17, 21, 29, 3);
    r('#514660', 8, 39, 48, 36);
    r('#8B79AC', 10, 40, 44, 24);
    for (let x = 14; x < 50; x += 8) r('#b29bc5', x, 58, 4, 3);
    r('#A47B4E', 3, 75, 58, 6);
  });
  texture(textures, 'hearth', 72, 72, r => {
    r('#302720', 3, 1, 66, 68);
    for (let y = 6; y < 62; y += 9) {
      for (let x = 7; x < 65; x += 12) r('#605450', x, y, 10, 7);
    }
    r('#A47B4E', 0, 21, 72, 5);
    r('#171D24', 19, 32, 34, 30);
    r('#773f39', 21, 51, 30, 8);
    r('#d87847', 25, 45, 22, 12);
    r('#E8C48A', 33, 39, 8, 14);
    r('#62442F', 2, 62, 68, 7);
  });
  texture(textures, 'door', 64, 56, r => {
    r('#302720', 0, 6, 64, 50);
    r('#62442F', 6, 10, 52, 45);
    for (let x = 8; x < 55; x += 8) r('#A47B4E', x, 12, 2, 37);
    r('#302720', 6, 21, 52, 4);
    r('#302720', 6, 42, 52, 4);
    r('#E8C48A', 47, 31, 5, 4);
    r('#E8C48A', 4, 53, 56, 2);
  });
  for (const pose of ['sleep', 'idle', 'walk', 'step', 'greet']) {
    texture(textures, `cat-${pose}`, 30, 19, r => {
      const low = pose === 'sleep' ? 5 : 0;
      r('#171D24', 5, 7 + low, 17, 9 - low);
      r('#262b32', 8, 7 + low, 12, 3);
      r('#171D24', 19, 5 + low, 9, 9);
      r('#171D24', 20, 2 + low, 2, 6);
      r('#171D24', 25, 2 + low, 2, 6);
      r('#262b32', 1, pose === 'greet' ? 2 : 8 + low, 3, pose === 'greet' ? 11 : 6);
      r('#262b32', 3, 12, 5, 3);
      r('#171D24', pose === 'step' ? 11 : 8, 15, 4, 3);
      r('#171D24', pose === 'step' ? 17 : 20, 15, 4, 3);
      r('#E8C48A', 25, 9 + low, 2, 1);
    });
  }
}
