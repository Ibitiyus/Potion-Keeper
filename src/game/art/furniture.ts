import type Phaser from 'phaser';
import type { PropKind } from '../model.ts';
import { bottle, book, ellipse, line, noise, palette as p, sparkle, texture, pixels } from './pixels.ts';
import type { Paint } from './pixels.ts';

function candle(r: Paint, x: number, y: number): void {
  ellipse(r,'#493139',x+3,y+15,6,2);r('#be915d',x+1,y+13,5,2);
  r('#d4b68a',x,y+5,5,9);r('#f2d5a0',x,y+5,2,8);r('#b18b67',x+4,y+7,1,7);
  r('#774b3d',x+2,y+3,1,2);ellipse(r,'#d98148',x+2,y+1,2,3);r('#fff0b0',x+2,y,1,3);
}

function grain(r:Paint,x:number,y:number,w:number,h:number):void {
  for(let i=2;i<h-1;i+=3) {
    const n=noise(x,y+i)%Math.max(1,w-8);
    const l=Math.min(8+noise(i,x)%17,w-n-2);
    if(l>1){r('#93634c',x+n,y+i,l,1);if(i+1<h-1)r('#c28c60',x+n+2,y+i+1,Math.max(1,l-4),1);}
  }
  if(w>42){ellipse(r,'#8d5d49',x+Math.round(w*.64),y+Math.floor(h*.55),4,2);r('#ba855a',x+Math.round(w*.64)-2,y+Math.floor(h*.55),3,1);}
}
function woodPanel(r:Paint,x:number,y:number,w:number,h:number):void{
  r('#4f3838',x,y,w,h);r('#a2714b',x+1,y+1,w-2,h-2);
  r('#cf995f',x+2,y+1,w-4,1);r('#67443e',x+2,y+h-2,w-4,1);
  grain(r,x+3,y+2,w-6,h-4);
  for(const yy of [y+2,y+h-4])for(const xx of [x+2,x+w-4])r('#4d3838',xx,yy,1,1);
}
function roundFlask(r:Paint,x:number,y:number,liquid:string):void{
  const c={o:'#292a37',b:'#d8bd8e',s:'#708b8b',g:'#46656f',w:'#d4e4c4',p:liquid};
  pixels(r,['....ooo....','....bbb....','....oso....','....ogo....','...ogso....','..ogggoo...','.ogsppggo..','.ogwpppggo.','.ogppppggo.','.ogppppggo.','..ogppggo..','...ooooo...'],c,x,y);
}
function jar(r:Paint,x:number,y:number,liquid:string,label:string):void {
  const c={o:'#292a37',b:'#b28c62',l:'#e1bc83',g:'#728e85',w:'#b7c8aa',p:liquid,e:label};
  pixels(r,['.ooooooo.','.blllllb.','.ooooooo.','ogggggggo','ogpwwpggo','ogwpppggo','ogeeeeego','ogeeeeego','ogpppppgo','ogpppppgo','.ooooooo.'],c,x,y);
}
function cloth(r:Paint,x:number,y:number,w:number,h:number,color:string):void{
  r('#45353f',x-1,y+1,w+2,h);r(color,x,y,w,h);
  r('#c3a187',x,y+1,w,1);r('#674d55',x,y+h-1,w,1);
  for(let xx=x+2;xx<x+w-2;xx+=4){r('#ac8a7b',xx,y+4,2,1);r('#ac8a7b',xx,y+h-4,2,1);}
}
function trim(r:Paint,x:number,y:number,w:number):void{
  r(p.ink,x,y+3,w,2);r('#80553f',x,y,w,4);r('#d9a570',x,y,w,1);
  for(let i=5;i<w-4;i+=12){r('#ab7c53',x+i,y+2,4,1);r('#e3b57b',x+i+1,y+1,1,1);}
}

