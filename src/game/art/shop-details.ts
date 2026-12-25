import type Phaser from 'phaser';
import {book, ellipse, line, palette as p,pixels,noise,bottle,sparkle,texture} from './pixels.ts';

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
        if(y===24 && i===4) {bottle(r,10+i*6-1,y,'#b7a58d');continue;}
        if(y===24 && i===5)continue;
        if(y===40 && [3,4,5].includes(i))continue;
        if(y===8 && i===1){
          line(r,'#8e8260',16,y+13,22,y+3);r('#bea27d',16,y+9,4,1);continue;
        }
        book(r,10+i*6,y+14-height,6,height,colors[(i+y)%5]);
        if(i%3===0){r('#d4bd81',12+i*6,y+14-height+2,2,2);r('#6a594e',12+i*6,y+10,1,1);}
      }
      r('#80583f',6,y+14,64,3);r('#c68f5b',7,y+14,62,1);
    }
    for(const x of [3,67]){r('#50393a',x,6,6,55);r('#a4754f',x+2,6,2,53);r('#d3a571',x+2,8,2,2);
      for(let y=13;y<56;y+=11) {r('#d9a774',x+2,y,1,2);r('#79513f',x+4,y+2,1,4);}
    }
    r('#66483e',5,59,9,5);r('#66483e',62,59,9,5);
    // Open grimoire on the base ledge, handwritten tiny lines and visible bookmark.
    r('#514049',23,46,30,13);r('#e4cfa4',24,47,28,10);r('#b79574',24,55,28,2);
    r('#967760',37,47,2,9);for(let y=49;y<55;y+=2){r('#ac8a6c',26,y,8,1);r('#ac8a6c',41,y,8,1);}
    r('#8d5465',40,53,2,7);r('#d1b588',28,48,5,1);
    ellipse(r,'#9b795e',46,51,3,2);ellipse(r,'#d7c09a',46,51,2,1);r('#8f765c',46,51,1,1);
    r('#573d43',15,54,4,5);r('#a2816d',15,54,3,1);line(r,'#dccfac',17,54,21,48);
    sparkle(r,37,44,'#e1c88c');
  });
  texture(textures,'bed',64,87,r=>{
    ellipse(r,'rgba(29,23,34,.43)',32,82,30,4);r(p.ink,1,6,62,77);
    r('#754d3e',4,8,56,72);r('#ab7852',5,6,54,8);r('#d2a570',6,6,52,2);
    r('#40333b',8,12,48,13);r('#77604d',10,14,44,9);
    for(const x of [6,54]){
      r('#62423c',x,5,4,19);ellipse(r,'#c08c5f',x+2,5,3,2);r('#e1ad76',x+1,4,2,1);
    }
    for(let x=14;x<51;x+=11){ellipse(r,'#60483e',x,19,4,3);ellipse(r,'#997755',x,18,3,2);r('#b88a61',x,17,1,1);}

    r('#bd9d7b',9,20,46,57);r('#ddcab0',10,20,44,55);
    ellipse(r,'#aa8c79',21,28,10,7);ellipse(r,'#efe0c2',21,27,9,6);r('#f4ebd0',14,25,9,1);
    ellipse(r,'#aa8c79',42,28,10,7);ellipse(r,'#e3ceae',42,27,9,6);
    for(const x of [21,42]){
      line(r,'#c3ab8d',x-6,29,x-3,31);line(r,'#c3ab8d',x+5,23,x+7,27);
      r('#f2e3c9',x-4,24,5,1);r('#a78a78',x+4,30,3,1);
    }
    r('#4f405e',10,37,44,40);r('#987ba0',10,37,44,32);r('#c3a6bf',11,37,42,3);
    r('#796382',11,44,3,23);r('#634f73',51,43,3,30);
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const x=18+i*14,y=44+j*8;
      line(r,'#ad94af',x-6,y,x,y+4);line(r,'#ad94af',x,y+4,x+6,y);
      r('#d4b8c2',x,y+4,1,2);
    }
    // Embroidered flowers and twisted hem tassels.
    for(const [x,y] of [[17,48],[31,55],[46,48],[17,64],[46,64]]){
      ellipse(r,'#c6a9c2',x,y,3,2);ellipse(r,'#6d657f',x,y,1,1);r('#e3c9b9',x,y,1,1);
    }
    for(let y=40;y<64;y+=4)for(let x=13;x<52;x+=5)if(noise(x,y)%4===0)r('#aa8eac',x,y,2,1);
    r('#c9a9be',11,67,42,2);r('#826989',10,70,44,6);
    for(let x=12;x<54;x+=3)r('#bda0b4',x,70,1,4);
    r('#b57d52',2,75,60,8);r('#e1b481',3,75,58,2);
    for(const x of [5,55]){r('#3e2e33',x,77,5,9);r('#bf8a60',x+1,79,2,5);}
    for(let x=16;x<49;x+=8){r('#895d4a',x,81,4,1);r('#d0a275',x+1,80,2,1);}
  });
  texture(textures,'hearth',72,72,r=>{
    ellipse(r,'rgba(29,23,34,.48)',36,68,34,4);r(p.ink,2,1,68,68);
    r('#504750',5,3,62,62);
    for(let y=5;y<61;y+=8)for(let x=6-(y%16?4:0);x<66;x+=14){
      r(['#746167','#685b63','#807076'][(x+y)%3],x,y,13,7);
      r('#95847e',x+1,y+1,10,1);r('#544c57',x+1,y+6,10,1);
      if(noise(x,y)%3===0){r('#8a7b78',x+2,y+4,5,1);r('#6a5962',x+7,y+3,4,1);}
      if(noise(x,y)%7===0)line(r,'#4e4650',x+4,y+2,x+8,y+5);
    }
    r('#382c35',0,17,72,8);r('#b38a62',0,18,72,5);r('#e6bb86',1,18,70,1);
    // Hearth mantel: crock, small book and kindling. No extra colliders.
    bottle(r,6,4,'#a8b6a1');r('#927956',20,11,13,5);r('#d1b98e',21,10,11,3);
    r('#6c5145',49,8,14,8);r('#987956',50,8,12,2);r('#d2b181',52,8,3,2);
    for(let i=0;i<3;i++){r('#c8a47a',50+i*4,11,3,2);r('#5e4942',51+i*4,11,1,1);}

    ellipse(r,p.ink,36,43,23,17);r(p.ink,13,42,47,18);
    ellipse(r,'#362933',36,44,19,14);r('#332931',17,39,38,21);
    for(const [x,y,w] of [[15,35,3],[20,29,4],[25,26,6],[33,24,6],[42,26,5],[48,30,4],[54,36,3]])r('#a08980',x,y,w,4);
    ellipse(r,'#8e4d45',36,55,18,6);r('#d67e4d',23,55,26,3);
    // Low embers; dynamic flames overlay them at runtime.
    for(const [x,y] of [[25,54],[33,51],[42,52],[46,54]]){ellipse(r,'#bd6d4d',x,y+2,4,4);ellipse(r,'#eaa663',x,y+3,2,3);r('#f4ce90',x,y+3,1,1);}
    for(const [x,y] of [[25,57],[34,58],[42,57]]){r('#624139',x-3,y,10,3);r('#c08754',x,y,4,1);}

    r('#46343b',2,61,68,8);r('#9d785d',2,62,68,3);r('#d5b68b',3,62,66,1);
    for(let x=5;x<66;x+=14){r('#806456',x,66,10,1);r('#4f3d41',x+2,67,6,1);}
  });
  texture(textures,'door',64,56,r=>{
    r(p.ink,1,2,62,53);ellipse(r,'#a47250',32,18,29,16);r('#a47250',3,18,58,36);
    ellipse(r,'#342b35',32,19,24,12);r('#342b35',8,19,48,34);ellipse(r,'#795442',32,20,22,10);r('#795442',10,19,44,33);
    for(let x=12;x<=49;x+=6){r('#a77552',x,21,2,30);r('#4d3838',x+4,20,1,31);r('#93634a',x,29,2,6);
      r('#95694e',x+1,28+noise(x,4)%12,1,9);r('#583f3b',x+2,32,1,12);}
    for(let a=200;a<=340;a+=14){const t=a*Math.PI/180;const x=32+Math.round(Math.cos(t)*27),y=18+Math.round(Math.sin(t)*14);r('#d7a672',x,y,2,1);}

    r('#3a3238',10,23,44,4);r('#a38a6c',11,24,42,1);r('#3a3238',10,44,44,4);r('#a38a6c',11,44,42,1);
    for(const y of [26,45])for(const x of [13,21,43,50]){r('#d5ac71',x,y,1,1);}
    ellipse(r,'#b58e64',32,14,10,7);ellipse(r,'#283d51',32,14,8,5);ellipse(r,'#536e7c',32,14,7,4);sparkle(r,32,14,'#e6d9a8');
    // Carved protective ward below the glass.
    const glyph='#b99063';
    line(r,glyph,32,30,39,35);line(r,glyph,39,35,32,40);line(r,glyph,32,40,25,35);line(r,glyph,25,35,32,30);
    sparkle(r,32,35,'#d2ad75');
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
