import type Phaser from 'phaser';

export type Paint = (color: string, x: number, y: number, width: number, height: number) => void;

export const palette = {
  ink: '#211d2b', dusk: '#302b3d', shade: '#41384a', woodDark: '#533a38',
  wood: '#785044', woodMid: '#986744', woodLight: '#c38c58', woodGold: '#e5b678',
  brass: '#c49152', glint: '#f6df9f', cloth: '#526b65', teal: '#4d8182',
  mint: '#85bca3', violet: '#8a718d', paper: '#e3cda4', skin: '#e8b88b',
} as const;

export function texture(textures: Phaser.Textures.TextureManager, key: string, width: number, height: number, draw: (rect: Paint) => void): void {
  if (textures.exists(key)) return;
  const canvas = textures.createCanvas(key, width, height);
  if (!canvas) throw new Error(`Не удалось создать текстуру ${key}`);
  const context = canvas.getContext();
  context.imageSmoothingEnabled = false;
  draw((color, x, y, w, h) => {
    context.fillStyle = color; context.fillRect(x, y, w, h);
  });
  canvas.refresh();
}

export function noise(x: number, y: number): number {
  return ((Math.imul(x + 25, 1447) ^ Math.imul(y + 17, 2137)) >>> 3) % 97;
}

export function pixels(r: Paint, rows: readonly string[], colors: Readonly<Record<string,string>>, x=0, y=0): void {
  rows.forEach((row, yy)=>{
    for(let i=0;i<row.length;) {
      const c=row[i]; let t=i+1; while(t<row.length&&row[t]===c)t++;
      if(colors[c]) r(colors[c],x+i,y+yy,t-i,1);
      i=t;
    }
  });
}

export function ellipse(r: Paint, color: string, cx:number, cy:number, rx:number, ry:number):void {
  for(let y=-ry;y<=ry;y++){
    const length=Math.floor(rx*Math.sqrt(Math.max(0,1-y*y/(ry*ry))));
    r(color,cx-length,cy+y,length*2+1,1);
  }
}

export function line(r:Paint,color:string,x:number,y:number,x2:number,y2:number):void {
  let dx=Math.abs(x2-x), dy=-Math.abs(y2-y), sx=x<x2?1:-1, sy=y<y2?1:-1, e=dx+dy;
  while(true){r(color,x,y,1,1);if(x===x2&&y===y2)break;const n=2*e;if(n>=dy){e+=dy;x+=sx;}if(n<=dx){e+=dx;y+=sy;}}
}

export function bottle(r: Paint, x: number, y: number, color: string): void {
  const b={o:palette.ink,l:'#ac8a68',b:'#d8a56a',d:'#33505b',g:'#729599',s:'#c4ddba',p:color};
  pixels(r,['...ooo....','...bbb....','...lbl....','....o.....','...ogo....','..oddgo...','.odgggdo..','.oggggdo..','.oppgpdo..','.ospppdo..','.oppppdo..','.oppppdo..','..ooooo...'],b,x,y);
}

export function book(r:Paint,x:number,y:number,w:number,h:number,color:string):void {
  r(palette.ink,x,y,w,h);r(color,x+1,y+1,w-2,h-2);r('#edc38a',x+2,y+2,1,h-4);
  r('#d4a976',x+1,y+h-4,w-2,1);r('#352d37',x+2,y+h-2,w-3,1);
}

export function sparkle(r:Paint,x:number,y:number,c:string=palette.glint):void {
  r(c,x,y-2,1,5);r(c,x-2,y,5,1);
}
