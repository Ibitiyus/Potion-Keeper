import type Phaser from 'phaser';
import type { ShopLayout } from '../model.ts';
import type { Weather } from './clock.ts';
import { shadeAt } from './clock.ts';

// Deterministic, bounded details. A single graphics layer is reused each tick;
// no emitter objects accumulate and none of these particles affect simulation.
const rand = (n:number) => ((Math.imul(n+13, 9301)^Math.imul(n+71,49297))>>>0)%997/997;

export class ShopAtmosphere {
  private readonly daylight: Phaser.GameObjects.Graphics;
  private readonly effects: Phaser.GameObjects.Graphics;
  private readonly windows:readonly number[];
  private lastFrame=-Infinity;
  private lastMinute=-Infinity;
  private lastWeather?:Weather;
  private readonly reduceMotion=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(scene:Phaser.Scene,layout:ShopLayout){
    this.windows=layout.windows;
    this.daylight=scene.add.graphics().setDepth(1);
    this.effects=scene.add.graphics().setDepth(504);
  }
  update(time:number,minute:number,weather:Weather,playing:boolean):void {
    // Coarse cosmetic animation is intentionally limited to 24 fps on mobile.
    if(time-this.lastFrame<42)return;
    this.lastFrame=time;
    const t=this.reduceMotion?0:time;
    if(Math.abs(minute-this.lastMinute)>3||this.lastWeather!==weather){
      this.lastMinute=minute;this.lastWeather=weather;this.paintDaylight(minute,weather);
    }
    const g=this.effects;g.clear();
    const dim=shadeAt(minute);
    // Bright points on the simmering liquid, in sync with the cauldron artwork.
    const cx=522,cy=130;
    for(let i=0;i<6;i++){
      const p=((t+370*i)%1830)/1830,x=Math.round(cx-17+rand(i+24)*34+Math.sin(p*7+i)*2),y=Math.round(cy-2-p*22);
      if(p<.19){
        g.fillStyle(0xd0e5b3,.9);g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,1);
      }else if(p<.82){
        const a=(1-p)*.67;g.fillStyle(0xbde2b5,a);g.fillRect(x,y,2,1);g.fillRect(x+1,y-1,1,1);
      }
    }
    // Tiny fire tongues and embers. Shapes are stepped rather than smooth vectors.
    for(let i=0;i<3;i++){
      const x=568+i*6,phase=Math.floor((t+i*90)/110)%4,h=3+[2,5,3,4][phase];
      g.fillStyle(0xffbf6b,.68);g.fillRect(x,yFire(i)+2,3,h);
      g.fillStyle(0xffe6a1,.87);g.fillRect(x+1,yFire(i),1,h+1);
    }
    for(let i=0;i<8;i++){
      const p=((t+i*323)%2800)/2800,x=Math.round(574+(rand(i+30)-.5)*22+Math.sin(p*5+i)*6),y=Math.round(98-p*37);
      if(p>.85)continue;g.fillStyle(i%2?0xffbe76:0xef9360,(1-p)*(.45+dim*.42));g.fillRect(x,y,i%3===0?2:1,1);
    }
    // Two candles around the actual workstations. Soft glow is supplied by Lighting.
    for(const [x,y,off] of [[148,195,0],[394,105,173]]){
      const phase=Math.floor((t+off)/170)%3;
      g.fillStyle(0xffd69a,.8);g.fillRect(x,y-1-phase,2,3+phase);
      g.fillStyle(0xffffd6,1);g.fillRect(x+1,y-1,1,2);
    }
    // Dust glints drift only in shafts of daylight, sparse and nearly weightless.
    if(weather!=='rain'&&minute>390&&minute<1200){
      for(let i=0;i<20;i++){
        const win=this.windows[i%this.windows.length],p=((t*.014+rand(i+48)*140)%140),x=Math.round(win+13+p*.40+Math.sin(p*.05+i)*7),y=Math.round(91+p);
        const a=(.15+.30*Math.sin((p/140)*Math.PI))* (weather==='fog'?.78:1);
        g.fillStyle(0xe4d6a8,a);g.fillRect(x,y,1+(i%7===0?1:0),1);
      }
    }
    if(!playing&&weather==='fog'){
      // A few very faint slow motes remain in the title scene, never block UI.
      for(let i=0;i<8;i++){
        const x=Math.round(100+rand(i+77)*550+Math.sin(t/1600+i)*16),y=Math.round(120+rand(i+91)*180);
        g.fillStyle(0x9ec3ad,.18);g.fillRect(x,y,1,1);
      }
    }
  }
  private paintDaylight(minute:number,weather:Weather):void {
    const g=this.daylight;g.clear();
    const day=Math.max(0,Math.sin((minute-360)/900*Math.PI));
    if(day<=0)return;
    const strength=day*(weather==='clear'?.12:weather==='fog'?.055:.025);
    const shift=24+Math.round((minute-480)/20);
    for(const x of this.windows){
      const color=weather==='clear'?0xf6daab:0xb1cfbd;
      const cast=(left:number,right:number,length:number,alpha:number)=>{
        g.fillStyle(color,alpha);
        g.fillPoints([{x:left,y:84},{x:right,y:84},{x:right+shift+length*.22,y:84+length},{x:left+shift+length*.10,y:84+length}],true);
      };
      cast(x+8,x+22,154,strength*.46);cast(x+28,x+43,154,strength*.46);
      cast(x+9,x+22,105,strength*.60);cast(x+29,x+42,105,strength*.60);
      cast(x+10,x+20,72,strength*.76);cast(x+30,x+40,72,strength*.76);
    }
  }
}
function yFire(i:number):number {return 93-(i===1?4:1);}
