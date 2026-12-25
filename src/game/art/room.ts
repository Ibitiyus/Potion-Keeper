import type Phaser from 'phaser';
import { ellipse, line, noise, sparkle, texture, bottle, pixels } from './pixels.ts';
import type { Paint } from './pixels.ts';

function planks(r: Paint):void {
  const tones=['#715044','#745448','#78564a','#7f5b49','#795345','#694d43','#755447'];
  // Short irregular boards with alternating seams, grain following the timber.
  r('#4d3838',48,96,672,284);
  for(let y=96,row=0;y<379;y+=12,row++) {
    let x=48, index=0;
    while(x<720){
      const v=noise(x+row,y+index),w=Math.min(46+v%34,720-x);
      if(w<4)break;
      r(tones[v%tones.length],x,y,w-1,11);
      r('#a07055',x+1,y,w-2,1);r('#66463f',x+1,y+10,w-2,1);
      const n=6+v%14; const g=noise(y,x);
      for(let j=2;j<10;j+=3){
        const off=(g+j*11)%Math.max(1,w-12), len=Math.min(n+g%12,w-off-3);
        if(len>0)r(j===5?'#694b41':'#8c624e',x+off+1,y+j,len,1);
      }
      if(w>12){r('#49383b',x+3,y+3,1,1);r('#48363a',x+w-5,y+7,1,1);r('#996c50',x+3,y+4,1,1);}
      // Elongated growth-rings, occasional split, repaired with dark peg.
      if(v%3===0 && w>30){
        const k=x+16+g%11;
        line(r,'#91664f',k-7,y+6,k-4,y+4);r('#91664f',k-3,y+4,7,1);line(r,'#91664f',k+4,y+4,k+10,y+6);
        r('#5f443d',k-2,y+5,4,1);r('#a47558',k-1,y+6,3,1);r('#66483e',k+3,y+6,7,1);
      }
      if(v%17===2)line(r,'#49383b',x+w-13,y+1,x+w-5,y+4);
      x+=w;index++;
    }
  }
  // Narrow perimeter boards with contrasting joints and aged nails.
  r('#4c3738',48,99,9,279);r('#896049',50,100,6,277);r('#c18a61',50,100,1,277);
  r('#4c3738',711,99,9,279);r('#93674d',712,100,6,277);r('#674640',717,100,1,277);
  for(let y=112;y<375;y+=35)for(const x of [51,714]) {r('#463238',x,y,4,1);r('#433039',x+1,y+3,1,1);}
}

