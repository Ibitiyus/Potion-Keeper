import Phaser from 'phaser';
import { AlchemyPanels } from '../../ui/alchemy/panels.ts';
import { starterSupplies } from '../alchemy/brewing.ts';
import { progressionView,setTutorial } from '../alchemy/progression.ts';
import { ShopSession } from '../systems/session.ts';
import { WEATHER, weatherNames } from '../systems/clock.ts';
import type { Weather } from '../systems/clock.ts';
import { Lighting } from '../systems/lighting.ts';
import { ShopCat } from '../systems/cat.ts';
import { ShopImprovements } from '../art/shop-improvements.ts';
import { makeCustomers } from '../art/customers.ts';
import { ShopGuests } from '../systems/shop-guests.ts';
import { selectVisibleCustomers } from '../systems/trade.ts';
import { makeDetails } from '../art/shop-details.ts';
import { makeFurniture } from '../art/furniture.ts';
import { makeKeeper } from '../art/keeper.ts';
import type { Facing } from '../art/keeper.ts';
import { makeRoom } from '../art/room.ts';
import { shop } from '../layout.ts';
import { GAME_HEIGHT, GAME_WIDTH, INTERACTION_RANGE, PLAYER_SPEED, TILE_SIZE } from '../metrics.ts';
import { footprint, nearestInteractive } from '../model.ts';
import type { Box, Point, ShopObject } from '../model.ts';
import { canvasPoint, reachDistance, WalkRoutes } from '../input/walk-route.ts';
import { panelForAction, selectStation } from '../input/station-target.ts';
import { ShopAtmosphere } from '../systems/atmosphere.ts';
import type { GameInterface } from '../../ui/interface.ts';

const roomWidth = shop.columns * TILE_SIZE;
const roomHeight = shop.rows * TILE_SIZE;

export class ShopScene extends Phaser.Scene {
  private keeper!: Phaser.Physics.Arcade.Sprite;
  private target?: ShopObject;
  private facing: Facing = 'south';
  private active = false;
  private wasInShop = false;
  private readonly session = new ShopSession(message => this.ui.storageWarning(message));
  private readonly alchemyPanels = new AlchemyPanels(this.session, () => this.keeper);
  private readonly boxes = [...shop.walls, ...shop.objects.map(footprint)];
  private candidates: ShopObject[] = [];
  private readonly route = new WalkRoutes(roomWidth, roomHeight, this.boxes);
  private readonly stationImages = new Map<string,Phaser.GameObjects.Image>();
  private path:Point[]=[];
  private pendingStation?:ShopObject;
  private pathMarker?:Point;
  private gesture?:{id:number;x:number;y:number;revision:number};
  private lastInputRevision=-1;
  private routeLastStep?:Point;
  private routeStall=0;
  private routeRetries=0;
  private walkPaint!:Phaser.GameObjects.Graphics;
  private illumination!: Lighting;
  private atmosphere!: ShopAtmosphere;
  private hover?: ShopObject;
  private hoverPointer?:Point;
  private cat!: ShopCat;
  private guests!: ShopGuests;
  private improved!: ShopImprovements;
  private inspectedTrade?: ShopSession['trade'];
  private lastGoalAlchemy?: ShopSession['alchemy'];
  private lastGoalTrade?: ShopSession['trade'];
  private highlight!: Phaser.GameObjects.Graphics;
  private weatherOverride?: Weather;
  private debugFps?: (fps: number) => void;

  constructor(private readonly ui: GameInterface) {
    super('shop');
  }

