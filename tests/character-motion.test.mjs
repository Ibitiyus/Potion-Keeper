import test from 'node:test';
import assert from 'node:assert/strict';
import { paintKeeper } from '../src/game/art/keeper.ts';
import { paintCustomer, customerLooks } from '../src/game/art/customers.ts';

function render(paint) {
  const pixels=Array.from({length:36},()=>Array(30).fill(null));
  paint((color,x,y,w,h)=>{
    assert.ok([x,y,w,h].every(Number.isInteger));
    assert.ok(w>0&&h>0);
    for(let i=y;i<y+h;i++)for(let j=x;j<x+w;j++)if(i>=0&&i<36&&j>=0&&j<30)pixels[i][j]=color;
  });
  return JSON.stringify(pixels);
}
test('keeper walk has five visibly distinct still frames per direction; breathing and blink are real art',()=>{
  for(const direction of ['south','north','east']){
    const frames=[-2,-1,0,1,2].map(step=>render(r=>paintKeeper(r,direction,step)));
    assert.equal(new Set(frames).size,5,direction);
    assert.notEqual(frames[2],render(r=>paintKeeper(r,direction,0,'idle')));
    if(direction!=='north')assert.notEqual(frames[2],render(r=>paintKeeper(r,direction,0,'blink')));
  }
});
test('each customer walk has individually drawn steps, front gesture/idle, and no identical directional silhouettes',()=>{
  for(const who of customerLooks){
    for(const direction of ['front','side','back']){
      const frames=[-2,-1,0,1,2].map(step=>render(r=>paintCustomer(r,who,direction,step)));
      assert.equal(new Set(frames).size,5,who+' '+direction);
      assert.notEqual(frames[2],render(r=>paintCustomer(r,who,direction,0,'idle')));
    }
    const directions=['front','side','back'].map(face=>render(r=>paintCustomer(r,who,face,0)));
    assert.equal(new Set(directions).size,3);
    assert.notEqual(directions[0],render(r=>paintCustomer(r,who,'front',0,'gesture')));
  }
});
