import type { Point } from '../model.ts';

export class Keyboard {
  private readonly pressed = new Set<string>();
  private action = false;

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLElement && (event.target.matches('input, textarea, select, [contenteditable=true]') || event.target.closest('dialog[open]'))) return;
      this.pressed.add(event.code);
      if (event.code === 'KeyE' && !event.repeat) this.action = true;
    });
    target.addEventListener('keyup', (event) => this.pressed.delete(event.code));
  }

  get movement(): Point {
    const { pressed } = this;
    return {
      x: Number(pressed.has('KeyD') || pressed.has('ArrowRight')) - Number(pressed.has('KeyA') || pressed.has('ArrowLeft')),
      y: Number(pressed.has('KeyS') || pressed.has('ArrowDown')) - Number(pressed.has('KeyW') || pressed.has('ArrowUp')),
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
