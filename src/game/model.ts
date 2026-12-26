export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export type Box = Point & Size;

export type PropKind = 'shelf' | 'desk' | 'cauldron' | 'counter' | 'crate' | 'plant' | 'books' | 'hearth' | 'bed' | 'door';
export type Action = 'alchemy' | 'trade' | 'chest' | 'book' | 'research' | 'rest' | 'exit' | 'display' | 'fire' | 'cat';

export interface ShopObject extends Box {
  id: string;
  kind: PropKind;
  label?: string;
  text?: string;
  action?: Action;
  verb?: string;
  radius?: number;
}

export interface ShopLayout {
  columns: number;
  rows: number;
  spawn: Point;
  walls: Box[];
  windows: number[];
  catRoute: Point[];
  objects: ShopObject[];
}

export function limitVector(x: number, y: number): Point {
  const scale = Math.max(1, Math.hypot(x, y));
  return { x: x / scale, y: y / scale };
}

// Props use a bottom-center origin. Distances are measured to the solid footprint.
export function nearestInteractive(
  point: Point, objects: readonly ShopObject[], range: number,
): ShopObject | undefined {
  let nearest: ShopObject | undefined;
  let best = Infinity;

  for (const object of objects) {
    if (!object.label || !object.text) continue;
    const dx = Math.max(0, Math.abs(point.x - object.x) - object.width / 2);
    const dy = Math.max(0, object.y - object.height - point.y, point.y - object.y);
    const distance = Math.hypot(dx, dy);
    if (distance > (object.radius ?? range) || distance > best || (distance === best && nearest)) continue;
    best = distance;
    nearest = object;
  }
  return nearest;
}

export function footprint({ x, y, width, height }: Box): Box {
  return { x: x - width / 2, y: y - height, width, height };
}
