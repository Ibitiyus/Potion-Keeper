import type Phaser from 'phaser';
import type { Point, ShopLayout } from '../model.ts';
import { customerLooks } from '../art/customers.ts';
import type { CustomerLook, CustomerFacing } from '../art/customers.ts';
import { GuestRoutes } from './customer-route.ts';

export interface VisibleVisit { id: string; archetype: string; name: string; }
type Phase = 'enter' | 'approach' | 'waiting' | 'leaving';
interface Guest {
  id: string;
  who: CustomerLook;
  image: Phaser.GameObjects.Image;
  cue: Phaser.GameObjects.Text;
  phase: Phase;
  queueIndex: number;
  path: Point[];
  pathIndex: number;
  face: CustomerFacing;
  flip: boolean;
  remaining: number;
  travelled:number;
  waited:number;
  resolution?:string;
  phaseOffset:number;
}

const symbols: Record<string,string> = {sold:'✓',declined:'×',deferred:'…',expired:'…'};
const statusNames: Record<string,string> = {open:'ОТКРЫТО',closing:'ЗАКРЫВАЕМСЯ',closed:'ЗАКРЫТО'};

// NPCs have no solid player bodies: a queue cannot trap a keeper behind the counter.
export class ShopGuests {
  private readonly nav: GuestRoutes;
  private readonly guests = new Map<string,Guest>();
  private readonly signs: Phaser.GameObjects.Text[];
  private previousSign = '';
  private spawnDelay = 0;
  private front: ReadonlySet<string> = new Set();

  private readonly scene: Phaser.Scene;
  constructor(scene: Phaser.Scene, layout: ShopLayout) {
    this.scene = scene;
    this.nav=new GuestRoutes(layout);
    const counter=layout.objects.find(o=>o.kind==='counter')!, door=layout.objects.find(o=>o.kind==='door')!;
    this.signs = [{x:counter.x,y:counter.y-9,z:counter.y+1},{x:door.x,y:door.y-19,z:door.y+1}].map(p=>
      scene.add.text(p.x,p.y,'', {fontFamily:'Press Start 2P, monospace',fontSize:'8px',fontStyle:'normal',
        backgroundColor:'#393136',color:'#f5dfb4',padding:{x:3,y:2}}).setResolution(1).setOrigin(.5).setDepth(p.z));
  }

  updateSign(status: string, improved: boolean): void {
    const sig = `${status}-${improved}`;
    if (this.previousSign===sig) return;
    this.previousSign=sig;
    for (const sign of this.signs) {
      sign.setText(`${improved?'✦ ':''}${statusNames[status]??statusNames.closed}`)
        .setBackgroundColor(status==='open'?'#345140':status==='closing'?'#71492e':'#433339')
        .setColor(improved?'#fff0ae':'#fff0d6');
      sign.setScale(Math.min(1,76/Math.max(1,sign.width)));
    }
  }