function shelf(r: Paint, merchant=false): void {
  ellipse(r,'rgba(33,24,34,.5)',49,76,45,5);
  r(p.ink,1,5,96,72);r('#6d493d',4,4,90,74);
  r('#b17b50',6,2,86,5);r('#c6945e',4,4,90,2);r('#e5b678',9,2,80,1);
  r('#382d36',11,9,76,65);r('#514047',13,10,72,61);
  for(let x=14;x<86;x+=12){r('#3f343b',x,12,1,59);r('#5e4948',x+1,12,1,59);}
  r('#332b35',12,10,73,3);
  for(let x=12;x<85;x+=7)r('#614641',x,12,2,1);
  for(const yy of [15,36,57]){
    // Clusters, not a row of identical props: changing silhouettes and distinct colors.
    if(merchant && yy===15) {
      bottle(r,15,yy,'#7eb09c');roundFlask(r,25,yy+1,'#c7a6bb');bottle(r,39,yy,'#ca9667');
      r('#6b4d43',55,yy+6,25,8);r('#99806c',56,yy+5,23,1);
      r('#ded0b0',58,yy+7,8,4);r('#857561',59,yy+8,6,1);
      r('#dec8a4',68,yy+7,9,4);r('#b19768',69,yy+8,7,1);
    }else if(merchant && yy===36){
      roundFlask(r,15,yy+1,'#8eb798');jar(r,28,yy+2,'#ac967d','#d5c899');
      jar(r,39,yy+2,'#768d77','#d9c5a1');bottle(r,51,yy,'#b67e88');
      ellipse(r,'#2b2c37',71,yy+8,9,5);ellipse(r,'#b0a081',71,yy+7,8,4);
      ellipse(r,'#776d61',71,yy+6,6,2);r('#d6b987',65,yy+5,4,1);
    }else if(merchant && yy===57){
      cloth(r,15,yy+7,24,7,'#88616b');
      r('#9a8b73',17,yy+5,19,3);
      roundFlask(r,42,yy+1,'#b49bc5');roundFlask(r,55,yy+1,'#dbad78');
      bottle(r,72,yy,'#94bfbe');
    }else if(yy===15) {
      roundFlask(r,15,yy+1,'#97bd99');bottle(r,26,yy,'#75a1c0');
      jar(r,39,yy+2,'#8eaa8d','#d8b98e');
      book(r,54,yy+1,7,12,'#8e5857');book(r,62,yy,7,13,'#6d8d85');book(r,70,yy+3,7,10,'#b18558');
    }else if(yy===36){
      bottle(r,15,yy,'#b18fae');roundFlask(r,26,yy+1,'#dba35d');bottle(r,37,yy,'#7db6ad');
      ellipse(r,'#352e36',58,yy+9,9,5);ellipse(r,'#b77d55',58,yy+8,8,4);ellipse(r,'#776953',58,yy+7,6,2);
      jar(r,73,yy+2,'#778b69','#e2c68d');
    }else{
      book(r,15,yy,7,13,'#796d91');book(r,23,yy+3,7,10,'#805545');book(r,31,yy+1,7,12,'#65857a');
      ellipse(r,'#3f3339',54,yy+8,9,6);ellipse(r,'#d6a165',54,yy+7,7,5);r('#efd39b',52,yy+4,2,7);
      roundFlask(r,66,yy+1,'#b16c7c');bottle(r,76,yy,'#7eaf95');
    }
    trim(r,8,yy+13,82);
    // Category tags, small scuffs, fastening pegs.
    for(const x of [17,46,74]) {
      r('#c6aa79',x,yy+14,6,2);r('#937851',x+1,yy+14,3,1);
      r('#593c3b',x+8,yy+16,3,1);
    }
  }
  for(const x of [3,88]) {
    r('#352a31',x,6,8,71);r('#a16b4b',x+2,7,4,66);r('#d5a06b',x+2,8,1,64);
    r('#3c2c32',x,74,8,7);r('#b38053',x+2,73,4,2);
    r('#70483e',x+4,15,1,48);r('#b98152',x+3,24,1,11);
    for(let i=15;i<70;i+=17)r('#e0b07c',x+2,i,3,2);
  }
  r('#754f40',36,4,26,6);
  line(r,'#edc88a',39,6,45,5);line(r,'#edc88a',59,6,53,5);sparkle(r,49,6,'#e1ba7f');
}