  create(): void {
    makeRoom(this.textures, roomWidth, roomHeight);
    makeFurniture(this.textures);
    makeKeeper(this.textures);
    makeDetails(this.textures);
    makeCustomers(this.textures);
    this.guests = new ShopGuests(this, shop);
    this.improved = new ShopImprovements(this, shop);
    this.add.image(0, 0, 'room').setOrigin(0);
    this.illumination = new Lighting(this, roomWidth, roomHeight, shop.windows);
    this.atmosphere = new ShopAtmosphere(this, shop);
    const barriers = this.physics.add.staticGroup();
    const addBarrier = ({ x, y, width, height }: Box) => {
      const area = this.add.zone(x, y, width, height).setOrigin(0);
      barriers.add(area);
    };

    this.boxes.forEach(addBarrier);
    for (const prop of shop.objects) {
      this.stationImages.set(prop.id,this.add.image(prop.x, prop.y, prop.id==='desk'&&this.textures.exists('research-desk')?'research-desk':this.textures.exists(prop.id)?prop.id:prop.kind).setOrigin(0.5, 1).setDepth(prop.y));

    }

    this.keeper = this.physics.add.sprite(shop.spawn.x, shop.spawn.y, 'keeper-south-0')
      .setOrigin(0.5, 1)
      .setDepth(shop.spawn.y);
    this.keeper.setSize(14, 8).setOffset(this.keeper.width/2-7, this.keeper.height-9);
    this.physics.add.collider(this.keeper, barriers);
    this.cameras.main
      .setBounds(0, 0, roomWidth, roomHeight)
      .setScroll((roomWidth - GAME_WIDTH) / 2, (roomHeight - GAME_HEIGHT) / 2);

    const catImage=this.add.image(0, 0, 'cat-sleep').setOrigin(.5, 1);
    this.cat = new ShopCat(catImage, shop.catRoute);
    this.stationImages.set(this.cat.target.id,catImage);
    this.candidates = [...shop.objects, this.cat.target];
    this.highlight = this.add.graphics().setDepth(506);
    this.walkPaint=this.add.graphics().setDepth(4);
    this.bindWorldTaps();
    void this.restore();
    if (import.meta.env.DEV) {
      void import('../systems/debug.ts').then(({ mountDebug }) => {
        this.debugFps = mountDebug({
          hour: value => { this.session.clock.minute = value * 60; },
          weather: value => { this.weatherOverride = WEATHER.find(weather => weather === value); },
          collision: () => {
            this.physics.world.drawDebug = !this.physics.world.drawDebug;
            const graphic = this.physics.world.debugGraphic ?? this.physics.world.createDebugGraphic();
            graphic.setVisible(this.physics.world.drawDebug);
          },
          spawn: () => this.keeper.body?.reset(shop.spawn.x, shop.spawn.y),
          save: () => { void this.session.save(this.keeper); },
          supplies: () => {
            const previous = this.session.alchemy;
            const chest = starterSupplies(previous.chest);
            if (!chest) this.ui.storageWarning('В сундуке недостаточно места.');
            else void this.session.commitAlchemy(previous, { ...previous, chest }, this.keeper)
              .then(saved => { if (saved) this.ui.storageWarning('Запасы ингредиентов пополнены в сундуке.'); });
          },
          reset: () => {
            if (window.confirm('Удалить локальное сохранение лавки?')) {
              void this.session.reset().then(done => { if (done) window.location.reload(); });
            }
          },
        });
      });
    }
  }

