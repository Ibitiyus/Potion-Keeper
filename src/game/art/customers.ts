import type Phaser from 'phaser';
import { ellipse, line, palette, sparkle, texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

export const customerLooks = ['agata', 'edgar', 'corvus', 'mira', 'faceless'] as const;
export type CustomerLook = typeof customerLooks[number];
export type CustomerFacing = 'front' | 'back' | 'side';
export type CustomerPose = 'normal'|'idle'|'blink'|'gesture'|'happy';
const colors:Record<CustomerLook,[string,string,string,string,string,string]> = {
  agata:['#566f53','#8da67b','#384f45','#c8bcaa','#e5b68f','#a57570'],
  edgar:['#57747c','#a0b6b5','#3e4f62','#d0bfa1','#dbab85','#99665e'],
  corvus:['#424258','#766986','#292c42','#524958','#c1b19b','#8b786e'],
  mira:['#9e6970','#dd9c8c','#704957','#a86848','#f1c39f','#bb826f'],
  faceless:['#5b4975','#967a9c','#41364f','#38344b','#1d2634','#293141'],
};
const ink=palette.ink;
function hood(r:Paint, cx:number,cy:number,rx:number,ry:number,coat:string,light:string,shadow:string):void {
  ellipse(r,ink,cx,cy,rx+1,ry+1);ellipse(r,coat,cx,cy,rx,ry);
  ellipse(r,light,cx-2,cy-3,Math.max(1,rx-4),Math.max(1,ry-4));
  r(shadow,cx+rx-3,cy-1,2,ry-1);
}

export function paintCustomer(r:Paint,who:CustomerLook,face:CustomerFacing,stride:number,pose:CustomerPose='normal'):void {
  const [coat,light,shade,hair,skin,skinShade]=colors[who];
  const bob=Number(Math.abs(stride)===2||pose==='idle'||pose==='gesture'),side=face==='side',back=face==='back';
  const dx=side?2:0,cx=15,cy=(who==='agata'?12:who==='edgar'?9:who==='mira'?13:who==='faceless'?10:11)+bob;
  const swing=Math.sign(stride);
  ellipse(r,'rgba(24,22,32,.48)',15,33,12,2);
  const feet=who==='edgar'?[8,18]:[10,17];
  for(const [x,v] of [[feet[0],stride],[feet[1],-stride]]){
    const shift=side?Math.sign(v):0,y=Math.min(31,29+(back?-v:v));
    r(ink,x+shift,y,6,5);r(who==='edgar'?'#4b5360':'#754e44',x+shift+1,y+1,4,3);
    r('#c09c77',x+shift+1,y+3,2,1);
  }
  const width=who==='edgar'?11:who==='mira'?8:who==='corvus'?7:9;
  const lower=who==='faceless'?12:who==='corvus'?10:width;
  ellipse(r,ink,cx,25+bob,lower+1,7);ellipse(r,coat,cx,25+bob,lower,6);
  ellipse(r,ink,cx,20+bob,width,5);ellipse(r,coat,cx,20+bob,width-1,4);
  r(light,9,20+bob,3,6);r(shade,19,23+bob,3,6);
  // Coat panels and layered seams rather than a flat oval.
  line(r,shade,14,19+bob,13+swing,29+bob);line(r,light,10,20+bob,9,27+bob);
  r(shade,8,28+bob,14,2);r(skinShade,5,24+bob-swing,3,3);r(skin,5,24+bob-swing,2,2);
  r(skinShade,23,24+bob+swing,3,3);r(skin,23,24+bob+swing,2,2);
  // Hair silhouette and directional features.
  const rx=who==='edgar'?7:who==='mira'?7:8;
  hood(r,cx,cy,rx,6,hair,hair,skinShade);
  if(!back && who!=='faceless'){
    ellipse(r,skinShade,cx+dx,cy+2,6,5);ellipse(r,skin,cx+dx-1,cy+1,5,4);
    r('#f8dfaf',cx+dx-3,cy-1,3,1);
    r(pose==='blink'?skinShade:ink,cx+dx+2,cy+1,2,pose==='blink'?1:2);
    if(!side)r(pose==='blink'?skinShade:ink,cx-3,cy+1,2,pose==='blink'?1:2);
    r('#d08c77',cx+dx,cy+4,3,1);
    if(pose==='happy')r('#7d514d',cx+dx+1,cy+3,1,2);
  }
  switch(who){
    case 'agata': {
      // Sage bonnet with stitched ribbon, white curls, apron and a woven herb basket.
      hood(r,14,cy-4,9,5,coat,light,shade);
      r('#b4c39f',8,cy-7,5,1);r('#73946f',6,cy-4,2,4);r('#e2c47e',7,cy-2,12,1);
      r('#f0dbc1',8,cy+1,2,5);r('#d9c8b3',20,cy+1,2,4);
      r('#fbefcf',8,cy+2,1,2);r('#738068',6,cy+4,2,5);
      if(!back){
        r('#af9572',12,20+bob,6,2);r('#ead6ac',12,22+bob,6,7);r('#b89b7b',12,28+bob,6,2);
        r('#e9c78e',14,21+bob,2,3);r('#67775b',15,25+bob,1,2);
        r('#a7b394',10,27+bob,1,1);r('#a7b394',19,28+bob,1,1);
      } else {
        line(r,'#c9b993',10,20+bob,18,28+bob);line(r,'#c9b993',20,20+bob,12,28+bob);
        r('#ddc394',13,26+bob,4,2);
      }
      const basketY=27+bob+swing+(pose==='gesture'?-2:0);
      ellipse(r,ink,23,basketY,6,4);ellipse(r,'#b28255',23,basketY,5,3);
      r('#eac590',19,basketY-2,9,1);
      r('#755039',20,basketY,7,1);r('#d6ac74',21,basketY+1,5,1);
      for(const x of [20,23,26])r('#805841',x,basketY-1,1,3);
      for(const [x,y] of [[21,-6],[25,-7],[27,-5]]){
        line(r,'#97ba83',x,basketY-2,x-1,basketY+y);r('#d3b5c6',x-1,basketY+y,2,2);
        r('#d9dcb6',x,basketY+y,1,1);
      }
      break;
    }
    case 'edgar':
      // Broad veteran's pauldrons, silver hair, stubble and a torn crimson scarf.
      hood(r,15,cy-3,8,4,'#a1a7a5','#c6cebf','#657076');
      r('#e2d5b9',10,cy-5,6,1);r('#7f8e98',17,cy-4,4,1);r('#9ca4a0',7,cy,2,4);
      if(!back){
        ellipse(r,'#a79a94',cx+dx,cy+5,4,2);r('#d0bba9',cx+dx-2,cy+5,3,1);
        r('#6b615b',cx+dx-4,cy-1,3,1);r('#6b615b',cx+dx+1,cy-1,3,1);
        if(!side){r('#985852',12,cy+2,1,2);r('#ba8275',12,cy+1,1,1);}
      }
      ellipse(r,'#373b4c',5,20+bob,4,4);ellipse(r,'#90a2a3',5,19+bob,3,3);
      ellipse(r,'#373b4c',24,20+bob,4,4);ellipse(r,'#9bafa9',24,19+bob,3,3);
      r('#d0cfc1',4,17+bob,3,1);r('#d0cfc1',23,17+bob,3,1);
      r('#667986',4,21+bob,3,1);r('#667986',23,21+bob,3,1);
      r('#a66061',9,17+bob,13,3);r('#dc8e7c',9,17+bob,11,1);
      const tail=side?15:19;
      r('#9e5355',tail,20+bob,3,5);r('#ae6461',tail+swing,24+bob,3,3);r('#d89572',tail+swing,25+bob,2,1);
      if(!back){
        r('#b9a16d',12,24+bob,5,1);r('#b9a16d',14,23+bob,1,4);
        for(const y of [26,28])r('#cbb88c',11,y+bob,1,1);
      } else {
        r('#303e4d',11,21+bob,8,7);r('#536477',12,22+bob,6,4);
        r('#b5a078',14,24+bob,3,2);line(r,'#9f805e',9,20+bob,20,29+bob);
      }
      break;
    case 'corvus': {
      // Distinct raven profile, leather hat with buckle, black bottle bandolier.
      ellipse(r,ink,15,cy-4,13,3);ellipse(r,'#594e64',15,cy-5,12,2);
      hood(r,14,cy-7,7,4,'#51465a','#726076','#3d394e');r('#a38862',8,cy-5,13,1);
      r('#d8bf80',18,cy-6,3,2);r('#493b4c',19,cy-6,1,1);
      if(!back){
        ellipse(r,ink,cx+dx,cy+1,7,5);ellipse(r,'#d7c8ac',cx+dx,cy+1,6,4);
        const beak=side?7:4;
        for(let i=0;i<beak;i++){r(ink,cx+dx+i,cy+3+Math.floor(i/2),Math.min(7-i,5),4);r('#b2a497',cx+dx+i,cy+3+Math.floor(i/2),Math.min(7-i,4),2);}
        ellipse(r,'#68564c',cx+dx+3,cy,3,3);ellipse(r,'#e1ba76',cx+dx+3,cy,2,2);r('#fff0af',cx+dx+3,cy-1,1,1);
        if(!side){ellipse(r,'#68564c',cx-3,cy,2,2);r('#d4be91',cx-3,cy,1,1);}
        r('#8f7a63',cx+dx+1,cy+3,1,1);
      }
      line(r,'#ab9576',9,19+bob,21,28+bob);r('#644e50',10,24+bob,10,3);r('#d0ad73',12,25+bob,2,1);
      for(const x of [17,20,23]){r('#201f31',x,25+bob,3,4);r('#92a4a0',x+1,26+bob,1,2);r('#b89b6c',x+1,25+bob,1,1);}
      const staffX=side?26:5,staffY=pose==='gesture'?17:20;
      r('#372f34',staffX,staffY,2,13);r('#a38a65',staffX,staffY,1,11);
      r('#ddc184',staffX-1,staffY-1,3,2);
      break;
    }
    case 'mira':
      // Shorter silhouette, russet braid, linen apron with floral stitches and market satchel.
      hood(r,14,cy-3,8,5,'#a35b46','#cd8056','#7f504a');
      r('#e4ac73',10,cy-6,5,1);r('#a86848',7,cy,3,9);
      const braid=7+swing;
      for(let j=0;j<4;j++){r('#734637',braid+(j%2),cy+2+j*2,3,2);r('#c98b62',braid+(j%2),cy+2+j*2,2,1);}
      r('#c7d49e',braid,cy+9,4,1);r('#9a654c',braid+1,cy+10,2,2);
      r('#ce917e',21,cy-2,2,4);r('#dfc5a4',20,cy+4,2,1);
      if(!back){
        r('#e2d5b9',12+dx,21+bob,7,7);r('#b6a58e',12+dx,27+bob,7,2);r('#f4e3bf',12+dx,22+bob,2,5);
        r('#c87b8c',15+dx,25+bob,1,1);r('#81996d',15+dx,26+bob,2,1);
      } else {r('#d6c6ac',10,23+bob,10,2);r('#ebd7b8',14,23+bob,2,6);}
      r('#e4aa88',10,29+bob,11,1);
      r('#553942',22,24+bob+swing,5,5);r('#b18360',23,24+bob+swing,4,4);r('#e1b580',23,24+bob+swing,3,1);
      break;
    case 'faceless':
      // Tall asymmetrical hood and wide cape; cold glint instead of a human face.
      hood(r,15,cy-2,9,8,coat,light,shade);
      r(shade,15,0,4,2);r('#b39ab8',9,cy-6,3,1);r(light,7,cy-4,2,4);
      if(!back){
        ellipse(r,ink,cx+dx,cy,6,6);ellipse(r,'#283344',cx+dx+1,cy+1,4,5);
        r(pose==='blink'?'#637e89':'#c8d6bf',cx+dx+2,cy-1,2,1);
        if(!side)r('#90abb0',cx-3,cy-1,2,1);
      }
      line(r,'#4b3b64',9,19+bob,5+swing,30+bob);line(r,'#aa8ea9',8,20+bob,7+swing,29+bob);
      line(r,'#81718f',22,19+bob,24+swing,29+bob);r('#a086a4',23+swing,30+bob,1,1);
      if(!back)sparkle(r,cx+dx,20+bob,'#efd48c');
      else {r('#937a9b',12,22+bob,5,1);r('#937a9b',14,20+bob,1,5);r('#d8c28b',14,22+bob,1,1);}
      r('#271f36',21,25+bob+swing,5,5);r('#564666',22,26+bob+swing,3,3);r('#8fbdc4',23,26+bob+swing,1,1);
      break;
  }
  if(pose==='gesture'&&!back&&who!=='faceless'){
    const x=side?23:24,y=cy+6;
    r(ink,x-1,y,4,6);r(coat,x,y+1,2,4);r(skin,x,y,2,2);r(light,x,y+3,2,1);
  }
}
export function makeCustomers(textures: Phaser.Textures.TextureManager):void{
  for(const who of customerLooks)for(const face of ['front','side','back'] as const){
    for(const stride of [-2,-1,0,1,2]) texture(textures,`guest-${who}-${face}-${stride}`,30,36,r=>paintCustomer(r,who,face,stride));
    for(const pose of ['idle','blink','gesture','happy'] as const) texture(textures,`guest-${who}-${face}-${pose}`,30,36,r=>paintCustomer(r,who,face,0,pose));
  }
}
