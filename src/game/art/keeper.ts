import type Phaser from 'phaser';
import { ellipse, palette, pixels, texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

export type Facing = 'south' | 'north' | 'east' | 'west';
const tone = {o:palette.ink, h:'#51405d', H:'#795976', m:'#a1767f', g:'#d49e59', G:'#f8d990',
  f:'#e9b18a', F:'#f9dab3', s:'#9a675f', u:'#344a4f', U:'#537b6f', W:'#80a38b',
  p:'#4c343d', b:'#805448', B:'#b88d65', e:'#3a283b', t:'#e3c7a2'};
// Broad crooked hat, embroidered sage coat, visible scarf, boots and travel satchel.
const front=[
  '..........ooo.................',
  '.........oHHHo................',
  '........oHHHHhoo..............',
  '.......oHmmmhhhho.............',
  '.......oHmHHhhho..............',
  '......oHHHHhhho...............',
  '......oHHHHhhho...............',
  '.....ooggggggooo..............',
  '...ooHGGggggghhhoo............',
  '.ooHHHHHHhhhhhhhhhoo..........',
  'oHHHmmHHHHhhhhhhhhhhho........',
  '.oHHHHhhhhhhhhhhhhhho.........',
  '..oooooooohhooooooo...........',
  '.....offfffffsso..............',
  '.....offFfFfffsso.............',
  '.....offefFeffsso.............',
  '......ofFffffssso.............',
  '......ofFfffsso...............',
  '......ooffsooo................',
  '....ooUUGGGGUUooo.............',
  '...oUUWWgggUUUuuoo............',
  '...oUWWUUgUUUuuuuo............',
  '..oUUWUUUgUUUuuuBBo...........',
  '..offUUUUgUUUuuubBo...........',
  '...ooUUUUGUUuuuBbBo...........',
  '....oUUUUgUUUuubbBo...........',
  '...oUUUWWgUUUuuuBBo...........',
  '...oUUUooooooUUuuoo...........',
  '...ooooo....oooooo............',
];
const back = [
  '..........ooo.................','.........oHHHo................','........oHHHHhoo..............','.......oHmmmhhhho.............',
  '.......oHmHHhhho..............','......oHHHHhhho...............','......oHHHHhhho...............','.....ooggggggooo..............',
  '...ooHGGggggghhhoo............','.ooHHHHHHhhhhhhhhhoo..........','oHHHmmHHHHhhhhhhhhhhho........','.oHHHHhhhhhhhhhhhhhho.........',
  '..oooooooohhooooooo...........','.....ossssshhhho..............','.....osssUhhhhho..............','.....osssUUhhhoo..............',
  '......oUUUUuuuo...............','......oUUUUuoo................','......ooUUUooo................','....ooUUWWUUUooo..............',
  '...oUUWWWUUUUuuuoo............','...oUUWUUUUGUuuuuo............','..oUUWUUUGGUUuuuBBo...........','..offUUUGUUUUuuubBo...........',
  '...ooUUGUUUUuuuBbBo...........','....oUGUUUUUUuubbBo...........','...oUUUUWWUUUuuuBBo...........','...oUUUooooooUUuuoo...........',
  '...ooooo....oooooo............'];
const side = [
  '..........ooo.................','.........oHHHo................','........oHHHHhoo..............','.......oHmmmhhhho.............',
  '.......oHmHHhhho..............','......oHHHHhhho...............','......oHHHHhhho...............','.....ooggggggooo..............',
  '...ooHGGggggghhhoo............','.ooHHHHHHhhhhhhhhhoo..........','oHHHmmHHHHhhhhhhhhhhho........','.oHHHHhhhhhhhhhhhhhho.........',
  '..oooooooohhooooooo...........','.....ohhhhfffso...............','.....ohhhfFfffsso.............','.....ohhhfFefffsso............',
  '.....ohhhffFfffso.............','......oHHffffsso..............','......oooffsooo...............','....ooUUUGGGUooo..............',
  '....oUUUWggUUuuo..............','....oUUWWgUUUuuo..............','...oBUUWWUUUuuuo..............','...obBUUUUUUfffo..............',
  '...obBUUUUUUffo...............','...obBUUUUUuuoo...............','....oBUUUWUuuuo...............','....oUUUooooUuo...............',
  '....oooo....ooo...............'];

function keeper(r: Paint, facing: Facing, step: number, breathing = false): void {
  const rows=facing==='north'?back:facing==='south'?front:side;
  const bob=Number(step!==0||breathing);
  ellipse(r,'rgba(24,22,32,.48)',15,33,12,2);
  // Foot positions alternate rather than moving the silhouette as a whole.
  for(const [x, v] of [[10,step],[17,-step]]) {
    r(tone.o,x,28+v,6,6);r('#785342',x+1,29+v,4,4);r('#b58a61',x+1,32+v,3,1);
  }
  pixels(r,rows,tone,3,1+bob);
}

export function makeKeeper(textures: Phaser.Textures.TextureManager): void {
  for (const facing of ['south', 'north', 'east'] as const) {
    texture(textures, `keeper-${facing}-idle`, 30, 36, r => keeper(r, facing, 0, true));
    for (const step of [-1, 0, 1]) texture(textures, `keeper-${facing}-${step}`, 30, 36, r => keeper(r,facing,step));
  }
}