  update(delta: number, time: number, visits: readonly VisibleVisit[], outcome: (id:string)=>string | undefined): ReadonlySet<string> {
    this.spawnDelay-=delta;
    const queue=visits.slice(0,6);
    for(const guest of this.guests.values()) {
      if(guest.phase==='leaving' || queue.some(v=>v.id===guest.id)) continue;
      guest.phase='leaving';
      guest.resolution=outcome(guest.id);
      guest.face='front';guest.flip=false;
      guest.cue.setText(symbols[guest.resolution??'']??'…').setVisible(true)
        .setBackgroundColor(guest.resolution==='sold'?'#d7e6a2':guest.resolution==='declined'?'#bd8a83':'#e5c597');
      this.setPath(guest,this.nav.entry,'leave');
      guest.remaining=720; // A resolved dialogue receives a short visual beat before departure.
    }
    for (const [i,v] of queue.entries()) {
      let guest=this.guests.get(v.id);
      if (!guest) {
        if(this.spawnDelay>0 || [...this.guests.values()].some(g=>
          Math.hypot(g.image.x-this.nav.entry.x,g.image.y-this.nav.entry.y)<28)) continue;
        const who=customerLooks.find(c=>c===v.archetype)??'mira';
        const image=this.scene.add.image(this.nav.entry.x,this.nav.entry.y,`guest-${who}-back-0`).setOrigin(.5,1);
        const cue=this.scene.add.text(image.x,image.y-37,'…',{
          fontFamily:'Press Start 2P, monospace',fontSize:'8px',fontStyle:'normal',color:'#312835',backgroundColor:'#f6dea6',padding:{x:3,y:0},
        }).setResolution(2).setOrigin(.5,1).setVisible(false);
        guest={id:v.id,who,image,cue,phase:'enter',queueIndex:i,path:[],pathIndex:0,face:'back',flip:false,remaining:300,travelled:0,waited:0,phaseOffset:(i*783+v.id.length*97)%3100};
        this.guests.set(v.id,guest);
        this.setPath(guest,this.nav.place(i),'arrival');
        this.spawnDelay=850;
      } else if (guest.queueIndex!==i && guest.phase!=='leaving') {
        const place=this.nav.place(i);
        // Keep the next customer off an occupied floor tile until its former guest steps away.
        if ([...this.guests.values()].some(other => other!==guest &&
          Math.hypot(other.image.x-place.x,other.image.y-place.y)<22)) continue;
        guest.queueIndex=i;
        guest.phase='approach'; guest.waited=0;guest.cue.setVisible(false);
        this.setPath(guest,this.nav.place(i),'advance');
      }
    }
    let readyId: string | undefined;
    for(const [id,g] of this.guests) {
      const wasMoving = g.pathIndex<g.path.length;
      let budget=delta*.083;
      if(g.remaining>0) {g.remaining=Math.max(0,g.remaining-delta);budget=0;}
      if(g.phase==='enter' && !g.remaining) g.phase='approach';
      // Spend the full frame budget even when crossing a grid node on low-refresh devices.
      while(budget>0 && g.pathIndex<g.path.length) {
        const point=g.path[g.pathIndex], dx=point.x-g.image.x, dy=point.y-g.image.y;
        const dist=Math.hypot(dx,dy), step=Math.min(budget,dist);
        if(dist>0) {
          g.image.setPosition(g.image.x+dx*step/dist,g.image.y+dy*step/dist);
          g.travelled+=step;
          g.face=Math.abs(dx)>Math.abs(dy)?'side':dy<0?'back':'front'; g.flip=g.face==='side' && dx<0;
        }
        budget-=step;
        if(step>=dist) g.pathIndex++;
      }
      if(g.pathIndex===g.path.length && !g.remaining) {
        if(g.phase==='leaving') {g.image.destroy();g.cue.destroy();this.guests.delete(id);continue;}
        if (Math.hypot(g.image.x-this.nav.place(g.queueIndex).x,g.image.y-this.nav.place(g.queueIndex).y)<1) {
          g.phase='waiting';
          g.waited+=delta;
          // Look towards the desk between brief independent glances around the room.
          const idle=(g.waited+g.phaseOffset)%4400;
          g.face=idle>3500?'front':idle>2700?'side':g.queueIndex===0?'back':'side';
          g.flip=g.face==='side' && (g.queueIndex!==0);
          g.cue.setText('!').setBackgroundColor('#f6dea6').setVisible(g.queueIndex===0);
          if(g.queueIndex===0) readyId=id;
        }
      }
      const cycle=[0,-1,-2,-1,0,1,2,1];
      const motion=wasMoving && g.phase!=='waiting' && !g.remaining;
      const idle=(g.waited+g.phaseOffset)%4400;
      const stride=motion?cycle[Math.floor(g.travelled/4)%cycle.length]:
        g.phase==='leaving'&&g.remaining>0?(g.resolution==='sold'?'happy':'blink'):
        g.phase==='waiting'&&idle>3750?'gesture':g.phase==='waiting'&&idle>3510?'blink':
        (time+g.phaseOffset)%1550>950?'idle':0;
      g.image.setTexture(`guest-${g.who}-${g.face}-${stride}`).setFlipX(g.flip).setDepth(Math.round(g.image.y));
      g.cue.setPosition(g.image.x,g.image.y-37).setDepth(Math.round(g.image.y)+1);
    }
    if(this.front.size!==(readyId?1:0) || (readyId && !this.front.has(readyId))) this.front=new Set(readyId?[readyId]:[]);
    return this.front;
  }

  private setPath(g: Guest, dest: Point, type:'arrival'|'advance'|'leave'): void {
    g.path=this.nav.journey(g.image,dest,type)??[]; g.pathIndex=0;
  }
}
