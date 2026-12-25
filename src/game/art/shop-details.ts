import type Phaser from 'phaser';
import {book, ellipse, line, palette as p,pixels,sparkle,texture} from './pixels.ts';

export function makeDetails(textures: Phaser.Textures.TextureManager):void {
  texture(textures,'books',76,65,r=>{
    ellipse(r,'rgba(31,24,34,.5)',38,59,36,4);r(p.ink,1,1,74,60);
    r('#795441',4,3,68,57);r('#443641',8,6,60,48);
    r('#b88a5f',3,2,70,3);r('#d6a778',3,2,70,1);
    const colors=['#a889ac','#6a9c8b','#b88e62','#ab706b','#6d839c'];
    for(const y of [8,24,40]){
      r('#302c39',9,y,58,14);
      for(let i=0;i<9;i++){
        const height=7+(i*3+y)%7;
        book(r,10+i*6,y+14-height,6,height,colors[(i+y)%5]);
      }
      r('#80583f',6,y+14,64,3);r('#c68f5b',7,y+14,62,1);
    }
    for(const x of [3,67]){r('#50393a',x,6,6,55);r('#a4754f',x+2,6,2,53);r('#d3a571',x+2,8,2,2);}
    r('#66483e',5,59,9,5);r('#66483e',62,59,9,5);
    // Open grimoire on the base ledge, handwritten tiny lines and visible bookmark.
    r('#514049',23,46,30,13);r('#e4cfa4',24,47,28,10);r('#b79574',24,55,28,2);
    r('#967760',37,47,2,9);for(let y=49;y<55;y+=2){r('#ac8a6c',26,y,8,1);r('#ac8a6c',41,y,8,1);}
    r('#8d5465',40,53,2,7);
    sparkle(r,37,44,'#e1c88c');
  });
  texture(textures,'bed',64,87,r=>{
    ellipse(r,'rgba(29,23,34,.43)',32,82,30,4);r(p.ink,1,6,62,77);
    r('#754d3e',4,8,56,72);r('#ab7852',5,6,54,8);r('#d2a570',6,6,52,2);
    r('#40333b',8,12,48,13);r('#77604d',10,14,44,9);
    r('#bd9d7b',9,20,46,57);r('#ddcab0',10,20,44,55);
    ellipse(r,'#aa8c79',21,28,10,7);ellipse(r,'#efe0c2',21,27,9,6);r('#f4ebd0',14,25,9,1);
    ellipse(r,'#aa8c79',42,28,10,7);ellipse(r,'#e3ceae',42,27,9,6);
    r('#4f405e',10,37,44,40);r('#987ba0',10,37,44,32);r('#c3a6bf',11,37,42,3);
    r('#796382',11,44,3,23);r('#634f73',51,43,3,30);
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const x=18+i*14,y=44+j*8;
      line(r,'#ad94af',x-6,y,x,y+4);line(r,'#ad94af',x,y+4,x+6,y);
      r('#d4b8c2',x,y+4,1,2);
    }
    r('#c9a9be',11,67,42,2);r('#826989',10,70,44,6);
    r('#b57d52',2,75,60,8);r('#e1b481',3,75,58,2);
    for(const x of [5,55]){r('#3e2e33',x,77,5,9);r('#bf8a60',x+1,79,2,5);}
  });
  texture(textures,'hearth',72,72,r=>{
    ellipse(r,'rgba(29,23,34,.48)',36,68,34,4);r(p.ink,2,1,68,68);
    r('#504750',5,3,62,62);
    for(let y=5;y<61;y+=8)for(let x=6-(y%16?4:0);x<66;x+=14){
      r(['#746167','#685b63','#807076'][(x+y)%3],x,y,13,7);
      r('#95847e',x+1,y+1,10,1);
    }
    r('#382c35',0,17,72,8);r('#b38a62',0,18,72,5);r('#e6bb86',1,18,70,1);
    ellipse(r,p.ink,36,43,23,17);r(p.ink,13,42,47,18);
    ellipse(r,'#362933',36,44,19,14);r('#332931',17,39,38,21);
    for(const [x,y,w] of [[15,35,3],[20,29,4],[25,26,6],[33,24,6],[42,26,5],[48,30,4],[54,36,3]])r('#a08980',x,y,w,4);
    ellipse(r,'#8e4d45',36,55,18,6);r('#d67e4d',23,55,26,3);
    for(const [x,y] of [[25,47],[33,38],[42,43],[46,50]]){ellipse(r,'#ce7050',x,y+7,5,9);ellipse(r,'#efa65d',x,y+8,3,7);ellipse(r,'#ffe1a1',x-1,y+10,1,5);}
    for(const [x,y] of [[25,57],[34,58],[42,57]]){r('#624139',x-3,y,10,3);r('#c08754',x,y,4,1);}
    sparkle(r,41,34,'#e1ad72');
    r('#46343b',2,61,68,8);r('#9d785d',2,62,68,3);r('#d5b68b',3,62,66,1);
  });
  texture(textures,'door',64,56,r=>{
    r(p.ink,1,2,62,53);ellipse(r,'#a47250',32,18,29,16);r('#a47250',3,18,58,36);
    ellipse(r,'#342b35',32,19,24,12);r('#342b35',8,19,48,34);ellipse(r,'#795442',32,20,22,10);r('#795442',10,19,44,33);
    for(let x=12;x<=49;x+=6){r('#a77552',x,21,2,30);r('#4d3838',x+4,20,1,31);r('#93634a',x,29,2,6);}
    r('#3a3238',10,23,44,4);r('#a38a6c',11,24,42,1);r('#3a3238',10,44,44,4);r('#a38a6c',11,44,42,1);
    ellipse(r,'#b58e64',32,14,10,7);ellipse(r,'#283d51',32,14,8,5);ellipse(r,'#536e7c',32,14,7,4);sparkle(r,32,14,'#e6d9a8');
    ellipse(r,'#3f3035',48,35,4,4);ellipse(r,'#d7aa69',48,34,3,3);r('#f6d59a',47,32,2,1);
    r('#5e4640',4,52,56,3);r('#b18a60',5,52,54,1);
  });
  const fur={o:'#222331',d:'#303746',c:'#4b4959',h:'#7e7480',e:'#f6d785',n:'#ba8b92'};
  for(const pose of ['sleep','idle','walk','step','greet'])texture(textures,`cat-${pose}`,30,19,r=>{
    ellipse(r,'rgba(22,20,30,.4)',15,16,13,2);
    if(pose==='sleep'){
      ellipse(r,fur.o,12,13,9,5);ellipse(r,fur.c,12,12,8,4);ellipse(r,fur.d,13,12,5,3);
      ellipse(r,fur.o,22,13,5,4);ellipse(r,fur.h,21,12,3,2);r(fur.e,23,14,2,1);
      r(fur.o,2,13,4,4);r(fur.c,3,14,4,2);return;
    }
    const step=pose==='step'?1:0;
    pixels(r,[
      '....................oo..oo....',
      '....................odo.odo...',
      '...........o........oddddo....',
      '...oo....oood.....oodcdddo....',
      '..odo...oddcddddooodcddodo....',
      '..od...oddcdddddoddccdeedo....',
      '..odoooooddddddodddccdnddo....',
      '...oddccddooddddddddooooo.....',
      '....ooooooooooooooooo.........',
    ],fur,0,3);
    for(const [x,h] of [[9,step],[17,-step],[23,step]]){r(fur.o,x,11+h,3,6);r(fur.h,x,15+h,2,1);}
    if(pose==='greet'){r(fur.o,2,1,2,7);r(fur.c,2,1,1,5);sparkle(r,21,2,'#d6a6b0');}
  });
}
