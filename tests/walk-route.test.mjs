import test from 'node:test';
import assert from 'node:assert/strict';
import { WalkRoutes, canvasPoint, keeperFits, reachDistance } from '../src/game/input/walk-route.ts';
import { footprint } from '../src/game/model.ts';
import shop from '../src/data/shop.json' with {type:'json'};

function solidRoom() {
  const solids=[...shop.walls,...shop.objects.map(footprint)];
  return {solids,routes:new WalkRoutes(shop.columns*32,shop.rows*32,solids)};
}
test('tap route reaches each real station safely from the player spawn',()=>{
  const {solids,routes}=solidRoom();
  for(const station of shop.objects.filter(o=>o.action)){
    const path=routes.find(shop.spawn,{x:station.x,y:station.y-station.height-10},station);
    assert.ok(path,station.id+' accessible');
    const end=path.at(-1)??shop.spawn;
    assert.ok(reachDistance(end,station)<=station.radius);
    let at=shop.spawn;
    for(const node of path){
      assert.ok(keeperFits(node,solids));
      assert.ok(routes.clear(at,node),'swept footprint is clear');
      at=node;
    }
  }
});
test('walk-to-point moves around solid obstacle, rejects inaccessible deep wall',()=>{
  const solid={x:70,y:20,width:40,height:110};
  const r=new WalkRoutes(200,190,[solid]);
  const start={x:45,y:65},goal={x:160,y:65};
  assert.equal(r.clear(start,goal),false);
  const path=r.find(start,goal);assert.ok(path?.length>=2);
  assert.deepEqual(path.at(-1),goal);
  let p=start;
  for(const n of path){assert.ok(r.clear(p,n));p=n;}
  const wall=new WalkRoutes(400,200,[{x:100,y:0,width:200,height:200}]);
  assert.equal(wall.find({x:60,y:70},{x:230,y:70}),null);
});
test('scaled/letterboxed touch converts coordinates and does not accept outside pixels',()=>{
  const r={x:40,y:20,width:640,height:360};
  assert.deepEqual(canvasPoint({x:360,y:200},r,640,360),{x:320,y:180});
  assert.equal(canvasPoint({x:2,y:2},r,640,360),null);
  assert.deepEqual(canvasPoint({x:170,y:100},{x:10,y:10,width:320,height:180},640,360),{x:320,y:180});
});