function table(r: Paint, counter: boolean): void {
  ellipse(r,'rgba(35,25,34,.43)',59,57,56,4);
  // Body/base aligned to collision footprint; narrow bevel legs convey depth.
  r(p.ink,7,32,104,23);r('#67453d',9,35,100,18);r('#946247',12,37,94,12);
  for(const x of [12,97]) {r('#392c33',x,45,9,16);r('#9c684b',x+2,47,5,11);r('#c88a5b',x+2,49,1,7);}
  for(let x=22;x<94;x+=24){
    woodPanel(r,x,40,22,12);
    r('#c49a60',x+9,43,5,3);r('#665042',x+10,44,3,1);
    if(counter){line(r,'#c29a68',x+3,48,x+7,46);line(r,'#c29a68',x+19,48,x+15,46);}
  }
  r(p.ink,0,22,118,17);r('#ba8654',2,20,114,15);r('#daad73',3,20,112,2);
  r('#916345',2,35,114,4);r('#573e38',3,38,112,2);grain(r,3,22,112,12);
  if(counter){
    cloth(r,30,22,49,16,'#7d616b');
    r('#6f5045',35,26,38,10);r(p.ink,36,25,36,10);r('#e0c495',38,24,32,10);
    line(r,'#b29a78',54,24,54,33);r('#c49d76',38,32,32,2);
    for(let j=25;j<31;j+=2){r('#9b785e',41,j,10,1);r('#9b785e',56,j,10,1);}
    // Brass merchant balance.
    r('#625745',88,13,3,18);r('#d6af6b',89,15,1,16);r('#b18c60',82,16,16,2);
    line(r,'#7a6b55',83,18,79,25);line(r,'#7a6b55',97,18,101,25);
    ellipse(r,'#735d4d',81,25,5,2);ellipse(r,'#d5a66f',97,25,5,2);
    r('#544139',83,30,12,2);candle(r,13,17);
    for(const [x,y] of [[22,29],[27,30],[76,30]]) {ellipse(r,'#806044',x,y,2,1);r('#f1cc82',x,y-1,2,1);}
    // Ink pot and quill beside the ledger.
    ellipse(r,'#38323d',72,24,3,3);r('#7e7480',71,22,2,1);line(r,'#e7d5ac',72,23,76,14);r('#cab58f',74,16,3,2);
  } else {
    cloth(r,26,24,57,9,'#8b7b71');
    candle(r,13,14);roundFlask(r,34,14,'#76b79e');bottle(r,45,17,'#d99674');
    jar(r,22,18,'#8e9f71','#d4c396');
    // Botanical specimen and tray with glistening crystals under the mortar.
    r('#57423d',52,30,11,3);r('#be9260',53,30,9,1);
    for(const [xx,yy] of [[55,27],[58,27],[61,29]]){
      line(r,'#769776',xx,yy+4,xx+2,yy);ellipse(r,'#a4bf83',xx+1,yy,2,1);
    }
    ellipse(r,'#433436',67,31,12,4);ellipse(r,'#819481',67,28,10,5);ellipse(r,'#475951',67,26,7,2);
    line(r,'#a8b095',67,26,74,17);line(r,'#c8d6b1',68,25,75,16);
    r('#49383b',92,24,17,10);r('#d5bf92',91,23,17,9);r('#a27e61',91,29,17,2);
    for(let yy=24;yy<=28;yy+=2) r('#a47a67',94,yy,11,1);
    ellipse(r,'#c7955c',101,18,4,3);
    r('#674b44',103,30,9,2);r('#a8a086',104,30,8,1);
    line(r,'#d4c9a0',107,29,111,25);r('#b0a886',110,26,2,1);
  }
}

/** Distinct study station: the lamp, specimen rack, parchment and magnifier
 *  are painted at the same scale as the other shop furniture. */
