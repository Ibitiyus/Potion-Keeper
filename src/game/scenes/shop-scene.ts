import Phaser from 'phaser';
import { makeFurniture } from '../art/furniture.ts';
import { makeKeeper } from '../art/keeper.ts';
import type { Facing } from '../art/keeper.ts';
import { makeRoom } from '../art/room.ts';
import { shop } from '../layout.ts';
import { GAME_HEIGHT, GAME_WIDTH, INTERACTION_RANGE, PLAYER_SPEED, TILE_SIZE } from '../metrics.ts';
import { nearestInteractive } from '../model.ts';
import type { Box, ShopObject } from '../model.ts';
import type { GameInterface } from '../../ui/interface.ts';

const roomWidth = shop.columns * TILE_SIZE;
const roomHeight = shop.rows * TILE_SIZE;

export class ShopScene extends Phaser.Scene {
  private keeper!: Phaser.Physics.Arcade.Sprite;
  private target?: ShopObject;
  private facing: Facing = 'south';
  private active = false;
  private motes: Phaser.GameObjects.Rectangle[] = [];

  constructor(private readonly ui: GameInterface) {
    super('shop');
  }

  create(): void {
    makeRoom(this.textures, roomWidth, roomHeight);
    makeFurniture(this.textures);
    makeKeeper(this.textures);
    this.add.image(0, 0, 'room').setOrigin(0);
    const barriers = this.physics.add.staticGroup();
    const addBarrier = ({ x, y, width, height }: Box) => {
      const area = this.add.zone(x, y, width, height).setOrigin(0);
      barriers.add(area);
    };

    shop.walls.forEach(addBarrier);
    for (const prop of shop.objects) {
      this.add.image(prop.x, prop.y, prop.kind).setOrigin(0.5, 1).setDepth(prop.y);
      addBarrier({ ...prop, x: prop.x - prop.width / 2, y: prop.y - prop.height });
    }

    this.keeper = this.physics.add.sprite(shop.spawn.x, shop.spawn.y, 'keeper-south-0')
      .setOrigin(0.5, 1)
      .setDepth(shop.spawn.y);
    this.keeper.setSize(14, 8).setOffset(8, 27);
    this.physics.add.collider(this.keeper, barriers);
    this.cameras.main
      .setBounds(0, 0, roomWidth, roomHeight)
      .setScroll((roomWidth - GAME_WIDTH) / 2, (roomHeight - GAME_HEIGHT) / 2);

    for (let i = 0; i < 16; i++) {
      this.motes.push(this.add.rectangle(0, 0, i % 4 === 0 ? 2 : 1, 1, 0xf3bd74).setDepth(400));
    }
    this.ui.ready();
  }

  override update(time: number): void {
    this.motes.forEach((mote, index) => {
      mote.setPosition(
        160 + ((index * 67) % 500) + Math.round(Math.sin(time * 0.0007 + index) * 12),
        88 + ((index * 41) % 240) + Math.round(Math.cos(time * 0.0005 + index) * 11),
      ).setAlpha(0.25 + 0.18 * Math.sin(time * 0.002 + index));
    });

    if (this.active !== this.ui.active) {
      this.active = this.ui.active;
      if (this.active) {
        this.cameras.main.startFollow(this.keeper, true, 0.12, 0.12, 0, 34);
      } else {
        this.cameras.main.stopFollow();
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
    const step = moving ? (Math.floor(time / 110) % 2 === 0 ? -1 : 1) : 0;
    const texture = this.facing === 'west' ? 'east' : this.facing;
    this.keeper.setTexture(`keeper-${texture}-${step}`).setFlipX(this.facing === 'west');

    const target = this.active ? nearestInteractive(this.keeper, shop.objects, INTERACTION_RANGE) : undefined;
    if (target !== this.target) {
      this.target = target;
      this.ui.setTarget(target);
    }
    if (this.ui.consumeAction() && this.active) this.ui.showNotice(target);
  }
}
