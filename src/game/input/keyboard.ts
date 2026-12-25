import type { Point } from '../model.ts';

export class Keyboard {
  private readonly pressed = new Set<string>();
  private action = false;

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => {
      this.pressed.add(event.code);
      if (event.code === 'KeyE' && !event.repeat) this.action = true;
    });
    target.addEventListener('keyup', (event) => this.pressed.delete(event.code));
  }

  get movement(): Point {
    const { pressed } = this;
    return {
      x: Number(pressed.has('KeyD')) - Number(pressed.has('KeyA')),
      y: Number(pressed.has('KeyS')) - Number(pressed.has('KeyW')),
    };
  }

  usedAction(): boolean {
    const action = this.action;
    this.action = false;
    return action;
  }

  reset(): void {
    this.pressed.clear();
    this.action = false;
  }
}
