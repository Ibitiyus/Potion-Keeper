import { guide, task } from '../../ui/guide.ts';
import { approach } from '../systems/approach.ts';
import Phaser from 'phaser';
import { AlchemyPanels } from '../../ui/alchemy/panels.ts';
import { starterSupplies } from '../alchemy/brewing.ts';
import { ShopSession } from '../systems/session.ts';
import { WEATHER, weatherNames } from '../systems/clock.ts';
import type { Weather } from '../systems/clock.ts';
import { Lighting } from '../systems/lighting.ts';
import { ShopCat } from '../systems/cat.ts';
import { makeDetails } from '../art/shop-details.ts';
import { makeFurniture } from '../art/furniture.ts';
import { makeKeeper } from '../art/keeper.ts';
import type { Facing } from '../art/keeper.ts';
import { makeRoom } from '../art/room.ts';
import { shop } from '../layout.ts';
import { GAME_HEIGHT, GAME_WIDTH, INTERACTION_RANGE, PLAYER_SPEED, TILE_SIZE } from '../metrics.ts';
import { footprint, nearestInteractive } from '../model.ts';
import type { Box, ShopObject } from '../model.ts';
import type { GameInterface } from '../../ui/interface.ts';

const roomWidth = shop.columns * TILE_SIZE;
const roomHeight = shop.rows * TILE_SIZE;

export class ShopScene extends Phaser.Scene {
  private keeper!: Phaser.Physics.Arcade.Sprite;
  private target?: ShopObject;
  private facing: Facing = 'south';
  private path: {x:number;y:number}[] = [];
  private goal?: ShopObject;
  private lesson?: ReturnType<typeof guide>;
  private active = false;
  private readonly session = new ShopSession(message => this.ui.storageWarning(message));
  private readonly alchemyPanels = new AlchemyPanels(this.session, () => this.keeper);
  private readonly boxes = [...shop.walls, ...shop.objects.map(footprint)];
  private candidates: ShopObject[] = [];
  private illumination!: Lighting;
  private cat!: ShopCat;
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
    this.add.image(0, 0, 'room').setOrigin(0);
    this.illumination = new Lighting(this, roomWidth, roomHeight, shop.windows);
    const barriers = this.physics.add.staticGroup();
    const addBarrier = ({ x, y, width, height }: Box) => {
      const area = this.add.zone(x, y, width, height).setOrigin(0);
      barriers.add(area);
    };

    this.boxes.forEach(addBarrier);
    for (const prop of shop.objects) {
      this.add.image(prop.x, prop.y, prop.kind).setOrigin(0.5, 1).setDepth(prop.y);

    }

    this.keeper = this.physics.add.sprite(shop.spawn.x, shop.spawn.y, 'keeper-south-0')
      .setOrigin(0.5, 1)
      .setDepth(shop.spawn.y);
    this.keeper.setSize(14, 8).setOffset(8, 27);
    this.physics.add.collider(this.keeper, barriers);
    this.cameras.main
      .setBounds(0, 0, roomWidth, roomHeight)
      .setScroll((roomWidth - GAME_WIDTH) / 2, (roomHeight - GAME_HEIGHT) / 2);