function researchDesk(r: Paint): void {
  table(r,false);
  // Worn blue-green working mat and a brushed brass magnifier.
  cloth(r,36,22,47,14,'#496e68');
  r('#6f4a36',65,24,16,10);r('#c6ad7b',66,24,15,8);
  line(r,'#b1aa76',68,28,74,25);line(r,'#668b64',70,30,77,24);
  ellipse(r,'#292c3d',57,18,11,8);ellipse(r,'#9b7952',57,18,10,7);
  ellipse(r,'#e1bd6e',57,18,9,6);ellipse(r,'#467475',57,18,7,5);
  ellipse(r,'#77a4a0',56,17,6,4);line(r,'#d7eac5',52,16,55,14);
  line(r,'#292b38',63,24,73,34);line(r,'#895f46',63,23,73,33);
  line(r,'#d2a777',64,24,72,32);
  // Labelled botanical samples, a folded recipe slip and a specimen rack.
  r('#483637',7,26,22,8);r('#b69764',9,27,17,5);
  for (const [x,y,c] of [[11,27,'#91b782'],[17,27,'#bfa36b'],[23,27,'#9d8bae']] as const){
    ellipse(r,p.ink,x,y,3,2);ellipse(r,c,x,y,2,1);
  }
  r('#403337',86,14,24,13);r('#8f624a',87,15,23,11);
  for(const [x,c] of [[88,'#76b79e'],[95,'#a5a2cf'],[102,'#c68b67']] as const){
    r('#e2cb94',x,13,5,2);r('#263744',x,15,5,8);r(c,x+1,19,3,3);r('#cbe2c0',x+1,15,1,3);
  }
  r('#3a3b46',103,29,8,2);r('#d6b77c',104,28,7,1);
  sparkle(r,55,14,'#eadc9b');
}

function cauldron(r: Paint): void {
  ellipse(r,'rgba(25,21,30,.5)',38,53,33,5);
  ellipse(r,'#67433c',37,51,27,6);ellipse(r,'#a75f42',37,49,26,5);
  ellipse(r,'#ce8653',37,48,20,4);ellipse(r,'#ecae5e',37,48,14,3);
  for(const [x,y] of [[17,47],[25,44],[45,45],[57,46]]){r('#503740',x,y,4,5);r('#f6cb74',x+1,y+1,2,2);}
  r(p.ink,15,24,5,25);r(p.ink,55,24,5,25);r('#605165',17,39,3,9);r('#605165',56,39,3,9);
  ellipse(r,p.ink,37,32,26,17);ellipse(r,'#3d3c4c',37,30,24,15);ellipse(r,'#514c60',35,29,20,13);
  r('#6a687a',18,30,2,8);r('#83778a',21,36,2,5);r('#332d3f',49,33,4,9);
  // Hammered iron, brass bands and engraved sun-moon alloy craft marks.
  for(const [x,y] of [[23,30],[29,34],[34,39],[39,31],[46,38],[53,28],[26,41]]) {
    r('#666072',x,y,3,1);r('#453b52',x+1,y+1,2,1);
  }
  line(r,'#958293',20,31,24,36);line(r,'#958293',24,36,31,40);
  r('#6d5b6e',19,43,34,2);r('#a58062',22,42,28,1);
  for(const x of [24,31,44,51]){r('#d3ae7b',x,42,1,1);r('#312c3b',x+1,43,1,1);}
  ellipse(r,'#302c3a',37,34,5,5);ellipse(r,'#936d61',37,33,4,4);
  r('#d4ad75',36,30,2,6);r('#d4ad75',34,32,6,2);
  ellipse(r,'#1c2833',37,19,26,9);ellipse(r,'#96938e',37,18,24,7);ellipse(r,'#20313b',37,18,22,6);
  ellipse(r,'#377776',37,19,20,5);ellipse(r,'#73b5a1',37,19,16,3);ellipse(r,'#bfe1ad',32,18,6,1);
  ellipse(r,'#598f86',41,18,2,1);r('#d5e5bb',41,17,1,1);
  for(const [x,y] of [[13,23],[59,23]]) {r('#d3ac80',x,y,3,2);r('#3b303e',x+1,y+1,1,1);}
  r('#807387',10,24,5,6);r('#807387',60,24,5,6);

}

