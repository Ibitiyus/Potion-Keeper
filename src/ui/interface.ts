import { Joystick } from '../game/input/joystick.ts';
import { Keyboard } from '../game/input/keyboard.ts';
import { limitVector } from '../game/model.ts';
import type { ShopObject } from '../game/model.ts';

function element<T extends HTMLElement>(id: string): T {
  const match = document.getElementById(id);
  if (!match) throw new Error(`Отсутствует элемент интерфейса #${id}`);
  return match as T;
}

export class GameInterface {
  private readonly title = element('title-screen');
  private readonly hud = element('hud');
  private readonly start = element<HTMLButtonElement>('start');
  private readonly actionButton = element<HTMLButtonElement>('interact');
  private readonly targetText = element('target');
  private readonly notice = element('notice');
  private readonly noticeTitle = element('notice-title');
  private readonly noticeText = element('notice-text');
  private readonly rotate = element('rotate-screen');
  private readonly game = element('game-layout');
  private readonly orientation = window.matchMedia('(orientation: portrait) and (any-pointer: coarse)');
  private readonly keyboard = new Keyboard(window);
  private readonly joystick = new Joystick(element('joystick'), element('stick'));
  private requestedAction = false;
  private noticeTimer: number | undefined;
  private playing = false;

  constructor() {
    this.start.addEventListener('click', () => this.setPlaying(true));
    element('back').addEventListener('click', () => this.setPlaying(false));
    // A second touch can release here without generating a compatibility click.
    this.actionButton.addEventListener('pointerup', (event) => {
      if (event.button === 0) this.requestedAction = true;
    });
    this.actionButton.addEventListener('click', (event) => {
      if (event.detail === 0) this.requestedAction = true;
    });
    window.addEventListener('blur', this.resetInput);
    document.addEventListener('visibilitychange', this.resetInput);
    this.orientation.addEventListener('change', this.updateOrientation);
    this.updateOrientation();
  }

  get active(): boolean {
    return this.playing && !this.orientation.matches && !document.hidden;
  }

  get movement() {
    const keyboard = this.keyboard.movement;
    const touch = this.joystick.movement;
    return limitVector(keyboard.x + touch.x, keyboard.y + touch.y);
  }

  ready(): void {
    this.start.disabled = false;
  }

  consumeAction(): boolean {
    const keyAction = this.keyboard.usedAction();
    const action = this.requestedAction || keyAction;
    this.requestedAction = false;
    return action;
  }

  setTarget(target?: ShopObject): void {
    this.targetText.textContent = target?.label ?? 'Осмотреть';
    this.actionButton.classList.toggle('is-ready', Boolean(target));
  }

  showNotice(target?: ShopObject): void {
    window.clearTimeout(this.noticeTimer);
    this.noticeTitle.textContent = target?.label ?? 'Осмотр';
    this.noticeText.textContent = target?.text ?? 'Подойдите ближе к предмету.';
    this.notice.hidden = false;
    this.noticeTimer = window.setTimeout(() => { this.notice.hidden = true; }, 3900);
  }

  private setPlaying(playing: boolean): void {
    this.playing = playing;
    this.title.hidden = playing;
    this.hud.hidden = !playing;
    this.notice.hidden = true;
    this.resetInput();
    if (playing) {
      this.game.focus({ preventScroll: true });
    } else {
      this.start.focus({ preventScroll: true });
    }
  }

  private readonly updateOrientation = (): void => {
    this.rotate.hidden = !this.orientation.matches;
    this.game.inert = this.orientation.matches;
    this.resetInput();
  };

  private readonly resetInput = (): void => {
    this.keyboard.reset();
    this.joystick.reset();
    this.requestedAction = false;
  };
}
