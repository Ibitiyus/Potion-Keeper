import { limitVector } from '../model.ts';
import type { Point } from '../model.ts';

export class Joystick {
  private pointer: number | undefined;
  private vector: Point = { x: 0, y: 0 };

  constructor(private readonly pad: HTMLElement, private readonly handle: HTMLElement) {
    pad.addEventListener('pointerdown', this.down);
    pad.addEventListener('pointermove', this.move);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      pad.addEventListener(event, this.end);
    }
  }

  get movement(): Point {
    return this.vector;
  }

  reset(): void {
    const pointer = this.pointer;
    this.pointer = undefined;
    if (pointer !== undefined && this.pad.hasPointerCapture(pointer)) {
      this.pad.releasePointerCapture(pointer);
    }
    this.render({ x: 0, y: 0 });
  }

  private readonly down = (event: PointerEvent): void => {
    if (this.pointer !== undefined || event.button !== 0) return;
    this.pointer = event.pointerId;
    this.pad.setPointerCapture(event.pointerId);
    this.move(event);
  };

  private readonly move = (event: PointerEvent): void => {
    if (event.pointerId !== this.pointer) return;
    const rect = this.pad.getBoundingClientRect();
    const radius = Math.max(1, rect.width * 0.32);
    this.render(limitVector(
      (event.clientX - rect.left - rect.width / 2) / radius,
      (event.clientY - rect.top - rect.height / 2) / radius,
    ));
  };

  private readonly end = (event: PointerEvent): void => {
    if (event.pointerId === this.pointer) this.reset();
  };

  private render(vector: Point): void {
    this.vector = Math.hypot(vector.x, vector.y) >= 0.12 ? vector : { x: 0, y: 0 };
    this.handle.style.transform = `translate(${vector.x * 72}%, ${vector.y * 72}%)`;
  }
}
