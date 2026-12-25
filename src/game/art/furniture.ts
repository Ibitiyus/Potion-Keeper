import type Phaser from 'phaser';
import type { PropKind } from '../model.ts';
import { bottle, texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

function candle(r: Paint, x: number, y: number): void {
  r('#694737', x - 3, y + 13, 12, 3);
  r('#d4b68a', x, y + 5, 5, 9);
  r('#a47f61', x + 4, y + 7, 2, 6);
  r('#c87543', x + 1, y + 1, 4, 5);
  r('#ffda85', x + 2, y + 2, 2, 4);
}

function shelf(r: Paint): void {
  r('#302428', 0, 12, 98, 70);
  r('#734b35', 4, 5, 90, 72);
  r('#a27147', 4, 5, 90, 3);
  r('#463033', 10, 11, 78, 59);
  for (const y of [15, 36, 57]) {
    const colors = ['#647b68', '#8e5861', '#b77a48', '#547781', '#987b63'];
    for (let i = 0; i < 6; i++) bottle(r, 13 + i * 12, y, colors[(i + y) % colors.length]);
    r('#845836', 8, y + 14, 82, 5);
    r('#c28c54', 8, y + 14, 82, 1);
  }
  r('#472f2d', 4, 77, 9, 5);
  r('#472f2d', 85, 77, 9, 5);
}

function table(r: Paint, counter: boolean): void {
  r('#2d2225', 1, 40, 116, 22);
  r('#51332d', 6, 32, 106, 23);
  r('#805237', 11, 38, 96, 13);
  r('#644432', 14, 50, 7, 10);
  r('#644432', 97, 50, 7, 10);
  r('#a07148', 3, 21, 112, 17);
  r('#c39258', 6, 20, 106, 3);
  r('#855739', 4, 35, 110, 5);
  r('#4b322c', 14, 44, 90, 1);
  if (counter) {
    r('#3a2629', 34, 33, 37, 12);
    r('#765b4a', 39, 29, 28, 12);
    r('#bc9a67', 42, 27, 21, 10);
    r('#7b604c', 51, 27, 1, 10);
    r('#3e453c', 83, 25, 16, 8);
    candle(r, 14, 15);
  } else {
    candle(r, 20, 14);
    bottle(r, 36, 18, '#63796c');
    bottle(r, 48, 16, '#a66d50');
    r('#4e464b', 66, 24, 21, 8);
    r('#8d7d71', 69, 23, 16, 3);
    r('#afa391', 72, 17, 4, 10);
    r('#b99868', 94, 24, 14, 9);
    r('#e2bd82', 94, 24, 12, 1);
  }
}

function cauldron(r: Paint): void {
  r('#3a292c', 5, 44, 66, 15);
  r('#684030', 15, 45, 46, 9);
  r('#a25031', 21, 45, 34, 6);
  r('#d48442', 26, 43, 24, 5);
  r('#22232b', 15, 23, 46, 19);
  r('#33343c', 19, 31, 38, 15);
  r('#45454b', 22, 38, 30, 7);
  r('#25252d', 22, 45, 5, 8);
  r('#25252d', 49, 45, 5, 8);
  r('#191b26', 10, 21, 56, 9);
  r('#77746b', 13, 17, 50, 5);
  r('#46474a', 9, 21, 58, 4);
  r('#397365', 18, 19, 40, 6);
  r('#599280', 23, 19, 12, 3);
  r('#a5b88a', 43, 21, 6, 2);
  r('#587d6b', 36, 11, 7, 3);
  r('#748c74', 41, 5, 5, 2);
}

function crate(r: Paint): void {
  r('#30252a', 6, 26, 58, 21);
  r('#73503b', 9, 17, 52, 27);
  r('#a27147', 9, 17, 52, 4);
  r('#4e3430', 13, 23, 44, 17);
  for (let x = 14; x < 56; x += 8) r('#82593c', x, 24, 5, 13);
  r('#a47249', 11, 36, 48, 4);
  r('#777669', 29, 21, 10, 7);
  r('#403337', 32, 24, 3, 4);
}

function plant(r: Paint): void {
  r('#382a2a', 10, 31, 23, 17);
  r('#8e5e43', 12, 31, 19, 13);
  r('#b77b53', 9, 29, 25, 5);
  r('#314d43', 20, 9, 4, 21);
  r('#3d6354', 9, 14, 10, 5);
  r('#4a7861', 6, 12, 8, 4);
  r('#526e4d', 23, 17, 12, 5);
  r('#6f8b61', 28, 13, 8, 4);
  r('#7d9267', 18, 5, 6, 8);
  r('#506e55', 15, 23, 8, 4);
}

export function makeFurniture(textures: Phaser.Textures.TextureManager): void {
  const designs: Record<Extract<PropKind, 'shelf' | 'desk' | 'counter' | 'cauldron' | 'crate' | 'plant'>, [number, number, (r: Paint) => void]> = {
    shelf: [98, 82, shelf],
    desk: [118, 62, (r) => table(r, false)],
    counter: [118, 62, (r) => table(r, true)],
    cauldron: [76, 59, cauldron],
    crate: [70, 47, crate],
    plant: [42, 48, plant],
  };
  for (const [key, [width, height, draw]] of Object.entries(designs)) {
    texture(textures, key, width, height, draw);
  }
}
