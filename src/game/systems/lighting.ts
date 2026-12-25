import type Phaser from 'phaser';
import { texture } from '../art/pixels.ts';
import { shadeAt } from './clock.ts';
import type { Weather } from './clock.ts';

export class Lighting {
  private readonly shade: Phaser.GameObjects.Rectangle;
  private readonly glazing: Phaser.GameObjects.Graphics;
  private readonly lamps: Phaser.GameObjects.Image[];

  constructor(scene: Phaser.Scene, width: number, height: number, private readonly windows: number[]) {
    texture(scene.textures, 'glow', 76, 76, r => {
      for (let y = 0; y < 76; y += 2) {
        for (let x = 0; x < 76; x += 2) {
          const opacity = Math.max(0, 1 - Math.hypot(x - 37, y - 37) / 37);
          if (opacity) r(`rgba(255,255,255,${(opacity * opacity).toFixed(2)})`, x, y, 2, 2);
        }
      }
    });
    this.glazing = scene.add.graphics().setDepth(2);
    this.shade = scene.add.rectangle(0, 0, width, height, 0x171d36).setOrigin(0).setDepth(500);
    this.lamps = [[574, 95, 0xefab61, 2], [223, 68, 0xe8c48a, .8],
      [375, 68, 0xe8c48a, .8], [633, 89, 0x9b83cb, 1.15], [516, 132, 0x83a59b, 1]]
      .map(([x, y, color, size]) => scene.add.image(x, y, 'glow')
        .setTint(color).setScale(size).setDepth(501));
  }

  update(time: number, minute: number, weather: Weather): void {
    const dark = shadeAt(minute);
    this.shade.setAlpha(dark + (weather === 'clear' ? 0 : .065));
    this.lamps.forEach((lamp, index) => lamp.setAlpha(.21 + dark * .34
      + Math.sin(time / (47 + index * 23)) * .055 + Math.sin(time / 137) * .034));
    this.glazing.clear();
    for (const x of this.windows) {
      for (const offset of [6, 27]) {
        const left = x + offset;
        const width = 17;
        this.glazing.fillStyle(weather === 'fog' ? 0xc3c6b8 : weather === 'rain' ? 0x63849f : 0xd8b680,
          weather === 'fog' ? .58 : weather === 'rain' ? .31 : .22 * (1 - dark * 2));
        this.glazing.fillRect(left, 31, width, 22);
        this.glazing.fillRect(left, 56, width, 15);
        if (weather !== 'rain') continue;
        this.glazing.fillStyle(0xa6c9df, .65);
        for (let i = 0; i < 5; i++) {
          const y = 31 + (Math.floor(time / 31) + i * 9) % 38;
          if (y < 50 || y >= 56) this.glazing.fillRect(left + (i * 7) % 16, y, 1, 2);
        }
      }
    }
  }
}
