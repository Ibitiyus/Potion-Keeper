import Phaser from 'phaser';
import { AlchemyPanels } from '../../ui/alchemy/panels.ts';
import { starterSupplies } from '../alchemy/brewing.ts';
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
import type { Box, ShopObject } from '../model.ts';
import type { GameInterface } from '../../ui/interface.ts';

const roomWidth = shop.columns * TILE_SIZE;
const roomHeight = shop.rows * TILE_SIZE;

export class ShopScene extends Phaser.Scene {
  private keeper!: Phaser.Physics.Arcade.Sprite;
  private target?: ShopObject;
  private facing: Facing = 'south';
  private active = false;
  private readonly session = new ShopSession(message => this.ui.storageWarning(message));
  private readonly alchemyPanels = new AlchemyPanels(this.session, () => this.keeper);
  private readonly boxes = [...shop.walls, ...shop.objects.map(footprint)];
  private candidates: ShopObject[] = [];
  private illumination!: Lighting;
  private cat!: ShopCat;
  private guests!: ShopGuests;
  private improved!: ShopImprovements;
  private inspectedTrade?: ShopSession['trade'];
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
    this.ui.bindInventory(() => this.alchemyPanels.open('bag'));
    this.ui.ready();
  }

  override update(time: number, elapsed: number): void {
    const delta = Math.min(elapsed, 100);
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
    this.ui.updateStatus(clock.display, weatherNames[weather], this.session.gold, this.session.trade.status);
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

    const movement = this.active ? this.ui.movement : { x: 0, y: 0 };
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
        this.ui.openAlchemy(() => this.alchemyPanels.open('cauldron'));
        break;
      case 'exit':
      case 'trade':
        this.ui.openAlchemy(() => this.alchemyPanels.open('trade'));
        break;
      case 'book':
        this.ui.openAlchemy(() => this.alchemyPanels.open('grimoire'));
        break;
      case 'chest':
        this.ui.openAlchemy(() => this.alchemyPanels.open('chest'));
        break;
      case 'cat':
        this.cat.greet();
        this.ui.showNotice(target);
        break;
      case 'display':
        this.ui.openAlchemy(() => this.alchemyPanels.open('display'));
        break;
      case 'fire':
        this.ui.showNotice(target);
        break;
      case 'rest':
        this.ui.openAlchemy(() => this.alchemyPanels.open('day'));
        break;
      default:
        this.ui.openObject(target);
    }
  }
}
