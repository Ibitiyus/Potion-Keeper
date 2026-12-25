import type Phaser from 'phaser';
import { TILE_SIZE } from '../metrics.ts';
import { noise, texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

function windowPanel(r: Paint, x: number): void {
  r('#15151d', x - 5, 23, 60, 53);
  r('#77513b', x, 26, 50, 50);
  r('#392932', x + 3, 29, 44, 44);
  r('#1a2c39', x + 6, 31, 38, 40);
  r('#243d48', x + 6, 50, 38, 21);
  r('#3a5660', x + 6, 62, 38, 9);
  r('#c2c3a4', x + 28, 37, 8, 8);
  r('#203742', x + 31, 36, 6, 6);
  for (let i = 0; i < 10; i++) {
    const branch = x + 7 + i * 4;
    const top = 56 + noise(i, x) % 10;
    r('#182c36', branch, top, 2, 70 - top);
    r('#182c36', branch - 1, top + 5, 4, 2);
  }
  r('#614232', x + 23, 29, 4, 44);
  r('#6f4a35', x + 4, 53, 42, 3);
  r('#9d6f49', x - 3, 74, 56, 3);
  r('#3e292b', x - 3, 77, 56, 4);
}

function rug(r: Paint): void {
  r('#26252a', 295, 211, 176, 112);
  r('#58373d', 298, 211, 170, 108);
  r('#a3734c', 302, 215, 162, 100);
  r('#733e43', 305, 218, 156, 94);
  r('#a47254', 310, 223, 146, 84);
  r('#633940', 313, 226, 140, 78);
  for (let i = 0; i < 14; i++) {
    r('#a97555', 307 + i * 11, 219, 4, 3);
    r('#a97555', 307 + i * 11, 308, 4, 3);
    r('#7b5545', 301 + i * 12, 320, 3, 3);
  }
  for (const center of [343, 383, 423]) {
    const height = center === 383 ? 19 : 10;
    for (let y = -height; y <= height; y++) {
      const w = height - Math.abs(y);
      r('#ac7754', center - w, 265 + y, w * 2 + 1, 1);
      const inner = w - 3;
      if (inner >= 0) r('#844c47', center - inner, 265 + y, inner * 2 + 1, 1);
    }
    r('#c6a575', center - 2, 263, 5, 5);
  }
}

function lantern(r: Paint, x: number, y: number): void {
  r('#241e25', x + 2, y - 2, 2, 18);
  r('#2d2429', x - 5, y + 4, 15, 13);
  r('#a76d49', x - 3, y + 5, 11, 9);
  r('#e9a953', x - 1, y + 6, 7, 7);
  r('#ffe3a2', x + 1, y + 8, 3, 5);
  r('#685044', x - 6, y + 15, 17, 2);
}

export function makeRoom(textures: Phaser.Textures.TextureManager, width: number, height: number): void {
  texture(textures, 'room', width, height, (r) => {
    r('#131821', 0, 0, width, height);
    r('#25252d', 32, 20, width - 64, 374);
    const wood = ['#553932', '#513630', '#573b34', '#593d34', '#4d342f'];
    for (let y = 96; y < 384; y += TILE_SIZE / 2) {
      for (let x = 48 - (y % TILE_SIZE); x < 720; x += TILE_SIZE * 2) {
        const value = noise(x, y);
        r(wood[value % wood.length], x, y, 63, 15);
        r('#76513e', x + 1, y + 1, 61, 1);
        r('#493131', x + 4, y + 7, 12 + value % 23, 1);
        r('#6b4839', x + 25, y + 11, 18 + value % 13, 1);
        r('#35292a', x + 3, y + 4, 2, 2);
        r('#35292a', x + 59, y + 11, 2, 2);
      }
    }
    r('#201e27', 0, 0, width, 19);
    r('#3b3033', 40, 20, width - 80, 72);
    for (let y = 24; y < 90; y += 12) {
      for (let x = 42; x < 722; x += 32) {
        const offset = y % 24 ? 0 : 14;
        r(noise(x, y) % 3 === 0 ? '#524044' : '#48383d', x + offset, y, 29, 10);
        r('#5c4749', x + offset + 2, y + 1, 23, 1);
      }
    }
    r('#79563e', 32, 19, 704, 6);
    r('#4f392e', 32, 25, 704, 4);
    r('#654534', 32, 86, 704, 9);
    r('#9b6b46', 32, 86, 704, 2);
    r('#322629', 32, 95, 704, 6);
    for (const x of [50, 228, 370, 564, 710]) {
      r('#382a2a', x, 22, 12, 74);
      r('#77503a', x + 3, 22, 5, 74);
    }
    for (const x of [270, 472]) windowPanel(r, x);
    for (const x of [220, 372, 574]) lantern(r, x, 59);
    rug(r);
    for (const x of [32, 712]) {
      r('#36282a', x, 80, 24, 305);
      r('#6e4b39', x + 2, 80, 8, 305);
      r('#996a47', x + 2, 80, 2, 305);
      r('#251f27', x + 18, 98, 6, 280);
    }
    r('#131821', 0, 20, TILE_SIZE, 374);
    r('#131821', width - TILE_SIZE, 20, TILE_SIZE, 374);
    r('#3c2b2b', 32, 378, 704, 16);
    r('#956942', 32, 378, 704, 3);
    r('#674635', 32, 381, 704, 4);
    r('#1c2028', 0, 394, width, height - 394);
    r('#262227', 345, 378, 76, 11);
    r('#a2774f', 349, 378, 68, 3);
  });
}
