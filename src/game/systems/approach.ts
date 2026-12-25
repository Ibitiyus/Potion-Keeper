import { nearestInteractive,type Box,type Point,type ShopObject } from '../model.ts';

export function approach(start:Point, goal:ShopObject, obstacles:Box[], width:number,height:number):Point[] {
  const queue=[{x:start.x,y:start.y,parent:-1}];
  const visited=new Set([start.x+','+start.y]);
  for(let i=0;i<queue.length;i++){
    const p=queue[i];
    if(nearestInteractive(p,[goal],32)){
      const path:Point[]=[];
      for(let j=i;j>0;j=queue[j].parent)path.push(queue[j]);
      return path.reverse();
    }
    for(const [dx,dy] of [[8,0],[-8,0],[0,8],[0,-8]]){
      const x=p.x+dx,y=p.y+dy,key=x+','+y;
      if(visited.has(key)||x<8||x>width-8||y<10||y>height)continue;
      visited.add(key);
      if(!obstacles.some(b=>x+8>b.x&&x-8<b.x+b.width&&y+1>b.y&&y-10<b.y+b.height))queue.push({x,y,parent:i});
    }
  }
  return [];
}
