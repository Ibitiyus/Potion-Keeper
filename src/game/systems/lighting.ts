import type Phaser from 'phaser';
import { texture } from '../art/pixels.ts';
import { shadeAt } from './clock.ts';
import type { Weather } from './clock.ts';

export class Lighting {
  private readonly shade:Phaser.GameObjects.Rectangle;
  private readonly glazing:Phaser.GameObjects.Graphics;
  private readonly lamps:Phaser.GameObjects.Image[];
  private lastWindow=-Infinity;
  private lastMinute=-Infinity;
  private lastWeather?:Weather;

  constructor(scene:Phaser.Scene,width:number,height:number,private readonly windows:number[]) {
    texture(scene.textures,'glow',76,76,r=>{
      for(let y=0;y<76;y+=2)for(let x=0;x<76;x+=2){
        const falloff=Math.max(0,1-Math.hypot(x-37,y-37)/37);
        const opacity=Math.round(falloff*falloff*12)/12;
        if(opacity)r(`rgba(255,255,255,${opacity.toFixed(3)})`,x,y,2,2);
      }
    });
    this.glazing=scene.add.graphics().setDepth(2);
    this.shade=scene.add.rectangle(0,0,width,height,0x171d36).setOrigin(0).setDepth(500);
    this.lamps=[[575,101,0xf2a85d,2.1],[221,68,0xffc778,1.55],
      [373,68,0xffca80,1.55],[148,195,0xebbb78,1.2],[394,105,0xecc78d,1.2],
      [522,130,0x8bc4a7,1.4],[522,162,0xf19a57,1.0]]
      .map(([x,y,color,size])=>scene.add.image(x,y,'glow').setTint(color).setScale(size).setDepth(501).setBlendMode('ADD'));
  }
  update(time:number,minute:number,weather:Weather):void {
    const dark=shadeAt(minute);
    this.shade.setAlpha(dark+(weather==='clear'?0:.055));
    this.lamps.forEach((lamp,index)=>lamp.setAlpha(.24+dark*.48+Math.sin(time/(85+index*31))*.035+Math.sin(time/193)*.025));
    // Weather already uses a logical day and clock. The view through windows now
    // changes with it: cool pine silhouettes, morning sun, night moon, or rain/fog.
    if(this.lastWeather===weather&&Math.abs(minute-this.lastMinute)<3&&time-this.lastWindow<140)return;
    this.lastWeather=weather;this.lastMinute=minute;this.lastWindow=time;
    this.paintWindows(time,minute,weather);
  }
  private paintWindows(time:number,minute:number,weather:Weather):void {
    const g=this.glazing;g.clear();
    const night=minute<360||minute>=1200, twilight=!night&&(minute<490||minute>1050);
    const sky=weather==='rain'?[0x465b6b,0x576d76,0x617b80]:weather==='fog'?[0x708482,0x839791,0x92a69a]:night?[0x243b51,0x30485d,0x4e6370]:twilight?[0x806e70,0xb08b7b,0xc3aa82]:[0x5c93a2,0x84aeb1,0xaec3a6];
    const forest=night?[0x324b55,0x263e48]:twilight?[0x536762,0x3e5855]:weather==='fog'?[0x6d8781,0x557672]:[0x5c8f82,0x45736a];
    const draw=(x:number,y:number,w:number,h:number,c:number,a=1)=>{if(w>0&&h>0){g.fillStyle(c,a);g.fillRect(x,y,w,h);}};
    for(const wx of this.windows){
      for(const [offset,w] of [[6,17],[27,17]] as const){
        const x=wx+offset;
        draw(x,31,w,10,sky[0]);draw(x,41,w,12,sky[1]);draw(x,56,w,6,sky[1]);draw(x,62,w,9,sky[2]);
        // Clear weather shows the appropriate celestial body in one upper pane.
        if(weather==='clear'&&offset===27){
          const cx=x+8,cy=night?38:twilight?46:37;
          const c=night?0xe8dec0:0xf8d995;
          for(let yy=-4;yy<=4;yy++){const rr=Math.floor(Math.sqrt(22-yy*yy));draw(cx-rr,cy+yy,rr*2+1,1,c);}
          if(night){for(let yy=-4;yy<=2;yy++){const rr=Math.floor(Math.sqrt(13-yy*yy/1.5));draw(cx+2-rr,cy-1+yy,rr*2+1,1,sky[0]);}}
        }
        if(night&&weather==='clear')for(let i=0;i<3;i++){draw(x+2+(i*6+offset)%14,33+(i*7+offset)%16,1,1,0xb8c9b8);}
        // Tiny conifer silhouettes use stacked integer spans entirely inside glass.
        for(let i=0;i<4;i++){
          const bx=x+2+i*4,tip=56+(i*7+offset)%7;
          for(let yy=tip;yy<70;yy++){
            const half=Math.min(3,Math.floor((yy-tip)*.38));const a=Math.max(x,bx-half),b=Math.min(x+w,bx+half+1);
            draw(a,yy,b-a,1,forest[i%2]);
          }
        }
        if(weather==='fog')for(let i=0;i<4;i++){
          const y=43+i*7,xx=x+(i%2);if(y>=53&&y<56)continue;draw(xx,y,w-(i%2),1,0xd4ded1,.6);
        }
        if(weather==='rain')for(let i=0;i<8;i++){
          const yy=31+(Math.floor(time/45)+i*7)%39,xx=x+(i*7+offset)%w;
          if(yy===52||yy>=53&&yy<56||yy===70)continue;draw(xx,yy,1,2,0xb5cddd,.76);
        }
        // Glass specular pixels remain delicate and keep the original frame untouched.
        draw(x+1,34,1,8,0xe0efc9,.16);draw(x+2,59,1,5,0xe0efc9,.15);
      }
    }
  }
}
