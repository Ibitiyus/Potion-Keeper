import type { Box, Point, ShopLayout } from '../model.ts';
import { footprint } from '../model.ts';

const STEP = 8;
const key = (p: Point) => p.y * 10000 + p.x;
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const round = (n: number) => Math.round(n / STEP) * STEP;
const snap = (p: Point) => ({ x: round(p.x), y: round(p.y) });

// Positions describe feet. A tunable footprint keeps the sprite clear of solid scenery.
export function visitorFits(p: Point, solids: readonly Box[]): boolean {
  return !solids.some(b => p.x+6 > b.x && p.x-6 < b.x+b.width && p.y > b.y && p.y-7 < b.y+b.height);
}

export class GuestRoutes {
  readonly entry: Point;
  readonly back: Point;
  readonly solids: Box[];
  private readonly allowed = new Set<number>();
  constructor(layout: ShopLayout) {
    const door = layout.objects.find(o => o.kind === 'door')!;
    const counter = layout.objects.find(o => o.kind === 'counter')!;
    this.entry = snap({x: door.x, y: door.y-door.height-9});
    this.back = snap({x: counter.x, y: counter.y+17});
    this.solids = [...layout.walls, ...layout.objects.map(footprint)];
    for (let y=STEP; y<layout.rows*32; y+=STEP) for (let x=STEP; x<layout.columns*32; x+=STEP) {
      if (visitorFits({x,y}, this.solids)) this.allowed.add(key({x,y}));
    }
  }

  place(index: number): Point {
    return {x: this.back.x + (index % 6)*32, y: this.back.y + Math.floor(index / 6)*24};
  }

  journey(from: Point, to: Point, kind: 'arrival' | 'leave' | 'advance'): Point[] | null {
    // Separate arrival and departure aisles; the queue occupies only the edge of the counter.
    const arrivalX = this.entry.x + 24, exitY = Math.max(this.back.y+40, from.y+16);
    const stops = kind === 'arrival' ? [{x:arrivalX,y:this.entry.y-16},{x:arrivalX,y:to.y},to]
      : kind === 'leave' ? [{x:from.x,y:round(Math.min(exitY,this.entry.y-16))},{x:this.entry.x-24,y:round(Math.min(exitY,this.entry.y-16))},to] : [to];
    const out: Point[] = [];
    let at = from;
    for (const dest of stops) {
      const section = this.find(at, snap(dest));
      if (!section) return this.find(from, to);
      out.push(...section); at = snap(dest);
    }
    return out;
  }

  find(from: Point, to: Point): Point[] | null {
    const start = snap(from), end = snap(to);
    if (!this.allowed.has(key(start)) || !this.allowed.has(key(end))) return null;
    const queue: Point[] = [start], parents = new Map<number, Point | null>([[key(start),null]]);
    for (let i=0; i<queue.length; i++) {
      const p=queue[i];
      if (same(p,end)) {
        const path: Point[] = [];
        for (let node: Point | null = p; node; node=parents.get(key(node))!) path.push(node);
        path.reverse();
        if (same(from,start)) path.shift();
        return path;
      }
      for (const n of [{x:p.x-STEP,y:p.y},{x:p.x+STEP,y:p.y},{x:p.x,y:p.y-STEP},{x:p.x,y:p.y+STEP}]) {
        const k=key(n);
        if (!this.allowed.has(k) || parents.has(k)) continue;
        // Test the swept footprint as well as endpoints (thin furniture may fall between nodes).
        if (!visitorFits({x:(p.x+n.x)/2,y:(p.y+n.y)/2}, this.solids)) continue;
        parents.set(k,p); queue.push(n);
      }
    }
    return null;
  }
}
