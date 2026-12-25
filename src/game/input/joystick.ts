import { joystickVector } from './joystick-math.ts';
import type { Point } from '../model.ts';

export class Joystick {
  private pointer: number | undefined;
  private vector: Point = { x: 0, y: 0 };
  private origin: Point = { x: 0, y: 0 };
  private radius = 36;

  constructor(
    private readonly zone: HTMLElement,
    private readonly pad: HTMLElement,
    private readonly handle: HTMLElement,
    private readonly canMove: () => boolean,
  ) {
    zone.addEventListener('pointerdown', this.down);
    window.addEventListener('pointermove', this.move);
    window.addEventListener('pointerup', this.end);
    window.addEventListener('pointercancel', this.end);
    zone.addEventListener('lostpointercapture', this.end);
  }

  get engaged():boolean { return this.pointer!==undefined; }

  get movement(): Point {
    return this.vector;
  }

  reset(): void {
    const pointer = this.pointer;
    this.pointer = undefined;
    if (pointer !== undefined && this.zone.hasPointerCapture?.(pointer)) {
      this.zone.releasePointerCapture(pointer);
    }
    this.pad.classList.remove('engaged');
    this.render({ x: 0, y: 0 });
  }

  private readonly down = (event: PointerEvent): void => {
    if (!this.canMove() || this.pointer !== undefined || event.button !== 0
      || event.pointerType === 'mouse') return;

    const fixed = this.zone.dataset.mode === 'fixed';
    const bounds = this.zone.getBoundingClientRect();
    const pad = this.pad.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (fixed && Math.hypot(event.clientX - pad.left - pad.width / 2,
      event.clientY - pad.top - pad.height / 2) > pad.width * .6) return;

    this.pointer = event.pointerId;
    this.radius = Math.max(12,pad.width * .34);
    this.origin = fixed
      ? { x: pad.left + pad.width / 2, y: pad.top + pad.height / 2 }
      : { x: event.clientX, y: event.clientY };
    if (!fixed) {
      // The floating pad may start at the outer edge, but the drawing stays inside
      // the safe control zone; movement still originates from the real thumb position.
      const half = pad.width / 2;
      const clampOnPad = (v:number, length:number) => Math.min(Math.max(half,v),Math.max(half,length-half));
      this.pad.style.setProperty('--joystick-x', `${clampOnPad(x,bounds.width)}px`);
      this.pad.style.setProperty('--joystick-y', `${clampOnPad(y,bounds.height)}px`);
    }
    event.preventDefault();
    this.pad.classList.add('engaged');
    try { this.zone.setPointerCapture?.(event.pointerId); } catch { /* Window listeners cover capture failure. */ }
    this.move(event);
  };

  private readonly move = (event: PointerEvent): void => {
    if (event.pointerId !== this.pointer) return;
    if (!this.canMove()) { this.reset(); return; }
    if(event.cancelable) event.preventDefault();
    this.render(joystickVector(event.clientX - this.origin.x, event.clientY - this.origin.y, this.radius));
  };

  private readonly end = (event: PointerEvent): void => {
    if (event.pointerId === this.pointer) this.reset();
  };

  private render(vector: Point): void {
    this.vector = vector;
    this.handle.style.transform = `translate(${vector.x * 72}%, ${vector.y * 72}%)`;
  }
}
