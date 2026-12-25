import type Phaser from 'phaser';
import type { Point, ShopObject } from '../model.ts';

export class ShopCat {
  private state: 'sleep' | 'idle' | 'walk' | 'greet' = 'sleep';
  private remaining = 4300;
  private next = 1;
  readonly target: ShopObject = {
    id: 'ugolek', kind: 'plant', x: 0, y: 0, width: 16, height: 8,
    action: 'cat', radius: 25, verb: 'Погладить Уголька', label: 'Уголёк',
    text: 'Уголёк щурится и тихо урчит.',
  };

  constructor(private readonly image: Phaser.GameObjects.Image, private readonly route: readonly Point[]) {
    image.setPosition(route[0].x, route[0].y);
    this.sync();
  }

  greet(): void {
    this.state = 'greet';
    this.remaining = 2600;
    this.image.setTexture('cat-greet');
  }

  update(delta: number, time: number): void {
    if (this.state === 'walk') {
      const point = this.route[this.next];
      const dx = point.x - this.image.x;
      const dy = point.y - this.image.y;
      const distance = Math.hypot(dx, dy);
      const step = delta * .031;
      if (distance <= step) {
        this.image.setPosition(point.x, point.y);
        this.next = (this.next + 1) % this.route.length;
        this.state = this.next === 1 ? 'sleep' : 'idle';
        this.remaining = this.next === 1 ? 6500 : 1400;
      } else {
        this.image.setPosition(this.image.x + dx / distance * step, this.image.y + dy / distance * step);
        if (dx) this.image.setFlipX(dx < 0);
      }
    } else {
      this.remaining -= delta;
      if (this.remaining <= 0) this.state = 'walk';
    }
    const pose = this.state === 'walk' && Math.floor(time / 130) % 2 ? 'step' : this.state;
    this.image.setTexture(`cat-${pose}`);
    this.sync();
  }

  private sync(): void {
    this.image.setDepth(this.image.y);
    this.target.x = this.image.x;
    this.target.y = this.image.y;
  }
}
