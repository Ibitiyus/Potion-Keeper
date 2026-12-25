import type Phaser from 'phaser';
import type { PropKind } from '../model.ts';
import { bottle, book, ellipse, line, noise, palette as p, sparkle, texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

function candle(r: Paint, x: number, y: number): void {
  ellipse(r,'#493139',x+3,y+15,6,2);r('#be915d',x+1,y+13,5,2);
  r('#d4b68a',x,y+5,5,9);r('#f2d5a0',x,y+5,2,8);r('#b18b67',x+4,y+7,1,7);
  r('#774b3d',x+2,y+3,1,2);ellipse(r,'#d98148',x+2,y+1,2,3);r('#fff0b0',x+2,y,1,3);
}

function grain(r:Paint,x:number,y:number,w:number,h:number):void {
  for(let i=3;i<h-2;i+=5){
    const l=15+noise(i,x)%24;
    if(w>l+7) {const n=noise(x,y+i)%(w-l-2);r('#8f5e49',x+n,y+i,l,1);}
  }
}

function trim(r:Paint,x:number,y:number,w:number):void{
  r(p.ink,x,y+3,w,2);r('#80553f',x,y,w,4);r('#d9a570',x,y,w,1);
  for(let i=5;i<w-4;i+=12){r('#ab7c53',x+i,y+2,4,1);r('#e3b57b',x+i+1,y+1,1,1);}
}

function shelf(r: Paint): void {
  ellipse(r,'rgba(33,24,34,.5)',49,76,45,5);
  r(p.ink,1,5,96,72);r('#6d493d',4,4,90,74);
  r('#b17b50',6,2,86,5);r('#c6945e',4,4,90,2);r('#e5b678',9,2,80,1);
  r('#382d36',11,9,76,65);r('#514047',13,10,72,61);
  for(const yy of [15,36,57]){
    // Clusters, not a row of identical props: changing silhouettes and distinct colors.
    if(yy===15) {
      bottle(r,15,yy,'#97bd99');bottle(r,25,yy,'#75a1c0');
      r('#3a3238',39,yy+4,11,10);r('#a1b29a',40,yy+5,9,8);r('#d5c996',41,yy+2,7,3);r('#7d866a',42,yy+8,5,3);
      book(r,54,yy+1,7,12,'#8e5857');book(r,62,yy,7,13,'#6d8d85');book(r,70,yy+3,7,10,'#b18558');
    }else if(yy===36){
      bottle(r,15,yy,'#b18fae');bottle(r,26,yy,'#dba35d');bottle(r,37,yy,'#7db6ad');
      ellipse(r,'#352e36',58,yy+9,9,5);ellipse(r,'#b77d55',58,yy+8,8,4);ellipse(r,'#776953',58,yy+7,6,2);
      r('#686a54',73,yy+2,7,12);r('#b6a36e',73,yy+1,7,3);r('#e8cd90',74,yy+5,5,5);
    }else{
      book(r,15,yy,7,13,'#796d91');book(r,23,yy+3,7,10,'#805545');book(r,31,yy+1,7,12,'#65857a');
      ellipse(r,'#3f3339',54,yy+8,9,6);ellipse(r,'#d6a165',54,yy+7,7,5);r('#efd39b',52,yy+4,2,7);
      bottle(r,66,yy,'#b16c7c');bottle(r,76,yy,'#7eaf95');
    }
    trim(r,8,yy+13,82);
  }
  for(const x of [3,88]) {
    r('#352a31',x,6,8,71);r('#a16b4b',x+2,7,4,66);r('#d5a06b',x+2,8,1,64);
    r('#3c2c32',x,74,8,7);r('#b38053',x+2,73,4,2);
    for(let i=15;i<70;i+=17)r('#e0b07c',x+2,i,3,2);
  }
  r('#754f40',42,4,14,5);sparkle(r,49,6,'#e1ba7f');
}

function table(r: Paint, counter: boolean): void {
  ellipse(r,'rgba(35,25,34,.43)',59,57,56,4);
  // Body/base aligned to collision footprint; narrow bevel legs convey depth.
  r(p.ink,7,32,104,23);r('#67453d',9,35,100,18);r('#946247',12,37,94,12);
  for(const x of [12,97]) {r('#392c33',x,45,9,16);r('#9c684b',x+2,47,5,11);r('#c88a5b',x+2,49,1,7);}
  for(let x=22;x<96;x+=24){r('#6c493d',x,40,1,10);r('#bf8557',x+1,40,16,1);}
  r(p.ink,0,22,118,17);r('#ba8654',2,20,114,15);r('#daad73',3,20,112,2);
  r('#916345',2,35,114,4);r('#573e38',3,38,112,2);grain(r,3,22,112,12);
  if(counter){
    r('#6f5045',35,26,38,10);r(p.ink,36,25,36,10);r('#e0c495',38,24,32,10);
    line(r,'#b29a78',54,24,54,33);r('#c49d76',38,32,32,2);
    for(let j=25;j<31;j+=2){r('#9b785e',41,j,10,1);r('#9b785e',56,j,10,1);}
    // Brass merchant balance.
    r('#625745',88,13,3,18);r('#d6af6b',89,15,1,16);r('#b18c60',82,16,16,2);
    line(r,'#7a6b55',83,18,79,25);line(r,'#7a6b55',97,18,101,25);
    ellipse(r,'#735d4d',81,25,5,2);ellipse(r,'#d5a66f',97,25,5,2);
    r('#544139',83,30,12,2);candle(r,13,17);
  } else {
    candle(r,13,14);
    bottle(r,34,14,'#76b79e');bottle(r,45,17,'#d99674');
    ellipse(r,'#433436',67,31,12,4);ellipse(r,'#819481',67,28,10,5);ellipse(r,'#475951',67,26,7,2);
    line(r,'#a8b095',67,26,74,17);line(r,'#c8d6b1',68,25,75,16);
    r('#49383b',92,24,17,10);r('#d5bf92',91,23,17,9);r('#a27e61',91,29,17,2);
    for(let yy=24;yy<=28;yy+=2) r('#a47a67',94,yy,11,1);
    ellipse(r,'#c7955c',101,18,4,3);
  }
}

function cauldron(r: Paint): void {
  ellipse(r,'rgba(25,21,30,.5)',38,53,33,5);
  ellipse(r,'#67433c',37,51,27,6);ellipse(r,'#a75f42',37,49,26,5);
  ellipse(r,'#ce8653',37,48,20,4);ellipse(r,'#ecae5e',37,48,14,3);
  for(const [x,y] of [[17,47],[25,44],[45,45],[57,46]]){r('#503740',x,y,4,5);r('#f6cb74',x+1,y+1,2,2);}
  r(p.ink,15,24,5,25);r(p.ink,55,24,5,25);r('#605165',17,39,3,9);r('#605165',56,39,3,9);
  ellipse(r,p.ink,37,32,26,17);ellipse(r,'#3d3c4c',37,30,24,15);ellipse(r,'#514c60',35,29,20,13);
  r('#6a687a',18,30,2,8);r('#83778a',21,36,2,5);r('#332d3f',49,33,4,9);
  ellipse(r,'#1c2833',37,19,26,9);ellipse(r,'#96938e',37,18,24,7);ellipse(r,'#20313b',37,18,22,6);
  ellipse(r,'#377776',37,19,20,5);ellipse(r,'#73b5a1',37,19,16,3);ellipse(r,'#bfe1ad',32,18,6,1);
  for(const [x,y] of [[32,11],[43,8],[49,14],[27,5]]){ellipse(r,'#638e8a',x,y,2,2);r('#d5e5bb',x,y-1,1,1);}
  r('#807387',10,24,5,6);r('#807387',60,24,5,6);
  sparkle(r,33,6,'#bbd5ab');
}

function crate(r: Paint): void {
  ellipse(r,'rgba(35,25,34,.48)',35,43,33,3);
  r(p.ink,4,13,62,31);r('#614338',6,15,58,27);
  r('#996746',6,21,58,12);r('#ba8758',8,20,54,2);r('#563a36',8,31,54,2);
  r('#51383a',8,35,54,6);r('#936143',9,35,52,1);
  r(p.ink,4,12,62,12);r('#af7f53',7,11,56,11);grain(r,8,12,54,9);
  trim(r,6,20,58);
  for(const x of [12,52]){r('#543d40',x,13,6,28);r('#b68b65',x+1,13,3,28);r('#e7c38c',x+1,14,1,25);}
  r('#352c36',31,22,10,11);r('#bca06e',32,23,8,9);r('#f2d099',33,24,6,1);r('#45353c',35,26,2,4);
}

function plant(r: Paint): void {
  ellipse(r,'rgba(35,25,34,.44)',20,45,16,3);
  ellipse(r,'#3a2b36',20,39,11,8);ellipse(r,'#ae7657',20,39,9,7);
  r('#d39e77',12,35,3,8);r('#714a44',24,36,4,8);ellipse(r,'#513c3b',20,32,12,4);ellipse(r,'#805644',20,32,9,2);
  line(r,'#5c6e56',20,33,17,10);line(r,'#587957',20,33,29,13);line(r,'#6d8e66',20,32,10,20);
  for(const [cx,cy,rx,ry,c] of [[16,13,6,9,'#689d78'],[8,20,6,4,'#548c74'],[29,16,8,5,'#8fba8a'],[25,6,3,5,'#b6cb92'],[25,26,5,4,'#5d987f'],[11,27,5,4,'#87b18c']] as const){
    ellipse(r,'#354e4a',cx,cy,rx+1,ry+1);ellipse(r,c,cx,cy,rx,ry);line(r,'#adc7a0',cx-2,cy-2,cx,cy+1);
  }
  for(const [x,y] of [[24,5],[29,14],[9,18]]){ellipse(r,'#d9b8a0',x,y,2,2);r('#a46b7d',x,y,1,1);}
}
export function makeFurniture(textures: Phaser.Textures.TextureManager):void {
  const designs: Record<Extract<PropKind,'shelf'|'desk'|'counter'|'cauldron'|'crate'|'plant'>,[number,number,(r:Paint)=>void]> = {
    shelf:[98,82,shelf],desk:[118,62,r=>table(r,false)],counter:[118,62,r=>table(r,true)],
    cauldron:[76,59,cauldron],crate:[70,47,crate],plant:[42,48,plant],
  };
  for(const [key,[w,h,draw]] of Object.entries(designs))texture(textures,key,w,h,draw);
}
