import test from 'node:test';
import assert from 'node:assert/strict';
import layout from '../src/data/shop.json' with {type:'json'};
import {GuestRoutes,visitorFits} from '../src/game/systems/customer-route.ts';
const nav=new GuestRoutes(layout);
const outside=layout.objects.find(o=>o.kind==='counter');
test('six queue places, advance and separate exit use traversable floor',()=>{
  const keys=new Set();
  for(let i=0;i<6;i++) {
    const place=nav.place(i);keys.add(JSON.stringify(place));
    for (const [from,to,phase] of [[nav.entry,place,'arrival'],[place,nav.entry,'leave'],[place,nav.place(Math.max(0,i-1)),'advance']]) {
      const path=nav.journey(from,to,phase);assert.ok(path);
      let p=from;
      for(const q of path) {
        for(let t=0;t<=1;t+=.25) assert.ok(visitorFits({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t},nav.solids));
        p=q;
      }
      assert.deepEqual(p,to);
    }
  }
  assert.equal(keys.size,6);
  assert.equal(nav.find(nav.entry, {x:outside.x,y:outside.y-8}),null);
});

import {ShopGuests} from '../src/game/systems/shop-guests.ts';

class MockSprite {
  constructor(x,y,label) { Object.assign(this,{x,y,label}); }
  setPosition(x,y){this.x=x;this.y=y;return this;}
  setOrigin(){return this;} setDepth(){return this;} setFlipX(){return this;}
  setTexture(key){this.texture=key;return this;} setResolution(){return this;}
  setVisible(v){this.visible=v;return this;} setText(t){this.text=t;return this;}
  setBackgroundColor(){return this;} setColor(){return this;}
  destroy(){this.gone=true;}
}
test('walk-ups queue at counter, sale exits through door, only next in line can trade',()=>{
  const images=[],labels=[];
  const scene={add:{image:(x,y,k)=>{const s=new MockSprite(x,y,k);images.push(s);return s;},
    text:(x,y,t)=>{const s=new MockSprite(x,y,t);labels.push(s);return s;}}};
  const crowd=new ShopGuests(scene, layout);
  const visitors=[{id:'one',archetype:'agata',name:'Агата'},{id:'two',archetype:'edgar',name:'Эдгар'}];
  let now=0;
  const tick=(v)=>{now+=50;const ready=crowd.update(50,now,v,id=>id==='one'?'sold':'waiting');
    for(const s of images.filter(x=>!x.gone)) assert.ok(visitorFits(s,nav.solids));return [...ready];};
  assert.deepEqual(tick(visitors),[]);
  let ready;for(let i=0;i<180;i++) ready=tick(visitors);
  assert.deepEqual(ready,['one']);assert.equal(images.length,2);
  assert.deepEqual({x:images[0].x,y:images[0].y},nav.place(0));
  assert.deepEqual({x:images[1].x,y:images[1].y},nav.place(1));
  assert.deepEqual(tick(visitors.slice(1)),[]);
  assert.ok(labels.some(l=>l.text==='✓'));
  for(let i=0;i<160;i++) ready=tick(visitors.slice(1));
  assert.deepEqual(ready,['two']);assert.ok(images[0].gone);
  assert.deepEqual({x:images[0].x,y:images[0].y},nav.entry);
});

import {customerLooks,paintCustomer} from '../src/game/art/customers.ts';
import {readFileSync} from 'node:fs';
test('every recurrent customer has an individual silhouette, moving pose and client portrait',()=>{
  const poses=new Set();
  for(const look of customerLooks){
    const paint=(face,step)=>{const pixels=[];paintCustomer((...args)=>pixels.push(args),look,face,step);return JSON.stringify(pixels);};
    const idle=paint('front',0);poses.add(idle);
    assert.notEqual(idle,paint('front',1));
    assert.notEqual(idle,paint('back',0));
    const portrait=readFileSync(new URL('../public/portraits/'+look+'.svg',import.meta.url),'utf8');
    assert.match(portrait,/shape-rendering="crispEdges"/);
  }
  assert.equal(poses.size,5);
});
