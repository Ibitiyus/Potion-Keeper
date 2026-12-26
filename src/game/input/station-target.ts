import type { Box, Point, ShopObject } from '../model.ts';

export interface StationHit { object: ShopObject; bounds: Box; depth: number }

const boxDistance = (p:Point, b:Box):number => Math.hypot(
  Math.max(b.x-p.x, 0, p.x-b.x-b.width), Math.max(b.y-p.y, 0, p.y-b.y-b.height));

/** Choose the actually visible, topmost station before trying forgiving finger padding.
 * Padding comes from CSS pixels and is capped so a nearby object cannot swallow
 * a tap intended for a different station or a long stretch of floor. */
export function selectStation(point:Point, entries:readonly StationHit[], padding:number):ShopObject|undefined {
  const candidates = entries.filter(e=>e.object.action&&e.object.label).map(e=>({
    ...e,miss:boxDistance(point,e.bounds),center:Math.hypot(point.x-e.bounds.x-e.bounds.width/2,point.y-e.bounds.y-e.bounds.height/2)
  }));
  const exact = candidates.filter(e=>e.miss===0).sort((a,b)=>b.depth-a.depth||a.center-b.center);
  if(exact.length) return exact[0].object;
  const near = candidates.filter(e=>e.miss<=Math.max(0,Math.min(12,padding)))
    .sort((a,b)=>a.miss-b.miss||a.center-b.center||b.depth-a.depth);
  return near[0]?.object;
}

export const panelForAction = (action: ShopObject['action']) => {
  switch(action) {
    case 'alchemy': return 'cauldron';
    case 'book': return 'grimoire';
    case 'research': return 'research';
    case 'chest': return 'chest';
    case 'exit': case 'trade': return 'trade';
    case 'display': return 'display';
    case 'rest': return 'day';
    default: return undefined;
  }
};
