import { limitVector } from '../model.ts';
import type { Point } from '../model.ts';

export function joystickVector(x: number, y: number, radius: number): Point {
  const length = Math.hypot(x, y) / radius;
  const deadZone = .15;
  if (length <= deadZone) return { x: 0, y: 0 };
  const direction = limitVector(x / (radius * length), y / (radius * length));
  const strength = Math.min(1, (length - deadZone) / (1 - deadZone));
  return { x: direction.x * strength, y: direction.y * strength };
}
