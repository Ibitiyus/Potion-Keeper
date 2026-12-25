import type Phaser from 'phaser';
import { ellipse, line, noise, sparkle, texture } from './pixels.ts';
import type { Paint } from './pixels.ts';

function planks(r: Paint):void {
  const tones=['#715044','#745448','#78564a','#7f5b49','#795345','#694d43'];
  for(let y=96;y<379;y+=17) {
    for(let x=48-(y%34===11?32:0);x<720;x+=80){
      const v=noise(x,y);const w=Math.min(79,720-x);
      r(tones[v%tones.length],x,y,w,16);
      r('#a37554',x+2,y,w-3,1);r('#503c3b',x+2,y+15,w-3,1);
      const n=7+v%19;
      r('#66483e',x+4,y+6,n,1);r('#93634d',x+7,y+7,n+4,1);
      if(w>55){r('#69483f',x+48,y+11,15,1);r('#986c51',x+54,y+10,11,1);}
      r('#443338',x+4,y+12,1,1);
      if(v%5===0) { ellipse(r,'#59403b',x+26,y+9,4,2);ellipse(r,'#9b6b50',x+26,y+9,2,1); }
    }
  }
}

function forestWindow(r:Paint,x:number):void {
  const cx=x+25, cy=55;
  r('#181e2a',x-6,21,62,60);r('#5e4640',x-3,19,56,59);
  // Shape the arch in visible, stepped pixel clusters.
  ellipse(r,'#b58658',cx,40,25,20);
  r('#b58658',x,39,50,35);ellipse(r,'#241f2b',cx,41,20,16);r('#241f2b',x+5,41,40,30);
  r('#233d51',x+6,31,38,40);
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
function rug(r: Paint):void {
  const x=296,y=208,w=176,h=114,c='#cca770';
  r('#49383b',x-2,y+1,w+4,h+1);r('#49383b',x,y-3,w,h+6);
  r('#273c40',x,y,w,h);r('#436060',x+3,y+3,w-6,h-6);
  r('#bb8860',x+6,y+6,w-12,h-12);r('#345356',x+8,y+8,w-16,h-16);
  r('#254448',x+13,y+13,w-26,h-26);r('#456668',x+16,y+16,w-32,h-32);
  r('#2d4d50',x+18,y+18,w-36,h-36);
  for(let i=0;i<13;i++) {const xx=x+10+i*13;r('#e0b781',xx,y+9,5,2);r('#bc956a',xx,y+h-10,5,2);}
  for(let i=0;i<8;i++){const yy=y+11+i*13;r('#c6966a',x+7,yy,2,5);r('#c6966a',x+w-9,yy,2,5);}
  for(let i=0;i<34;i++){r(['#986c55','#d4ab77','#a78366'][i%3],x+3+i*5,y+h,2,4-(i%2));}
  const cx=x+w/2,cy=y+h/2;
  for(let i=0;i<2;i++){
    const radius=34-i*4;
    for(let a=0;a<360;a+=3) {
      const t=a*Math.PI/180;
      r(i?'#81998a':'#b99f71',cx+Math.round(Math.cos(t)*radius),cy+Math.round(Math.sin(t)*radius*.84),1,1);
    }
  }
  const axes=[[0,-25],[25,0],[0,25],[-25,0]];
  for(let i=0;i<4;i++){const [dx,dy]=axes[i],[nx,ny]=axes[(i+1)%4];line(r,c,cx+dx,cy+dy,cx+nx,cy+ny);sparkle(r,cx+dx,cy+dy);}
  ellipse(r,'#bfa17e',cx,cy,9,9);ellipse(r,'#2d4d50',cx+3,cy-2,7,8);
  for(const xx of [x+30,x+w-30])for(const yy of [y+27,y+h-27]) {
    sparkle(r,xx,yy,'#c7a674');ellipse(r,'#9bac98',xx,yy,1,1);
  }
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
    for(let y=23;y<87;y+=13)for(let x=32-(y%2?14:0);x<736;x+=33){
      const c=['#41404b','#44434d','#45434f','#494650'][noise(x,y)%4];
      r(c,x,y,32,12);r('#55515b',x+2,y+1,28,1);
      if(noise(x,y)%3===0)r('#393945',x+13,y+8,15,1);
    }
    r('#332a35',32,15,704,11);r('#825842',32,16,704,7);r('#b58259',32,16,704,2);
    r('#513b37',32,85,704,15);r('#9a6a4b',32,85,704,3);r('#c28e63',32,86,704,1);r('#3d3437',32,96,704,4);
    for(const x of [49,228,367,565,708])timber(r,x,23,10,75);
    for(const x of [270,472]) forestWindow(r,x);
    for(const x of [220,372,574]) lantern(r,x,59);
    // Apothecary's dried herbs, glass beads, little astronomical chart, key rack.
    for(const x of [174,187,198,407,422,660,674]) herbs(r,x,28);
    r('#312b35',114,32,35,38);r('#8f694e',116,33,31,34);r('#d8be90',118,35,27,29);
    ellipse(r,'#a37b63',131,48,9,9);ellipse(r,'#d8be90',131,48,7,7);
    for(const d of [-7,7]) line(r,'#9d7662',131+d,43,131-d,53);
    sparkle(r,131,48,'#91795e');
    r('#3c3338',582,27,55,7);r('#bd9c70',582,27,55,2);
    for(let i=0;i<5;i++){const x=589+i*10;r('#c2a371',x,31,1,9);ellipse(r,'#b18c64',x,41,2,2);r('#3d353b',x,41,1,1);}
    // Distinct work zones without adding anything that interrupts navigation.
    workMat(r,381,117,185,69,'brew');
    workMat(r,131,208,122,44,'trade');
    workMat(r,263,112,81,39,'reading');
    // A few diagonal chips, pigment traces and handled joints add local wear.
    for(const [x,y] of [[420,191],[431,194],[539,203],[547,195],[149,268],[161,271],[655,340],[669,353],[308,189],[326,177]]){
      const v=noise(x,y);line(r,'#634744',x,y,x+2+v%5,y+1);
      r('#a77457',x+1,y+2,2,1);
    }
    // Familiar protected reading corner accents and entrance runner.
    rug(r);
    r('#4c3e3b',352,350,64,26);r('#866347',354,351,60,24);r('#644d44',357,354,54,18);
    for(let y=356;y<373;y+=4)for(let x=358;x<410;x+=5)r('#906a4b',x,y,3,1);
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