function stoneLanding(r:Paint,x:number,y:number,w:number,h:number):void {
  r('#4a3e45',x-2,y-2,w+4,h+4);r('#74665d',x,y,w,h);
  for(let yy=y;yy<y+h;yy+=14)for(let xx=x;xx<x+w;xx+=20) {
    const v=noise(xx,yy),bw=Math.min(20,x+w-xx),bh=Math.min(14,y+h-yy);
    if(bw<4||bh<4)continue;
    r(['#746e6c','#7d746d','#817774','#685e63'][v%4],xx,yy,bw-1,bh-1);
    r('#9a8979',xx+1,yy+1,bw-3,1);r('#564f56',xx+1,yy+bh-2,bw-3,1);
    if(v%4===0 && bw>=12 && bh>=9)line(r,'#5d5358',xx+3,yy+4,xx+9,yy+7);
    if(v%3===0 && bw>=14 && bh>=6)r('#918174',xx+8,yy+4,5,1);
  }
  r('#3e343d',x-2,y-3,w+4,2);r('#b39b7b',x-2,y+h,w+4,2);
}
function forestWindow(r:Paint,x:number):void {
  const cx=x+25, cy=55;
  r('#181e2a',x-6,21,62,60);r('#5e4640',x-3,19,56,59);
  // Shape the arch in visible, stepped pixel clusters.
  ellipse(r,'#b58658',cx,40,25,20);
  r('#b58658',x,39,50,35);ellipse(r,'#241f2b',cx,41,20,16);r('#241f2b',x+5,41,40,30);
  r('#233d51',x+6,31,38,40);
  // Thick carved casing with inset joints and aged stone blocks.
  for(let a=200;a<=340;a+=20){
    const t=a*Math.PI/180;
    const ax=cx+Math.round(Math.cos(t)*25), ay=40+Math.round(Math.sin(t)*20);
    const bx=cx+Math.round(Math.cos(t)*21), by=40+Math.round(Math.sin(t)*15);
    line(r,'#765840',ax,ay,bx,by);r('#d9ae76',ax,ay,1,1);
  }
  r('#8d6246',x-2,42,4,30);r('#c09361',x,43,1,26);
  r('#65463c',x+45,42,5,30);r('#997149',x+47,42,1,29);

  r('#355262',x+6,39,38,32);r('#486576',x+6,51,38,20);r('#607a7d',x+6,60,38,11);
  ellipse(r,'#ecddaf',x+34,39,6,6);ellipse(r,'#355265',x+37,37,5,5);
  for(let i=0;i<8;i++){
    const bx=x+9+i*5, by=50+noise(i,x)%10;
    line(r,'#233a48',bx,70,bx,by);line(r,'#334a57',bx-1,70,bx-1,by+3);
    for(let j=3;j<=11;j+=4){
      const yy=by+j;line(r,'#253b4b',bx,yy,bx-4,yy+3);line(r,'#253b4b',bx,yy,bx+4,yy+3);
    }
  }
  r('#705042',cx-2,27,4,45);r('#c49a68',cx-2,29,1,44);
  r('#705042',x+4,53,42,3);r('#d3ab73',x+5,53,40,1);
  // Lintel and sill, with dripped wax and a little vine.
  r('#3a2a33',x-4,74,58,7);r('#ba8b5e',x-6,73,62,3);r('#e1b688',x-5,73,60,1);
  line(r,'#395e50',x-5,71,x-8,43);
  for(let i=0;i<5;i++){const y=45+i*6;ellipse(r,'#4e7965',x-9+(i%2)*5,y,3,2);}
  line(r,'#9a805d',cx,21,cx-17,34);line(r,'#9a805d',cx,21,cx+17,34);
  sparkle(r,x+5,cy+5,'#849b92');
}
function lantern(r:Paint,x:number,y:number):void {
  r('#231e2b',x,y-8,3,11);r('#131d29',x-7,y+1,17,18);r('#ac7952',x-5,y+4,13,13);
  r('#90533e',x-2,y+5,8,11);r('#ed9e57',x-1,y+7,6,8);r('#ffe8a8',x+1,y+9,3,5);
  r('#392d2c',x+1,y+5,1,12);r('#e5b97d',x-6,y+3,15,2);r('#d39a61',x-7,y+17,17,2);
}
function herbs(r:Paint,x:number,y:number):void {
  r('#302b32',x,y,1,5);
  const c=['#55796b','#718d71','#9c9b73'];
  for(let i=0;i<5;i++){
    const dx=(i-2)*3,dy=9+(i%3)*3;
    line(r,'#7f7851',x,y+4,x+dx,y+dy);
    ellipse(r,c[i%3],x+dx,y+dy,1,3);
  }
  r('#d4a675',x-2,y+3,5,2);
}
function sprig(r:Paint,x:number,y:number,flip=1,ink='#749987',flower='#d0aa81'):void {
  line(r,ink,x,y,x+12*flip,y-15);
  for(let k=0;k<4;k++){
    const dx=k*3*flip,dy=-k*4;
    ellipse(r,ink,x+dx-2*flip,y+dy-2,2,1);
    ellipse(r,ink,x+dx+2*flip,y+dy+1,2,1);
  }
  ellipse(r,flower,x+12*flip,y-15,2,2);r('#f1d39b',x+12*flip,y-15,1,1);
}
function motif(r:Paint,cx:number,cy:number,c:string):void {
  for(const [x,y] of [[0,0],[4,2],[-4,2],[4,-2],[-4,-2]])ellipse(r,c,cx+x,cy+y,1,1);
  line(r,c,cx-7,cy,cx-2,cy-5);line(r,c,cx-2,cy-5,cx+3,cy);
  line(r,c,cx-7,cy,cx-2,cy+5);line(r,c,cx-2,cy+5,cx+3,cy);
  sparkle(r,cx+3,cy,c);
}
function rug(r: Paint):void {
  const x=296,y=208,w=176,h=114,c='#cca770';
  r('#45353c',x-3,y+2,w+6,h+1);r('#273b41',x,y,w,h);
  r('#71867c',x+2,y+2,w-4,h-4);r('#33494d',x+3,y+3,w-6,h-6);
  r('#b48b60',x+5,y+5,w-10,h-10);r('#345356',x+7,y+7,w-14,h-14);
  r('#536c66',x+13,y+13,w-26,h-26);r('#263e43',x+15,y+15,w-30,h-30);
  r('#385658',x+17,y+17,w-34,h-34);
  // Handwoven repeating lozenges and alternating stylized leaves in the border.
  for(let xx=x+9;xx<x+w-8;xx+=11)for(const yy of [y+10,y+h-10]){
    line(r,'#bf9c71',xx-3,yy,xx,yy-2);line(r,'#bf9c71',xx,yy-2,xx+3,yy);
    line(r,'#bf9c71',xx-3,yy,xx,yy+2);line(r,'#bf9c71',xx,yy+2,xx+3,yy);
    r('#b0b38d',xx,yy,1,1);
  }
  for(let yy=y+9;yy<y+h-7;yy+=11)for(const xx of [x+10,x+w-10]){
    line(r,'#c29d71',xx-2,yy-3,xx+2,yy);line(r,'#c29d71',xx+2,yy,xx-2,yy+3);
    r('#b0b38d',xx,yy,1,1);
  }
  // Directional fine textile texture reads like threads, not noise.
  for(let yy=y+18;yy<y+h-18;yy+=4)for(let xx=x+18;xx<x+w-18;xx+=6) {
    if(noise(xx,yy)%5<2)r('#406064',xx,yy,3,1);
  }
  for(let i=0;i<55;i++){
    const xx=x+5+i*3;
    r(['#986c55','#d4ab77','#a78366'][i%3],xx,y+h,1,3+(i%3));
    r('#9c8868',xx,y-2,1,2);
  }
  const cx=x+w/2,cy=y+h/2;
  for(let i=0;i<3;i++){
    const radius=36-i*4;
    for(let a=0;a<360;a+=2){const t=a*Math.PI/180;
      r(i===1?'#81998a':'#b99f71',cx+Math.round(Math.cos(t)*radius),cy+Math.round(Math.sin(t)*radius*.84),1,1);
    }
  }
  const axes=[[0,-25],[25,0],[0,25],[-25,0]];
  for(let i=0;i<4;i++){const [dx,dy]=axes[i],[nx,ny]=axes[(i+1)%4];line(r,c,cx+dx,cy+dy,cx+nx,cy+ny);sparkle(r,cx+dx,cy+dy);}
  ellipse(r,'#ba9b79',cx,cy,12,12);ellipse(r,'#dfba88',cx-1,cy-1,10,10);ellipse(r,'#385658',cx+4,cy-3,9,9);
  for(let a=0;a<360;a+=45){
    const t=a*Math.PI/180,xx=cx+Math.round(Math.cos(t)*21),yy=cy+Math.round(Math.sin(t)*18);
    r('#d4be96',xx,yy,1,1);
  }
  for(const dir of [-1,1]) {
    const xx=cx+dir*56;
    motif(r,xx,cy,'#bc9c78');
    for(const dy of [-1,1])sprig(r,xx-dir*5,cy+dy*20+7,dir,'#899e87','#cfa67f');
  }
  for(const xx of [x+20,x+w-21])for(const yy of [y+21,y+h-21])sparkle(r,xx,yy,'#c7a674');
}
function workMat(r:Paint,x:number,y:number,w:number,h:number,kind:'brew'|'trade'|'reading'):void {
  const tones=kind==='brew'?['#483c47','#694b57','#825967','#bf9679']:
    kind==='trade'?['#463335','#734b43','#936a53','#c7a375']:['#373b46','#4c5369','#6c7589','#b9ac91'];
  r(tones[0],x-2,y+2,w+4,h);r(tones[1],x,y,w,h);
  r(tones[2],x+3,y+3,w-6,h-6);r(tones[1],x+6,y+6,w-12,h-12);
  for(let xx=x+8;xx<x+w-6;xx+=12){r(tones[3],xx,y+4,3,1);r(tones[3],xx,y+h-5,3,1);}
  for(let yy=y+8;yy<y+h-6;yy+=9) {
    for(let xx=x+13;xx<x+w-10;xx+=15) {
      if((xx+yy)%4!==0) {r(tones[2],xx,yy,2,1);r(tones[2],xx+1,yy-1,1,3);}
    }
  }
  for(const xx of [x+8,x+w-8]) {
    r(tones[3],xx,y+7,1,h-14);
    sparkle(r,xx,y+h-7,tones[3]);
  }
}
function wallRack(r:Paint,x:number,y:number,w:number,theme:'herbs'|'alchemy'):void {
  r('#28242f',x-2,y-1,w+4,23);
  r('#60463c',x,y,w,21);r('#382d38',x+2,y+2,w-4,17);
  if(theme==='herbs'){
    for(let i=0;i<4;i++) {
      const px=x+6+i*13,c=['#759278','#b19a71','#99ad8b','#b6a0ad'][i];
      r('#b68d59',px,y+4,9,12);r('#947045',px+1,y+6,7,9);r('#e5c595',px+1,y+4,7,2);
      r('#dbc5a0',px+1,y+9,6,5);r(c,px+2,y+10,4,2);
      if(i%2===0)line(r,'#d7cba1',px+4,y+3,px+6,y-2);
    }
  }else{
    bottle(r,x+4,y+3,'#b3a5bd');bottle(r,x+15,y+3,'#7cbb9e');
    ellipse(r,'#262631',x+35,y+12,7,5);ellipse(r,'#a49d83',x+35,y+12,6,4);r('#d9c9a1',x+32,y+10,3,1);
    r('#74513f',x+44,y+7,6,9);r('#d6a86e',x+45,y+8,4,7);
    bottle(r,x+53,y+3,'#bf927c');
  }
  r('#3a2e32',x-1,y+18,w+2,5);r('#a97b54',x-2,y+18,w+4,2);r('#d2a16b',x,y+18,w,1);
  for(const xx of [x+4,x+w-6]){r('#80583f',xx,y+20,2,4);r('#b38558',xx,y+20,1,3);}
}
function wallChart(r:Paint,x:number,y:number,w:number,h:number):void {
  r('#302b37',x-2,y+2,w+4,h);r('#87654c',x,y,w,h);r('#bc9569',x+1,y+1,w-2,h-2);
  r('#e5c7a0',x+3,y+3,w-6,h-6);
  r('#9a7958',x+3,y+3,w-6,1);r('#b49273',x+3,y+h-4,w-6,1);
  const cx=x+w/2,cy=y+h/2;
  ellipse(r,'#8e755f',cx,cy,10,10);ellipse(r,'#d9b992',cx,cy,8,8);
  line(r,'#a2846a',cx-12,cy,cx+12,cy);line(r,'#a2846a',cx,cy-12,cx,cy+12);
  for(const a of [-1,1])for(const b of [-1,1]){line(r,'#ad8b72',cx,cy+a*7,cx+b*7,cy);r('#7b655c',cx+b*9,cy+a*9,1,1);}
  sparkle(r,cx,cy,'#9b795a');
}
function timber(r:Paint,x:number,y:number,w:number,h:number):void {
  r('#382c35',x,y,w,h);r('#704b3b',x+2,y,w-4,h);r('#a47552',x+2,y,2,h);
  for(let j=7;j<h-10;j+=19){r('#513837',x+w-6,y+j,2,9);r('#976b4b',x+4,y+j,1,4);}
}
export function makeRoom(textures: Phaser.Textures.TextureManager,width:number,height:number):void {
  texture(textures,'room',width,height,r=>{
    r('#18202d',0,0,width,height);r('#30303d',25,15,width-50,height-28);
    planks(r);
    // Warm planks against cool plaster masonry; bevels keep collision edges readable.
    r('#373642',32,18,704,78);
    for(let y=23;y<87;y+=11)for(let x=32-(y%2?14:0);x<736;x+=29){
      const c=['#41404b','#44434d','#45434f','#494650'][noise(x,y)%4];
      r(c,x,y,28,10);r('#55515b',x+2,y+1,24,1);
      r('#36343f',x+1,y+9,26,1);r('#4b4754',x+1,y+2,1,6);
      if(noise(x,y)%3===0) {r('#393945',x+13,y+8,11,1);r('#62565b',x+9,y+6,2,1);}
      if(noise(x,y)%5===0) {line(r,'#353441',x+9,y+2,x+14,y+5);line(r,'#393742',x+14,y+5,x+16,y+5);}
    }
    r('#332a35',32,15,704,11);r('#825842',32,16,704,7);r('#b58259',32,16,704,2);
    r('#513b37',32,85,704,15);r('#9a6a4b',32,85,704,3);r('#c28e63',32,86,704,1);r('#3d3437',32,96,704,4);
    for(const x of [49,228,367,565,708])timber(r,x,23,10,75);
    for(const x of [270,472]) forestWindow(r,x);
    for(const x of [220,372,574]) lantern(r,x,59);
    // Apothecary's dried herbs, glass beads, little astronomical chart, key rack.
    for(const x of [174,187,198,407,422,660,674]) herbs(r,x,28);
    // Each bay is furnished as a distinct, practical alcove.
    wallRack(r,153,43,61,'herbs');
    wallRack(r,390,47,70,'alchemy');
    wallChart(r,329,25,30,43);
    pixels(r,['..ooooooooo.','.opppppppppo','.opddpddpppo','.opppppppppo','.opdddddpdpo','.opppppppppo','.opddppdddpo','.oppppppppo.','..oooooooo..'],{o:'#59473e',p:'#d8ba91',d:'#8e735a'},216,26);
    for(const [x,y] of [[400,20],[451,22],[527,25],[687,32]]) {
      line(r,'#9d8868',x,y,x+2,y+5);r('#bd925d',x,y,1,1);r('#625142',x+1,y+2,3,2);
    }
    for(const [x,y] of [[57,81],[205,83],[353,83],[492,83],[695,83]]) {
      r('#382b35',x,y-8,20,8);r('#5e4d47',x+1,y-7,18,6);r('#877359',x+3,y-6,14,1);
    }
    r('#312b35',114,32,35,38);r('#8f694e',116,33,31,34);r('#d8be90',118,35,27,29);
    ellipse(r,'#a37b63',131,48,9,9);ellipse(r,'#d8be90',131,48,7,7);
    for(const d of [-7,7]) line(r,'#9d7662',131+d,43,131-d,53);
    sparkle(r,131,48,'#91795e');
    r('#3c3338',582,27,55,7);r('#bd9c70',582,27,55,2);
    for(let i=0;i<5;i++){const x=589+i*10;r('#c2a371',x,31,1,9);ellipse(r,'#b18c64',x,41,2,2);r('#3d353b',x,41,1,1);}
    // Distinct work zones without adding anything that interrupts navigation.
    stoneLanding(r,389,105,215,100);
    workMat(r,389,114,173,68,'brew');
    workMat(r,131,208,122,44,'trade');
    workMat(r,263,112,81,39,'reading');
    // A few diagonal chips, pigment traces and handled joints add local wear.
    for(const [x,y] of [[420,191],[431,194],[539,203],[547,195],[149,268],[161,271],[655,340],[669,353],[308,189],[326,177]]){
      const v=noise(x,y);line(r,'#634744',x,y,x+2+v%5,y+1);
      r('#a77457',x+1,y+2,2,1);
    }
    // Distinctly worn entry approach and stitching detail underneath bedroom.
    stoneLanding(r,337,330,92,47);
    workMat(r,64,240,64,79,'reading');
    workMat(r,625,288,73,53,'trade');
    rug(r);
    r('#4c3e3b',352,350,64,26);r('#866347',354,351,60,24);r('#644d44',357,354,54,18);
    for(let y=356;y<373;y+=4)for(let x=358;x<410;x+=5)r('#906a4b',x,y,3,1);
    for(let x=359;x<409;x+=8)motif(r,x,363,'#a88460');
    // Low-contrast wear and grain on open floor around familiar working spots.
    for(const [x,y] of [[106,170],[214,150],[122,347],[575,285],[575,322],[630,245],[469,190],[245,331]]) {
      line(r,'#94694e',x,y,x+8,y+1);line(r,'#62463f',x+2,y+2,x+11,y+2);
      if(noise(x,y)%3===0)r('#a67a5e',x-2,y-1,4,1);
    }
    for(const x of [32,712]){
      r('#332c38',x,85,24,296);timber(r,x+2,85,16,296);
      r('#402b31',x+17,98,6,280);
      for(let y=115;y<378;y+=72){r('#352c35',x, y,24,6);r('#94674b',x+2,y,19,2);r('#c2986b',x+3,y+2,2,2);}
    }
    r('#1a1f2c',0,18,32,374);r('#1a1f2c',width-32,18,32,374);
    r('#443333',32,378,704,16);r('#b17b51',32,378,704,3);r('#604638',32,381,704,5);
    r('#212633',0,394,width,height-394);r('#312c34',345,378,76,11);r('#bc945d',349,378,68,3);
    // Floor edge shadows and faded wear keep the centre brighter than the perimeter.
    r('rgba(31,25,34,.18)',48,101,672,12);r('rgba(31,25,34,.16)',48,366,672,12);
  });
}
