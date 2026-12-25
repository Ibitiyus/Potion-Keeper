import { footprint, type Box, type Point, type ShopObject } from '../model.ts';

const STEP = 8;
const key = (x:number,y:number) => x + 10000*y;
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);
/** Keeper coordinates are the bottom-centre, the small feet box occupies y[-9,-1]. */
export function keeperFits(p:Point, solids:readonly Box[]):boolean {
  return !solids.some(b => p.x+7>b.x && p.x-7<b.x+b.width && p.y-1>b.y && p.y-9<b.y+b.height);
}
export function reachDistance(p:Point, object:ShopObject):number {
  const b=footprint(object);
  return Math.hypot(Math.max(0,b.x-p.x,p.x-b.x-b.width),Math.max(0,b.y-p.y,p.y-b.y-b.height));
}
/** Segment against expanded obstacle rectangles, not just endpoint sampling. */
function hits(a:Point,b:Point,solid:Box):boolean {
  const min=[solid.x-7+1e-6,solid.y+1+1e-6],max=[solid.x+solid.width+7-1e-6,solid.y+solid.height+9-1e-6];
  const start=[a.x,a.y],end=[b.x,b.y];
  let enter=0,exit=1;
  for(let i=0;i<2;i++){
    const d=end[i]-start[i];
    if(Math.abs(d)<1e-9) {if(start[i]<min[i]||start[i]>max[i]) return false; continue;}
    const t0=(min[i]-start[i])/d,t1=(max[i]-start[i])/d;
    enter=Math.max(enter,Math.min(t0,t1));exit=Math.min(exit,Math.max(t0,t1));
    if(enter>exit) return false;
  }
  return enter<=exit;
}
export class WalkRoutes {
  private nodes:Point[]=[];
  private grid=new Map<number,Point>();
  private readonly width:number;
  private readonly height:number;
  private readonly solids:readonly Box[];
  private edges=new Map<number,Point[]>();
  constructor(width:number,height:number,solids:readonly Box[]){
    this.width=width;this.height=height;this.solids=solids;
    for(let y=STEP;y<height;y+=STEP) for(let x=STEP;x<width;x+=STEP) {
      const p={x,y};if(keeperFits(p,solids)){this.nodes.push(p);this.grid.set(key(x,y),p);}
    }
    for(const n of this.nodes){
      const neighbors:Point[]=[];
      for(const [dx,dy] of [[STEP,0],[-STEP,0],[0,STEP],[0,-STEP]]){
        const other=this.grid.get(key(n.x+dx,n.y+dy));
        if(other&&this.clear(n,other)) neighbors.push(other);
      }
      this.edges.set(key(n.x,n.y),neighbors);
    }
  }
  private legal(p:Point) {
    return p.x>=7&&p.y>=9&&p.x<=this.width-7&&p.y<=this.height && keeperFits(p,this.solids);
  }
  clear(a:Point,b:Point):boolean {
    return this.legal(a)&&this.legal(b)&&!this.solids.some(s=>hits(a,b,s));
  }
  /** Best route to the exact available point, or closest reachable landing within 42px.
   * For stations, use the nearest reachable point in an interaction annulus.
   */
  find(from:Point,wanted:Point,station?:ShopObject):Point[]|null {
    if(!this.legal(from)) return null;
    const reach=station?(station.radius??30)-4:0;
    if(station&&reachDistance(from,station)<=reach) return [];
    if(!station&&this.clear(from,wanted)) return [wanted];
    const starts=this.nodes.filter(p=>distance(p,from)<=STEP*2 && this.clear(from,p)).sort((a,b)=>distance(a,from)-distance(b,from));
    if(!starts.length) return null;
    // Search all connected nodes, ranking reachable goal points by click distance and route length.
    const queue=[...starts],prev=new Map<number,Point|null>(),cost=new Map<number,number>();
    for(const p of starts){prev.set(key(p.x,p.y),null);cost.set(key(p.x,p.y),distance(p,from));}
    let best:Point|undefined,bestScore=Infinity;
    for(let i=0;i<queue.length;i++){
      const n=queue[i],k=key(n.x,n.y),length=cost.get(k)!;
      const miss=station?reachDistance(n,station):distance(n,wanted);
      const isGoal=station?miss<=reach:miss<=42;
      const score=station?length+Math.min(18,distance(n,wanted)*.06):miss*6+length*.12;
      if(isGoal&&score<bestScore){best=n;bestScore=score;}
      for(const other of this.edges.get(k)??[]) {
        const nk=key(other.x,other.y);
        if(prev.has(nk)) continue;
        prev.set(nk,n);cost.set(nk,length+STEP);queue.push(other);
      }
    }
    if(!best) return null;
    const path:Point[]=[];
    for(let node:Point|null=best;node;node=prev.get(key(node.x,node.y))!) path.push(node);
    path.reverse();
    if(!station&&this.clear(best,wanted)) path.push(wanted);
    const compact:Point[]=[];
    let at=from;
    for(let i=0;i<path.length;){
      let end=path.length-1;
      while(end>i&&!this.clear(at,path[end])) end--;
      if(distance(at,path[end])>.01) compact.push(path[end]);
      at=path[end];i=end+1;
    }
    return compact;
  }
}
/** Normalized canvas input, respecting CSS scaling and letterbox placement. */
export function canvasPoint(client:Point,rect:Box,width:number,height:number):Point|null {
  if(rect.width<=0||rect.height<=0||client.x<rect.x||client.y<rect.y||client.x>rect.x+rect.width||client.y>rect.y+rect.height) return null;
  return {x:(client.x-rect.x)*width/rect.width,y:(client.y-rect.y)*height/rect.height};
}