  private async restore(): Promise<void> {
    const position = await this.session.restore();
    if (position && position.x > 54 && position.x < roomWidth - 54
      && position.y > 105 && position.y < roomHeight - 33
      && !this.boxes.some(b => position.x + 7 > b.x && position.x - 7 < b.x + b.width
        && position.y > b.y && position.y - 9 < b.y + b.height)) {
      this.keeper.body?.reset(position.x, position.y);
    }
    const audio = this.session.audio;
    this.ui.bindAudio(() => {
      try { audio.unlock(); } catch { /* The shop is playable without audio. */ }
    }, value => { audio.volume = value; void this.session.save(this.keeper); }, audio.volume);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        audio.update(0, false, 'clear', false, 0);
        if (this.ui.inShop) void this.session.save(this.keeper);
      }
    });
    this.ui.bindInventory(() => this.alchemyPanels.open('bag'));
    this.ui.bindGoal(() => this.goToGoal(), () => {void this.tutorialChoice('skip')}, () => {void this.tutorialChoice('repeat')},()=>{void this.tutorialChoice('advance')});
    this.ui.ready(Boolean(position));
  }

  override update(time: number, elapsed: number): void {
    const delta = Math.min(elapsed, 100);
    if(this.wasInShop!==this.ui.inShop)void this.session.save(this.keeper);
    this.wasInShop=this.ui.inShop;
    const { audio, clock } = this.session;
    const weather = this.weatherOverride ?? clock.weather;
    const previousDay = clock.day;
    const trade = this.session.trade;
    if(this.inspectedTrade!==trade) {
      this.inspectedTrade=trade;
      this.guests.updateSign(trade.status, trade.upgrades.includes('sign'));
      this.improved.update(trade.upgrades,trade.display);
    }
    if (this.ui.active) {
      this.session.update(delta, this.keeper);
      this.cat.update(delta, time);
      this.session.readyCustomerIds = this.guests.update(delta, time,
        selectVisibleCustomers(trade, clock.day, clock.minute),
        id => trade.orders.find(order => order.id === id)?.status);
      if (clock.day !== previousDay) void this.session.save(this.keeper);
    }
    this.illumination.update(time, clock.minute, weather);
    this.atmosphere.update(time,clock.minute,weather,this.ui.inShop);
    this.ui.updateStatus(clock.display, weatherNames[weather], this.session.gold, this.session.trade.status);
    if(this.lastGoalAlchemy!==this.session.alchemy||this.lastGoalTrade!==this.session.trade){
      this.lastGoalAlchemy=this.session.alchemy;this.lastGoalTrade=this.session.trade;
      const view=progressionView(this.session.alchemy,this.session.trade);
      this.ui.updateGoal(view.stageLabel,view.goal.title,view.goal.description,!view.tutorial.skipped&&!view.tutorial.completed,view.tutorial.reviewing===true);
    }
    this.debugFps?.(this.game.loop.actualFps);

    const camera = this.cameras.main;
    const zoom = this.ui.worldZoom;
    if (camera.zoom !== zoom) {
      camera.setZoom(zoom);
      if (this.ui.inShop) camera.centerOn(this.keeper.x, this.keeper.y);
    }
    if (this.active !== this.ui.active) {
      this.active = this.ui.active;
      if (this.active) {
        camera.startFollow(this.keeper, true, .13, .13, 0, 20);
      } else {
        camera.stopFollow();
      }
    }

    if(this.lastInputRevision!==this.ui.inputRevision || !this.active || !this.ui.tapMoveEnabled){
      this.lastInputRevision=this.ui.inputRevision;
      this.cancelWalk();
    }
    const manual = this.active ? this.ui.movement : {x:0,y:0};
    const action=this.ui.consumeAction()&&this.active;
    if(manual.x||manual.y||action||this.ui.manualInputEngaged) this.cancelWalk();
    const movement = this.active && !action && !manual.x && !manual.y
      ? this.followRoute(delta) : manual;
    this.keeper.setVelocity(movement.x * PLAYER_SPEED, movement.y * PLAYER_SPEED);
    this.keeper.setDepth(Math.round(this.keeper.y));
    const moving = movement.x !== 0 || movement.y !== 0;
    if (moving) {
      this.facing = Math.abs(movement.x) > Math.abs(movement.y)
        ? (movement.x > 0 ? 'east' : 'west')
        : (movement.y > 0 ? 'south' : 'north');
    }
    const step = moving ? [0,-1,-2,-1,0,1,2,1][Math.floor(time/83)%8] : (this.active && time%4200>3920?'blink':this.active&&time%1750>1160?'idle':0);
    audio.update(time, this.active, weather, Boolean((this.keeper.body as Phaser.Physics.Arcade.Body | null)?.speed && moving),
      Math.max(0, 1 - Math.hypot(this.keeper.x - 574, this.keeper.y - 110) / 235));
    const texture = this.facing === 'west' ? 'east' : this.facing;
    const frame=`keeper-${texture}-${step}`;
    this.keeper.setTexture(this.textures.exists(frame)?frame:`keeper-${texture}-${moving?0:'idle'}`).setFlipX(this.facing === 'west');

    const target = this.active ? nearestInteractive(this.keeper, this.candidates, INTERACTION_RANGE) : undefined;
    this.highlight.clear();
    if(this.active&&this.hoverPointer){
      const q=this.cameras.main.getWorldPoint(this.hoverPointer.x,this.hoverPointer.y);
      this.hover=this.stationAt(q,2);
    }else this.hover=undefined;
    this.drawFocus(this.pendingStation??this.hover??target,time);
    if (target !== this.target) {
      this.target = target;
      this.ui.setTarget(target);
    }
    if (action) this.interact(target);
    this.drawRoute(time);
  }

  private cancelWalk():void {
    this.path=[];this.pendingStation=undefined;this.pathMarker=undefined;
    this.gesture=undefined;this.routeLastStep=undefined;this.routeStall=0;this.routeRetries=0;
  }
  private bindWorldTaps():void {
    const canvas=this.game.canvas;
    const down=(event:PointerEvent)=>{
      if(event.button!==0||!this.ui.active||!this.ui.tapMoveEnabled||this.ui.manualInputEngaged||this.gesture) return;
      this.gesture={id:event.pointerId,x:event.clientX,y:event.clientY,revision:this.ui.inputRevision};
      if(event.cancelable) event.preventDefault();
      try{canvas.setPointerCapture(event.pointerId);}catch{/* release outside cancels naturally */}
    };
    const up=(event:PointerEvent)=>{
      const tap=this.gesture;
      if(tap?.id!==event.pointerId) return;
      this.gesture=undefined;
      if(!this.ui.active||!this.ui.tapMoveEnabled||tap.revision!==this.ui.inputRevision||this.ui.manualInputEngaged||
        Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>14) return;
      const rect=canvas.getBoundingClientRect();
      const p=canvasPoint({x:event.clientX,y:event.clientY},{x:rect.x,y:rect.y,width:rect.width,height:rect.height},GAME_WIDTH,GAME_HEIGHT);
      if(!p) return;
      const padding=event.pointerType==='touch'?Math.min(12,9*GAME_WIDTH/rect.width/this.cameras.main.zoom):3;
      this.tapWorld(this.cameras.main.getWorldPoint(p.x,p.y),padding);
      if(event.cancelable) event.preventDefault();
    };
    const cancel=(e:PointerEvent)=>{if(this.gesture?.id===e.pointerId)this.gesture=undefined;};
    const move=(event:PointerEvent)=>{
      if(event.pointerType!=='mouse'){this.hoverPointer=undefined;return;}
      const r=canvas.getBoundingClientRect();
      this.hoverPointer=canvasPoint({x:event.clientX,y:event.clientY},{x:r.x,y:r.y,width:r.width,height:r.height},GAME_WIDTH,GAME_HEIGHT)??undefined;
    };
    const leave=()=>{this.hoverPointer=undefined;};
    canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerleave',leave);
    canvas.addEventListener('pointerdown',down);
    canvas.addEventListener('pointerup',up);
    canvas.addEventListener('pointercancel',cancel);
    canvas.addEventListener('lostpointercapture',cancel);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      canvas.removeEventListener('pointermove',move);
      canvas.removeEventListener('pointerleave',leave);
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);
      canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('lostpointercapture',cancel);
    });
  }

  private stationAt(p:Point,padding=3):ShopObject|undefined {
    return selectStation(p,this.candidates.map(object=>{
      const image=this.stationImages.get(object.id);
      const bounds=image?.getBounds()??{x:object.x-object.width/2,y:object.y-object.height-4,width:object.width,height:object.height+4};
      return {object,bounds,depth:image?.depth??object.y};
    }),padding);
  }

  private tapWorld(point:Point,padding:number):void {
    this.cancelWalk();
    const station=this.stationAt(point,padding);
    if(station&&reachDistance(this.keeper,station)<=(station.radius??INTERACTION_RANGE)){
      this.keeper.setVelocity(0);this.interact(station);return;
    }
    const path=this.route.find(this.keeper,point,station);
    if(!path) return;
    this.path=path;this.pendingStation=station;this.pathMarker=path.at(-1)??point;
  }
  private followRoute(delta:number):Point {
    const zero={x:0,y:0};
    if(!this.path.length&&!this.pendingStation) return zero;
    if(this.pendingStation && reachDistance(this.keeper,this.pendingStation)<=(this.pendingStation.radius??INTERACTION_RANGE)-2){
      const target=this.pendingStation;
      this.cancelWalk();this.interact(target);return zero;
    }
    while(this.path.length&&Math.hypot(this.keeper.x-this.path[0].x,this.keeper.y-this.path[0].y)<1.9) this.path.shift();
    if(!this.path.length){
      if(this.pendingStation&&this.routeRetries++<2){
        const obj=this.pendingStation;
        this.path=this.route.find(this.keeper,obj,obj)??[];
        this.pathMarker=this.path.at(-1);
      }
      if(!this.path.length){this.cancelWalk();return zero;}
    }
    // Guard against unexpected obstruction and physics rounding; don't push forever.
    const current={x:this.keeper.x,y:this.keeper.y};
    if(this.routeLastStep&&Phaser.Math.Distance.BetweenPoints(this.routeLastStep,current)<.2) this.routeStall+=delta;
    else this.routeStall=0;
    this.routeLastStep=current;
    if(this.routeStall>480){this.cancelWalk();return zero;}
    const next=this.path[0];
    const dx=next.x-current.x,dy=next.y-current.y,dist=Math.hypot(dx,dy);
    if(!dist) return zero;
    const scale=Math.min(1,dist/(PLAYER_SPEED*Math.max(delta,17)/1000));
    return {x:dx/dist*scale,y:dy/dist*scale};
  }

  private drawRoute(time:number):void {
    this.walkPaint.clear();
    if(!this.pathMarker||!this.active)return;
    const {x,y}=this.pathMarker;
    const pulse=1+Math.sin(time/140)*1.2;
    this.walkPaint.lineStyle(1,0xf5c990,.84);
    this.walkPaint.strokeEllipse(x,y-2,14+pulse,6+pulse);
    this.walkPaint.fillStyle(0xf5c990,.9);
    this.walkPaint.fillRect(Math.floor(x)-1,Math.floor(y)-2,3,2);
  }

  private drawFocus(target:ShopObject|undefined,time:number):void {
    if(!target||!this.active)return;
    const b=footprint(target),g=this.highlight;
    const color=target===this.pendingStation?0x9de2bb:0xf5d18a;
    const a=target===this.hover&&target!==this.target? .65 : .95;
    const x=Math.round(b.x-3),y=Math.round(b.y+b.height-6),w=Math.round(b.width+6),h=10;
    g.fillStyle(0x171d1f,.75);g.fillRect(x-1,y-1,8,3);g.fillRect(x+w-7,y-1,8,3);g.fillRect(x-1,y+h-1,8,3);g.fillRect(x+w-7,y+h-1,8,3);
    g.fillStyle(color,a);
    for(const [xx,yy,sx,sy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){
      g.fillRect(sx>0?xx:xx-6,yy,7,1);g.fillRect(xx,sy>0?yy:yy-4,1,5);
    }
    const sprite=this.stationImages.get(target.id)?.getBounds();
    if(sprite){
      const px=Math.round(target.x),py=Math.round(sprite.y-7-Math.sin(time/300)*2);
      g.fillStyle(0x1b2527,.94);g.fillRect(px-6,py-5,13,9);g.fillRect(px-4,py-7,9,13);
      g.fillStyle(color,1);g.fillRect(px-1,py-4,3,7);g.fillRect(px-3,py-2,7,3);g.fillRect(px,py+5,1,2);
    }
  }

  private async tutorialChoice(choice:'skip'|'repeat'|'advance'):Promise<void>{
    const prev=this.session.alchemy,next=setTutorial(prev,choice);
    if(next!==prev)await this.session.commitAlchemy(prev,next,this.keeper);
  }

  private goToGoal():void{
    const view=progressionView(this.session.alchemy,this.session.trade);
    const step=view.tutorial.step;
    const lesson=!view.tutorial.skipped&&!view.tutorial.completed;
    const action:ShopObject['action']=lesson?(step==='gather'?'chest':step==='brew'?'alchemy':step==='grimoire'?'book':'trade'):view.goal.id==='first-sale'?'trade':view.goal.id==='healing'||view.goal.id==='mastery'?'alchemy':'research';
    const target=this.candidates.find(o=>o.action===action);if(!target)return;
    this.cancelWalk();
    if(reachDistance(this.keeper,target)<=(target.radius??INTERACTION_RANGE)){this.interact(target);return;}
    const path=this.route.find(this.keeper,target,target);if(path){this.path=path;this.pendingStation=target;this.pathMarker=path.at(-1)??target;}
  }

  private interact(target?: ShopObject): void {
    if (!target?.action) { this.ui.showNotice(target); return; }
    this.session.objects[target.id] = (this.session.objects[target.id] ?? 0) + 1;
    this.session.audio.effect();
    const panel=panelForAction(target.action);
    if(panel){ this.ui.openAlchemy(()=>this.alchemyPanels.open(panel));return; }
    if(target.action==='cat'){this.cat.greet();this.ui.showNotice(target);return;}
    if(target.action==='fire'){this.ui.showNotice(target);return;}
    this.ui.openObject(target);
  }
}
