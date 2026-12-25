import type Phaser from 'phaser';
import { ellipse, line, palette, sparkle, texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

export const customerLooks = ['agata', 'edgar', 'corvus', 'mira', 'faceless'] as const;
export type CustomerLook = typeof customerLooks[number];
export type CustomerFacing = 'front' | 'back' | 'side';
const colors:Record<CustomerLook,[string,string,string,string,string,string]> = {
  agata:['#566f53','#8da67b','#384f45','#c8bcaa','#e5b68f','#a57570'],
  edgar:['#57747c','#a0b6b5','#3e4f62','#d0bfa1','#dbab85','#99665e'],
  corvus:['#424258','#766986','#292c42','#524958','#c1b19b','#8b786e'],
  mira:['#9e6970','#dd9c8c','#704957','#a86848','#f1c39f','#bb826f'],
  faceless:['#5b4975','#967a9c','#41364f','#38344b','#1d2634','#293141'],
};

function hood(r:Paint, cx:number,cy:number,rx:number,ry:number,coat:string,light:string,shadow:string):void {
  ellipse(r,palette.ink,cx,cy,rx+1,ry+1);ellipse(r,coat,cx,cy,rx,ry);
  ellipse(r,light,cx-2,cy-3,Math.max(1,rx-4),Math.max(1,ry-4));
  r(shadow,cx+rx-3,cy-1,2,ry-1);
}

export function paintCustomer(r:Paint,who:CustomerLook,face:CustomerFacing,stride:number):void {
  const [coat,light,shade,hair,skin,skinShade]=colors[who];
  const ink=palette.ink,bob=Number(stride!==0),side=face==='side',back=face==='back';
  const dx=side?2:0, cx=15, cy=(who==='agata'?12:who==='edgar'?10:11)+bob;
  ellipse(r,'rgba(24,22,32,.48)',15,33,12,2);
  // Walking boots, cloth hems and lit shoulder curves, distinct coats.
  for(const [x,v] of [[9,stride],[17,-stride]]){
    r(ink,x,28+v,6,6);r('#755046',x+1,29+v,4,4);r('#bc956c',x+1,32+v,2,1);
  }
  const width=who==='edgar'?11:who==='mira'?8:10;
  ellipse(r,ink,cx,25+bob,width+2,7);ellipse(r,coat,cx,25+bob,width+1,6);
  ellipse(r,ink,cx,20+bob,width,5);ellipse(r,coat,cx,20+bob,width-1,4);
  r(light,9,20+bob,3,7);r(shade,19,23+bob,4,6);
  r(shade,7,28+bob,16,2);r(skinShade,5,24+bob,3,3);r(skin,5,24+bob,2,2);
  r(skinShade,23,24+bob,3,3);r(skin,23,24+bob,2,2);
  // Face with a shaded hair silhouette and tiny, high-brightness facial clusters.
  hood(r,cx,cy,8,7,hair,hair,skinShade);
  if(!back && who!=='faceless'){
    ellipse(r,skinShade,cx+dx,cy+2,6,5);ellipse(r,skin,cx+dx-1,cy+1,5,4);
    r('#f8dfaf',cx+dx-3,cy-1,3,1);r(ink,cx+dx+2,cy+1,2,2);
    if(!side)r(ink,cx-3,cy+1,1,2);
    r('#d08c77',cx+dx,cy+4,3,1);
  }
  switch(who){
    case 'agata':
      hood(r,14,cy-3,9,5,coat,light,shade);r(light,7,cy,2,5);
      r('#f0dbc1',8,cy+2,2,5);r('#d9c8b3',20,cy+1,2,4);
      r('#e2c47e',7,cy-3,11,1);r('#39574a',5,cy+4,3,5);
      if(!back){r('#ba9c74',12,20+bob,5,2);r('#e6be83',14,21+bob,2,3);}
      else {r(light,12,20+bob,2,8);}
      ellipse(r,ink,23,27+bob,6,4);ellipse(r,'#b28255',23,27+bob,5,3);
      r('#eac590',19,25+bob,9,1);
      for(const [x,y] of [[21,21],[25,22],[27,23]]){line(r,'#97ba83',x,25+bob,x-1,y+bob);r('#d3b5c6',x-1,y+bob,2,2);}
      break;
    case 'edgar':
      hood(r,15,cy-3,8,4,'#a1a7a5','#c6cebf','#657076');
      r('#9ca4a0',7,cy,2,4);
      if(!back){ellipse(r,'#a79a94',cx+dx,cy+5,4,2);r('#d0bba9',cx+dx-2,cy+5,3,1);}
      ellipse(r,'#373b4c',5,20+bob,4,4);ellipse(r,'#90a2a3',5,19+bob,3,3);
      ellipse(r,'#373b4c',24,20+bob,4,4);ellipse(r,'#9bafa9',24,19+bob,3,3);
      r('#d0cfc1',4,17+bob,3,1);r('#d0cfc1',23,17+bob,3,1);
      r('#a66061',9,17+bob,13,3);r('#dc8e7c',9,17+bob,11,1);
      r('#9e5355',side?15:19,20+bob,3,6);r('#d89572',side?15:19,25+bob,2,1);
      if(!back){r('#b9a16d',12,24+bob,5,1);r('#b9a16d',14,23+bob,1,4);}
      break;
    case 'corvus':
      ellipse(r,ink,15,cy-4,13,3);ellipse(r,'#594e64',15,cy-5,12,2);
      hood(r,14,cy-7,7,4,'#51465a','#726076','#3d394e');r('#a38862',8,cy-5,13,1);
      if(!back){
        ellipse(r,ink,cx+dx,cy+1,7,5);ellipse(r,'#d7c8ac',cx+dx,cy+1,6,4);
        const beak=side?5:3;
        for(let i=0;i<beak;i++){r('#b2a497',cx+dx+i,cy+3+Math.floor(i/2),5-i,3);}
        ellipse(r,'#68564c',cx+dx+3,cy,3,3);ellipse(r,'#e1ba76',cx+dx+3,cy,2,2);r('#fff0af',cx+dx+3,cy-1,1,1);
        if(!side){ellipse(r,'#68564c',cx-3,cy,2,2);r('#d4be91',cx-3,cy,1,1);}
      }
      r('#ab9576',9,20+bob,12,1);r('#644e50',10,24+bob,10,3);r('#d0ad73',12,25+bob,2,1);
      break;
    case 'mira':
      hood(r,14,cy-3,9,5,'#a35b46','#cd8056','#7f504a');
      r(hair,7,cy,3,10);r('#c98b62',7,cy+2,2,8);ellipse(r,'#9a654c',8,cy+10,2,3);r('#c7d49e',6,cy+9,4,1);
      r('#ce917e',21,cy-2,2,4);
      if(!back){r('#e2d5b9',12+dx,20+bob,7,8);r('#b6a58e',12+dx,27+bob,7,2);r('#f4e3bf',12+dx,21+bob,2,5);}
      r('#e4aa88',10,29+bob,11,1);
      break;
    case 'faceless':
      hood(r,15,cy-2,9,8,coat,light,shade);
      if(!back){ellipse(r,ink,cx+dx,cy,6,6);ellipse(r,'#283344',cx+dx+1,cy+1,4,5);r('#c8d6bf',cx+dx+2,cy-1,2,1);r('#8fabb0',cx+dx+2,cy,1,1);}
      r('#ad90a3',6,22+bob,1,5);r('#87728d',23,22+bob,1,6);
      if(!back)sparkle(r,cx+dx,20+bob,'#efd48c');
      else {r('#937a9b',12,22+bob,5,1);r('#937a9b',14,20+bob,1,5);}
      break;
  }
}

export function makeCustomers(textures: Phaser.Textures.TextureManager):void{
  for(const who of customerLooks)for(const face of ['front','side','back'] as const)for(const stride of [-1,0,1]){
    texture(textures,`guest-${who}-${face}-${stride}`,30,36,r=>paintCustomer(r,who,face,stride));
  }
}
