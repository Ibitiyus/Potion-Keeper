import type Phaser from 'phaser';
import type { ShopLayout } from '../model.ts';
import { bottle, ellipse, line, sparkle } from './pixels.ts';
import type { Paint } from './pixels.ts';

type Fixture = {id:string; object:string; draw:(r:Paint)=>void};
const fixtures: Fixture[] = [
  {id:'display',object:'shelf-left',draw:r=>{
    // A brass rail and star-shaped inlays on the expanded showcase.
    r('#2c2830',-46,-9,92,5);r('#a47741',-44,-9,88,3);
    for(const x of [-36,-18,0,18,36]) {sparkle(r,x,-8,'#efd58e');r('#8a673f',x,-5,2,1);}
    for(const x of [-44,41]) {r('#9c7951',x,-60,3,51);r('#e7c088',x,-58,1,46);}
    r('#c08a51',-42,-78,84,2);r('#e1b06d',-40,-79,80,1);
    sparkle(r,0,-77,'#f9d999');
  }},
  {id:'chest',object:'crate',draw:r=>{
    for(const x of [-18,14]) {r('#414248',x,-29,5,24);r('#b7a982',x+1,-28,2,22);}
    r('#f0cf89',-4,-23,8,7);r('#41342b',-1,-21,2,3);
    for(const x of [-17,15])for(const y of [-27,-15,-7])ellipse(r,'#e2cb9e',x+1,y,1,1);
    r('#ad8a63',-23,-6,46,2);r('#e4bd8a',-23,-6,46,1);
  }},
  {id:'cauldron',object:'cauldron',draw:r=>{
    r('#6a4650',-24,-24,48,3);r('#d6a66f',-22,-24,44,1);
    for(const x of [-18,-6,6,18]) {r('#c79768',x,-19,2,5);r('#f1cf94',x,-18,1,1);}
    ellipse(r,'#634958',0,-24,5,4);ellipse(r,'#d0a777',0,-24,3,3);sparkle(r,0,-24,'#f3db9b');
  }},
  {id:'thermometer',object:'cauldron',draw:r=>{
    r('#3a3447',26,-44,7,23);r('#d4dbbe',28,-42,3,17);r('#e57c58',29,-36,1,12);
    ellipse(r,'#7a3d4b',29,-24,4,4);ellipse(r,'#e57c58',29,-24,3,3);r('#f8c783',28,-26,1,1);
    for(let y=-41;y<-27;y+=4)r('#9d7e6a',30,y,2,1);
  }},
  {id:'mortar',object:'desk',draw:r=>{
    ellipse(r,'#4b4b55',-23,-25,10,6);ellipse(r,'#899990',-23,-26,9,5);
    ellipse(r,'#394e4d',-23,-29,7,3);ellipse(r,'#a1aaa0',-23,-30,4,1);
    line(r,'#d9d4b7',-23,-29,-17,-37);r('#7c8b7c',-18,-36,3,2);
  }},
  {id:'analyzer',object:'desk',draw:r=>{
    r('#625372',28,-52,3,7);r('#b8a5cc',24,-47,11,8);r('#847eae',26,-39,7,5);r('#dcd6c8',26,-46,3,4);
    r('#d7b779',28,-34,3,8);r('#7d654b',23,-27,13,3);
    sparkle(r,30,-43,'#e5e9ba');line(r,'#bfa174',24,-40,21,-33);
    r('#816c64',20,-32,7,2);r('#edd3a1',21,-32,5,1);
  }},
  {id:'library',object:'grimoire',draw:r=>{
    r('#3b3346',-27,-15,54,10);r('#997850',-29,-16,58,3);
    for(let i=0;i<9;i++) {r(['#6e586c','#667d68','#a66d54'][i%3],-24+i*6,-12-(i%3),4,5+i%3);r('#d7ba82',-23+i*6,-10,2,1);}
    r('#a37b5e',-30,-5,60,2);r('#d4ad75',-29,-5,58,1);
  }},
];

// Visuals decorate existing furniture only; upgrade purchases never create a new collision.
export class ShopImprovements {
  private readonly graphics = new Map<string,Phaser.GameObjects.Graphics>();
  private signature = '';
  constructor(private readonly scene:Phaser.Scene, private readonly layout:ShopLayout) {}
  update(upgrades: readonly string[], listings: readonly ({stack:{id:string}} | null)[]): void {
    const sig=upgrades.join(',')+'|'+listings.map(l=>l?.stack.id??'').join(',');
    if(sig===this.signature) return;
    this.signature=sig;
    for(const graphic of this.graphics.values()) graphic.clear();
    const paint=(objectId:string):Paint=>{
      const prop=this.layout.objects.find(o=>o.id===objectId)!;
      let g=this.graphics.get(objectId);
      if(!g) {g=this.scene.add.graphics().setPosition(prop.x,prop.y).setDepth(prop.y+.1);this.graphics.set(objectId,g);}
      return (color,x,y,w,h)=>g.fillStyle(parseInt(color.slice(1),16),1).fillRect(x,y,w,h);
    };
    for(const item of fixtures) if(upgrades.includes(item.id)) item.draw(paint(item.object));
    // Customer-facing goods on the counter; empty slots remain physically empty.
    const filled=listings.filter(l=>l!==null);
    if(filled.length) {
      const r=paint('counter');
      for(const [index,l] of filled.slice(0,6).entries()) {
        const color=[...l.stack.id].reduce((a,c)=>a+c.charCodeAt(0),0)%5;
        bottle(r,-47+index*14,-48,['#7b9f82','#9b7fa5','#7aa2a8','#bd866c','#b8a05b'][color]);
      }
    }
  }
}