    this.cat = new ShopCat(this.add.image(0, 0, 'cat-sleep').setOrigin(.5, 1), shop.catRoute);
    this.candidates = [...shop.objects, this.cat.target];
    this.highlight = this.add.graphics().setDepth(3);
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
      if (document.hidden) audio.update(0, false, 'clear', false, 0);
    });
    document.querySelector<HTMLButtonElement>('#hud-book')!.onclick=()=>this.ui.openAlchemy(()=>{task('book');this.alchemyPanels.open('grimoire');});
    document.querySelector<HTMLButtonElement>('#hud-shop')!.onclick=()=>this.ui.openAlchemy(()=>this.alchemyPanels.open('market'));
    this.ui.bindInventory(() => this.alchemyPanels.open('bag'));
    this.lesson=guide(action=>{
      this.goal=this.candidates.find(o=>o.action===action);
      if(this.goal)this.path=approach(this.keeper,this.goal,this.boxes,roomWidth,roomHeight);
    }, Boolean(position));
    this.ui.ready();
  }

  override update(time: number, elapsed: number): void {
    const delta = Math.min(elapsed, 100);
    const { audio, clock } = this.session;
    const weather = this.weatherOverride ?? clock.weather;
    const previousDay = clock.day;
    if (this.ui.active) {
      this.session.update(delta, this.keeper);
      this.cat.update(delta, time);
      if (clock.day !== previousDay) void this.session.save(this.keeper);
    }
    this.illumination.update(time, clock.minute, weather);
    this.ui.updateStatus(clock.display, weatherNames[weather], this.session.gold);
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

    let movement = this.active ? this.ui.movement : { x: 0, y: 0 };
    if(movement.x||movement.y||!this.active){this.goal=undefined;this.path=[];}
    if(this.goal && this.active){
      const p=this.path[0];
      if(!p){const g=this.goal;this.goal=undefined;if(nearestInteractive(this.keeper,[g],INTERACTION_RANGE))this.interact(g);}
      else {const dx=p.x-this.keeper.x,dy=p.y-this.keeper.y,d=Math.hypot(dx,dy);
        if(d<2)this.path.shift();else {const scale=Math.max(d,PLAYER_SPEED*delta/1000);movement={x:dx/scale,y:dy/scale};}}
    }
    this.keeper.setVelocity(movement.x * PLAYER_SPEED, movement.y * PLAYER_SPEED);
    this.keeper.setDepth(Math.round(this.keeper.y));
    const moving = movement.x !== 0 || movement.y !== 0;
    if (moving) {
      this.facing = Math.abs(movement.x) > Math.abs(movement.y)
        ? (movement.x > 0 ? 'east' : 'west')
        : (movement.y > 0 ? 'south' : 'north');
    }
    const step = moving ? [0, -1, 0, 1][Math.floor(time / 100) % 4] : (this.active && time % 1750 > 1160 ? 'idle' : 0);
    audio.update(time, this.active, weather, Boolean((this.keeper.body as Phaser.Physics.Arcade.Body | null)?.speed && moving),
      Math.max(0, 1 - Math.hypot(this.keeper.x - 574, this.keeper.y - 110) / 235));
    const texture = this.facing === 'west' ? 'east' : this.facing;
    this.keeper.setTexture(`keeper-${texture}-${step}`).setFlipX(this.facing === 'west');

    const target = this.active ? nearestInteractive(this.keeper, this.candidates, INTERACTION_RANGE) : undefined;
    this.highlight.clear();
    const lessonTarget=this.candidates.find(o=>o.action && o.action===this.lesson?.());
    if(lessonTarget)this.highlight.lineStyle(2,0xe8c48a,.8).strokeEllipse(lessonTarget.x,lessonTarget.y-4,lessonTarget.width+16,16);
    if (target) {
      const box = footprint(target);
      this.highlight.lineStyle(1, 0xe8c48a, .66 + Math.sin(time / 240) * .17);
      this.highlight.strokeEllipse(target.x, box.y + box.height * .65, box.width + 12, box.height + 8);
    }
    if (target !== this.target) {
      this.target = target;
      this.ui.setTarget(target);
    }
    if (this.ui.consumeAction() && this.active) this.interact(target);
  }

  private interact(target?: ShopObject): void {
    if (!target?.action) {
      this.ui.showNotice(target);
      return;
    }
    this.session.objects[target.id] = (this.session.objects[target.id] ?? 0) + 1;
    this.session.audio.effect();
    switch (target.action) {
      case 'alchemy':
        task('cauldron');
        this.ui.openAlchemy(() => this.alchemyPanels.open('cauldron'));
        break;
      case 'display':
      case 'trade':
        this.ui.openAlchemy(() => this.alchemyPanels.open('market'));
        break;
      case 'book':
        task('book');
        this.ui.openAlchemy(() => this.alchemyPanels.open('grimoire'));
        break;
      case 'chest':
        this.ui.openAlchemy(() => this.alchemyPanels.open('chest'));
        break;
      case 'cat':
        this.cat.greet();
        this.ui.showNotice(target);
        break;
      case 'fire':
        this.ui.showNotice(target);
        break;
      case 'rest':
        this.ui.openObject(target, () => {
          this.session.clock.rest();
          void this.session.save(this.keeper);
        });
        break;
      default:
        this.ui.openObject(target);
    }
  }
}
