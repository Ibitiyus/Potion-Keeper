import type Phaser from 'phaser';

export type Paint = (color: string, x: number, y: number, width: number, height: number) => void;

export function texture(
  textures: Phaser.Textures.TextureManager,
  key: string, width: number, height: number,
  draw: (rect: Paint) => void,
): void {
  if (textures.exists(key)) return;
  const canvas = textures.createCanvas(key, width, height);
  if (!canvas) throw new Error(`Не удалось создать текстуру ${key}`);
  const context = canvas.getContext();
  draw((color, x, y, w, h) => {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  });
  canvas.refresh();
}

export function noise(x: number, y: number): number {
  return ((Math.imul(x + 25, 1447) ^ Math.imul(y + 17, 2137)) >>> 3) % 97;
}

export function bottle(r: Paint, x: number, y: number, color: string): void {
  r('#171923', x + 1, y + 4, 8, 10);
  r('#423d49', x + 3, y + 1, 4, 5);
  r('#bc925d', x + 3, y, 4, 2);
  r(color, x + 2, y + 6, 6, 6);
  r('#cfbf9a', x + 3, y + 6, 1, 4);
  r('#27232b', x + 2, y + 12, 6, 1);
}