function crate(r: Paint): void {
  ellipse(r,'rgba(35,25,34,.48)',35,43,33,3);
  r(p.ink,4,13,62,31);r('#614338',6,15,58,27);
  r('#996746',6,21,58,12);r('#ba8758',8,20,54,2);r('#563a36',8,31,54,2);
  r('#51383a',8,35,54,6);r('#936143',9,35,52,1);
  woodPanel(r,18,24,13,15);woodPanel(r,40,24,12,15);
  for(const xx of [20,44]){line(r,'#d1a26d',xx,29,xx+5,31);r('#60453f',xx+5,32,1,1);}
  r(p.ink,4,12,62,12);r('#af7f53',7,11,56,11);grain(r,8,12,54,9);
  trim(r,6,20,58);
  for(const x of [12,52]){r('#543d40',x,13,6,28);r('#b68b65',x+1,13,3,28);r('#e7c38c',x+1,14,1,25);}
  r('#352c36',31,22,10,11);r('#bca06e',32,23,8,9);r('#f2d099',33,24,6,1);r('#45353c',35,26,2,4);
  r('#775140',20,13,26,7);r('#c4ac87',22,13,23,6);r('#e4cba3',22,13,23,1);
  for(let x=25;x<43;x+=4)r('#806751',x,16,2,1);
  for(const x of [12,52])for(const y of [15,23,39]) {r('#6b5347',x+2,y,2,2);r('#ddc08e',x+2,y,1,1);}

}

function plant(r: Paint, violet=false): void {
  ellipse(r,'rgba(35,25,34,.44)',20,45,16,3);
  ellipse(r,'#3a2b36',20,39,11,8);ellipse(r,'#ae7657',20,39,9,7);
  r('#d39e77',12,35,3,8);r('#714a44',24,36,4,8);
  for(let x=14;x<25;x+=4){line(r,'#c99976',x,38,x+3,40);line(r,'#855549',x+3,40,x,42);}
  r('#dba88b',16,43,9,1);ellipse(r,'#513c3b',20,32,12,4);ellipse(r,'#805644',20,32,9,2);
  if(violet) {
    for(let i=0;i<5;i++){
      const endX=6+i*7,endY=4+(i%3)*5;
      line(r,'#668b79',20,34,endX,endY);
      for(let j=0;j<4;j++) {
        const yy=endY+j*5;
        const xx=Math.round(endX+(20-endX)*j/6);
        ellipse(r,'#33534c',xx+(j%2?3:-3),yy+2,4,2);
        ellipse(r,'#7fa483',xx+(j%2?3:-3),yy+1,3,1);
      }
      ellipse(r,'#625873',endX,endY,4,3);ellipse(r,'#b4a1ba',endX-1,endY-1,3,2);r('#ead0c0',endX,endY,1,1);
    }
    return;
  }
  line(r,'#5c6e56',20,33,17,10);line(r,'#587957',20,33,29,13);line(r,'#6d8e66',20,32,10,20);
  for(const [cx,cy,rx,ry,c] of [[16,13,6,9,'#689d78'],[8,20,6,4,'#548c74'],[29,16,8,5,'#8fba8a'],[25,6,3,5,'#b6cb92'],[25,26,5,4,'#5d987f'],[11,27,5,4,'#87b18c']] as const){
    ellipse(r,'#354e4a',cx,cy,rx+1,ry+1);ellipse(r,c,cx,cy,rx,ry);line(r,'#adc7a0',cx-2,cy-2,cx,cy+1);
  }
  for(const [x,y] of [[24,5],[29,14],[9,18]]){ellipse(r,'#d9b8a0',x,y,2,2);r('#a46b7d',x,y,1,1);}
}
export function makeFurniture(textures: Phaser.Textures.TextureManager):void {
  const designs: Record<Extract<PropKind,'shelf'|'desk'|'counter'|'cauldron'|'crate'|'plant'> | 'shelf-right' | 'plant-right' | 'research-desk',[number,number,(r:Paint)=>void]> = {
    shelf:[98,82,r=>shelf(r)],'shelf-right':[98,82,r=>shelf(r,true)],desk:[118,62,r=>table(r,false)],'research-desk':[118,62,researchDesk],counter:[118,62,r=>table(r,true)],
    cauldron:[76,59,cauldron],crate:[70,47,crate],plant:[42,48,r=>plant(r)],'plant-right':[42,48,r=>plant(r,true)],
  };
  for(const [key,[w,h,draw]] of Object.entries(designs))texture(textures,key,w,h,draw);
}
