import type Phaser from 'phaser';
import { texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

export const customerLooks = ['agata', 'edgar', 'corvus', 'mira', 'faceless'] as const;
export type CustomerLook = typeof customerLooks[number];
export type CustomerFacing = 'front' | 'back' | 'side';
const colors: Record<CustomerLook, [string, string, string, string]> = {
  agata: ['#536a4a', '#8e9b65', '#aa8c68', '#dec59c'],
  edgar: ['#485c6b', '#92a0a0', '#996947', '#dfaf80'],
  corvus: ['#353947', '#646470', '#786540', '#d2bd8c'],
  mira: ['#9b6157', '#d9a271', '#784a36', '#e3b092'],
  faceless: ['#473e5d', '#796382', '#2c2839', '#1e202b'],
};

// Pixel paint is shared by the walking sprites and the static portrait engravings.
export function paintCustomer(r: Paint, who: CustomerLook, face: CustomerFacing, stride: number): void {
  const [coat, light, hair, skin] = colors[who];
  const ink = '#292832', gold = '#e2ba73', back = face === 'back', side = face === 'side';
  const s = stride ? 1 : 0, dx = side ? 2 : 0;
  r('#343039', 4, 33, 22, 3);
  r(ink, 8, 29 + stride, 6, 5); r(ink, 17, 29 - stride, 6, 5);
  r('#624939', 9, 32 + stride, 6, 2); r('#624939', 18, 32 - stride, 6, 2);
  r(ink, 7, 16+s, 16, 15); r(ink, 5, 23+s, 20, 7);
  r(coat, 8, 16+s, 14, 14); r(coat, 6, 23+s, 18, 6);
  r(light, 9, 17+s, 4, 9); r(ink, 11, 28+s, 10, 2);
  r(hair, 8, 8+s, 15, 11); r(skin, 10+dx, 10+s, back ? 0 : 11, 8);
  if (!back && who !== 'faceless') {
    r(ink, 18+dx, 13+s, 2, 2);
    if (!side) r(ink, 11, 13+s, 2, 2);
  }
  switch (who) {
    case 'agata': // kerchief, wisps of silver hair and a basket of gathered leaves
      r('#a79a94', 7, 11+s, 3, 10); r('#ced0b4', 9, 11+s, 2, 7);
      r(coat, 7, 6+s, 15, 6); r(light, 10, 4+s, 10, 5);
      r('#b4b785', 9, 8+s, 12, 2); r(coat, 4, 12+s, 4, 6);
      r('#7b573d', 19, 25+s, 9, 7); r(gold, 18, 25+s, 10, 2);
      r('#7f975b', 22, 21+s, 3, 5); r('#b6a7c8', 24, 21+s, 3, 2);
      break;
    case 'edgar': // cropped grey hair, steel pauldrons, scarf
      r('#757e80', 8, 7+s, 15, 5); r('#b6b9ad', 10, 6+s, 10, 3);
      if (!back) { r('#7c7470', 11+dx, 16+s, 9, 3); r('#a5927c', 13+dx, 16+s, 5, 2); }
      r('#8f524a', 8, 19+s, 15, 3); r('#bf765b', 17, 20+s, 3, 6);
      r('#626f80', 4, 18+s, 7, 5); r('#b5bdba', 5, 17+s, 6, 2);
      r('#626f80', 21, 18+s, 6, 5); r('#a2acac', 22, 17+s, 4, 2);
      break;
    case 'corvus': // broad-brimmed hat, goggles and long angled plague mask
      r(ink, 3, 8+s, 24, 3); r('#504951', 8, 4+s, 14, 5); r('#88735e', 8, 7+s, 14, 1);
      if (!back) {
        r('#d4c6a9', 10+dx, 12+s, 12, 5); r('#c2b090', 15+dx, 15+s, side ? 11 : 5, 3);
        r('#a38f79', side ? 23 : 15, 18+s, 4, 2);
        r('#4d4946', 11+dx, 12+s, 4, 4); r(gold, 12+dx, 13+s, 2, 2);
        if (!side) { r('#4d4946', 18, 12+s, 4, 4); r(gold, 19, 13+s, 2, 2); }
      }
      r('#644c40', 10, 24+s, 11, 3); r('#b99760', 12, 25+s, 3, 1);
      break;
    case 'mira': // auburn braid, pale apron, hair ribbon
      r(hair, 8, 6+s, 15, 6); r('#a96f43', 10, 5+s, 10, 3);
      r(hair, 6, 10+s, 4, 13); r('#b77949', 6, 18+s, 3, 6);
      r('#8da995', 5, 20+s, 5, 2);
      if (!back) { r('#cac1a9', 12+dx, 21+s, 7, 7); r('#efe0b8', 12+dx, 20+s, 7, 2); }
      break;
    case 'faceless': // deep hood, split moon clasp, shadowed face
      r(ink, 6, 8+s, 18, 12); r(coat, 8, 5+s, 14, 8); r(light, 11, 3+s, 8, 4);
      if (!back) {
        r('#1a1e2b', 10+dx, 10+s, 11, 8); r('#a0a7af', 17+dx, 14+s, 2, 1);
        r(gold, 13+dx, 21+s, 4, 2); r(gold, 13+dx, 23+s, 2, 2);
      }
      r(light, 6, 26+s, 2, 4); r('#8a7790', 22, 26+s, 2, 3);
      break;
  }
}

export function makeCustomers(textures: Phaser.Textures.TextureManager): void {
  for (const who of customerLooks) for (const face of ['front', 'side', 'back'] as const) {
    for (const stride of [-1, 0, 1]) {
      texture(textures, `guest-${who}-${face}-${stride}`, 30, 36, r => paintCustomer(r, who, face, stride));
    }
  }
}
