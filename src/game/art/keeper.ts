import type Phaser from 'phaser';
import { texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

export type Facing = 'south' | 'north' | 'east' | 'west';

function keeper(r: Paint, facing: Facing, step: number, breathing = false): void {
  const forward = facing === 'south';
  const side = facing === 'east' || facing === 'west';
  const shift = side ? 3 : 0;
  const bob = step || breathing ? 1 : 0;

  r('#2b2428', 4, 31, 22, 4);
  r('#292631', 8, 26, 14, 7);
  r('#30232a', 8, 30 + step, 6, 4);
  r('#30232a', 17, 30 - step, 6, 4);
  r('#a27451', 9, 32 + step, 4, 1);
  r('#a27451', 18, 32 - step, 4, 1);
  r('#212730', 6, 15 + bob, 18, 13);
  r('#436153', 8, 16 + bob, 15, 12);
  r('#587664', 10, 17 + bob, 10, 8);
  r('#31473f', 7, 26 + bob, 16, 3);
  r('#947056', 5, 23 + bob, 4, 4);
  r('#947056', 22, 23 + bob, 4, 4);
  r('#34313a', 4, 11 + bob, 22, 4);
  r('#594759', 7, 7 + bob, 17, 7);
  r('#776075', 9, 5 + bob, 13, 3);
  r('#927b8b', 10, 5 + bob, 10, 1);
  r('#ae7955', 8, 11 + bob, 16, 2);
  r('#c79a65', 17, 10 + bob, 4, 3);
  r('#74515a', 6, 14 + bob, 18, 2);
  if (facing !== 'north') {
    r('#c18d65', 10 + shift, 15 + bob, 11, 5);
    r('#ebba88', 11 + shift, 15 + bob, 9, 3);
    if (forward) r('#433239', 12, 16 + bob, 2, 2);
    r('#433239', 18 + shift, 16 + bob, 2, 2);
    r('#a77b51', 9, 22 + bob, 13, 2);
    r('#e3b46d', 15, 22 + bob, 3, 2);
  } else {
    r('#567362', 9, 15 + bob, 13, 5);
    r('#a37b58', 11, 17 + bob, 3, 9);
  }
  r('#756158', 20, 24 + bob, 4, 5);
}

export function makeKeeper(textures: Phaser.Textures.TextureManager): void {
  for (const facing of ['south', 'north', 'east'] as const) {
    texture(textures, `keeper-${facing}-idle`, 30, 36, r => keeper(r, facing, 0, true));
    for (const step of [-1, 0, 1]) {
      texture(textures, `keeper-${facing}-${step}`, 30, 36, (r) => keeper(r, facing, step));
    }
  }
}
