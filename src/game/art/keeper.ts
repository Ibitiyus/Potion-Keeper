import type Phaser from 'phaser';
import { ellipse, palette, pixels, line, texture } from './pixels.ts';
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

export function paintKeeper(r: Paint, facing: Facing, step: number, pose: 'normal'|'idle'|'blink' = 'normal'): void {
  const rows=facing==='north'?back:facing==='south'?front:side;
  const bob=Number(Math.abs(step)===2 || pose==='idle');
  ellipse(r,'rgba(24,22,32,.48)',15,33,12,2);
  // Footfalls change both leg angle and shadow; the anchor never moves.
  const forward=facing==='south', backward=facing==='north';
  const foot=(x:number,v:number,far:boolean)=>{
    const y=29+(forward?v:backward?-v:Math.abs(v)>0?Math.sign(v):0);
    const xx=x+(!forward&&!backward?Math.sign(v)*2:0);
    r(tone.o,xx,Math.min(32,y),5,4);
    r(far?'#614645':'#805448',xx+1,Math.min(33,y+1),3,3);
    r('#bc936a',xx+1,Math.min(34,y+2),2,1);
  };
  foot(10,-step,true);foot(17,step,false);
  pixels(r,rows,tone,3,1+bob);
  // Readable embroidered edges, hat stitch, brass moon-shaped pin and candlelight.
  r('#a47d8b',11,4+bob,2,1);r('#c38fa0',10,5+bob,1,1);r('#b58d95',9,8+bob,2,1);
  r('#ac7952',8,9+bob,5,1);r('#f1cf82',12,9+bob,2,1);
  r('#4d354c',19,7+bob,2,4);r('#674254',20,10+bob,2,1);
  if(forward){
    // Eyebrows and distinct eyes, no face on the back of the sprite.
    if(pose==='blink'){r('#a7756a',13,17+bob,2,1);r('#a7756a',18,17+bob,2,1);}
    else {r('#392932',13,17+bob,1,2);r('#392932',18,17+bob,1,2);r('#f8dfb0',13,17+bob,1,1);}
    r('#b86e65',16,19+bob,2,1);
    line(r,'#b18c52',12,22+bob,21,30+bob);r('#edd59a',18,27+bob,2,1);
    r('#c2ac72',14,25+bob,1,1);r('#abc6a2',9,23+bob,1,3);
  } else if(backward) {
    // Split coat seam and strapped herb pouch on the back.
    line(r,'#324849',15,22+bob,15,28+bob);
    line(r,'#b28b5b',13,22+bob,20,30+bob);
    r('#91ae91',10,24+bob,1,3);
    r('#ab7352',19,25+bob,4,4);r('#d6b071',20,26+bob,2,1);
  } else {
    r('#e6c6a2',19,16+bob,2,1);r(pose==='blink'?'#9c7066':'#372a35',20,17+bob,2,1);
    r('#ce917c',21,19+bob,2,1);
    line(r,'#ad8956',17,21+bob,14,28+bob);
    r('#a7be98',11,23+bob,2,2);
  }
  // Satchel swings independently of the torso. It stays tied to the same costume.
  const sway=step>0?1:step<0?-1:0,sx=forward||backward?23:9,sy=25+bob+sway;
  r('#3a2831',sx-2,sy-1,6,6);r('#9a694b',sx-1,sy,4,4);
  r('#c3905c',sx-1,sy,4,1);r('#e4bd7a',sx,sy+2,2,1);r('#5e4241',sx+2,sy+3,1,1);
  r('#aab998',9,28+bob,2,1);r('#aab998',18,29+bob,2,1);
  // A sleeve moves against the stepping foot.
  if(step){const a=step>0?8:21,y=24+bob+(Math.abs(step)===2?1:0);r('#344b47',a,y,2,4);r('#d69d7f',a,y+2,2,2);}
  // Little potion hanging from the belt, catching the light with each rise.
  if(forward){r('#293940',9,26+bob,3,5);r('#b59b70',10,26+bob,1,1);r('#66a6a0',10,28+bob,1,2);r('#d7e6a5',10,28+bob,1,1);}
}

export function makeKeeper(textures: Phaser.Textures.TextureManager): void {
  for (const facing of ['south', 'north', 'east'] as const) {
    for(const pose of ['idle','blink'] as const)
      texture(textures, `keeper-${facing}-${pose}`,30,36,r=>paintKeeper(r,facing,0,pose));
    for (const step of [-2,-1,0,1,2]) texture(textures, `keeper-${facing}-${step}`,30,36,r=>paintKeeper(r,facing,step));
  }
}
