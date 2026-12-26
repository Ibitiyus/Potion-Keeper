import { ControlPanel } from './control-panel.ts';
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
  private readonly alchemyDialog = element<HTMLDialogElement>('alchemy-dialog');
  private readonly dialog = element<HTMLDialogElement>('shop-dialog');
  private readonly confirm = element<HTMLButtonElement>('dialog-confirm');
  private readonly clock = element('clock');
  private readonly weather = element('weather');
  private readonly gold = element('gold');
  private readonly shopState = element('shop-open-state');
  private readonly saveStatus = element('save-status');
  private readonly title = element('title-screen');
  private readonly hud = element('hud');
  private readonly start = element<HTMLButtonElement>('start');
  private readonly startLabel=element('start-label');
  private readonly titleProgress=element('title-progress');
  private readonly progressValue=element('title-progress-value');
  private readonly actionButton = element<HTMLButtonElement>('interact');
  private readonly targetText = element('target');
  private readonly notice = element('notice');
  private readonly noticeTitle = element('notice-title');
  private readonly noticeText = element('notice-text');
  private readonly rotate = element('rotate-screen');
  private readonly game = element('game-layout');
  private readonly orientation = window.matchMedia('(orientation: portrait) and (any-pointer: coarse)');
  private readonly keyboard = new Keyboard(window);
  private readonly panel: ControlPanel;
  private readonly joystick = new Joystick(element('joystick-zone'), element('joystick'), element('stick'), () => this.active);
  private actionPointer?: number;
  private requestedAction = false;
  private noticeTimer: number | undefined;
  private playing = false;
  private revision = 0;

  constructor() {
    this.panel = new ControlPanel(this.hud, this.resetInput);
    element('controls').addEventListener('click', () => {
      this.resetInput();
      this.panel.open();
    });
    this.panel.dialog.addEventListener('close', this.resetInput);
    this.dialog.addEventListener('close', this.resetInput);
    this.alchemyDialog.addEventListener('close', this.resetInput);
    this.dialog.addEventListener('cancel', this.resetInput);
    this.start.addEventListener('click', () => this.setPlaying(true));
    element('back').addEventListener('click', () => this.setPlaying(false));
    this.actionButton.addEventListener('pointerdown', event => {
      if (!this.active || event.button !== 0 || this.actionPointer !== undefined) return;
      this.actionPointer = event.pointerId;
      this.actionButton.classList.add('is-pressed');
      try { this.actionButton.setPointerCapture?.(event.pointerId); } catch { /* Window listeners also observe release. */ }
    });
    window.addEventListener('pointerup', event => {
      if (event.pointerId !== this.actionPointer) return;
      const rect = this.actionButton.getBoundingClientRect();
      this.releaseAction();
      if (this.active && event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom) this.requestedAction = true;
    });
    window.addEventListener('pointercancel', this.cancelAction);
    this.actionButton.addEventListener('lostpointercapture', this.cancelAction);
    this.actionButton.addEventListener('click', (event) => {
      if (event.detail === 0) this.requestedAction = true;
    });
    window.addEventListener('blur', this.resetInput);
    document.addEventListener('visibilitychange', this.resetInput);
    window.addEventListener('pagehide', this.resetInput);
    window.addEventListener('resize', this.resetInput);
    window.visualViewport?.addEventListener('resize', this.resetInput);
    this.orientation.addEventListener('change', this.updateOrientation);
    this.updateOrientation();
  }

  get active(): boolean {
    return this.playing && !this.orientation.matches && !document.hidden && document.hasFocus() && !this.dialog.open && !this.panel.dialog.open && !this.alchemyDialog.open;
  }

  get inputRevision(): number { return this.revision; }

  get tapMoveEnabled(): boolean { return this.panel.tapMove; }
  get manualInputEngaged(): boolean { return this.joystick.engaged; }

  get worldZoom(): number {
    return this.playing ? this.panel.zoom : 1;
  }

  get inShop(): boolean {
    return this.playing;
  }

  get movement() {
    const keyboard = this.keyboard.movement;
    const touch = this.joystick.movement;
    return limitVector(keyboard.x + touch.x, keyboard.y + touch.y);
  }

  bindInventory(open: () => void): void {
    element('inventory').addEventListener('click', () => {
      if (this.active) this.openAlchemy(open);
    });
  }

  openAlchemy(open: () => void): void {
    this.resetInput();
    open();
  }

  bindGoal(go: () => void, skip: () => void, repeat: () => void, advance:()=>void): void {
    element('goal-action').addEventListener('click', () => { if(this.active) go(); });
    element('goal-skip').addEventListener('click', () => { if(this.active) skip(); });
    element('goal-next').addEventListener('click',()=>{if(this.active)advance()});
    element('restart-guide').addEventListener('click', () => {this.panel.dialog.close();repeat();});
  }

  updateGoal(stage: string, title: string, description: string, lesson: boolean, reviewing=false): void {
    const goal=element('quest-goal');goal.hidden=false;
    for (const [id,value] of [['goal-stage',lesson?'Агата · '+stage:stage],['goal-title',title],['goal-description',description]]) {
      const target=element(id);if(target.textContent!==value)target.textContent=value;
    }
    element('goal-skip').hidden=!lesson;element('goal-portrait').hidden=!lesson;goal.classList.toggle('is-lesson',lesson);element('goal-next').hidden=!reviewing;
  }

  ready(saved=false): void {
    this.start.disabled = false;
    if(saved)this.showContinuation();
  }

  private showContinuation():void {
    this.startLabel.textContent='Продолжить';
    this.titleProgress.hidden=false;
  }

  consumeAction(): boolean {
    const keyAction = this.keyboard.usedAction();
    const action = this.requestedAction || keyAction;
    this.requestedAction = false;
    return action;
  }

  setTarget(target?: ShopObject): void {
    const label = target?.verb ?? target?.label ?? 'Осмотреть';
    if (this.targetText.textContent !== label) this.targetText.textContent = label;
    this.actionButton.setAttribute('aria-label', label);
    this.actionButton.classList.toggle('is-ready', Boolean(target));
  }

  showNotice(target?: ShopObject): void {
    window.clearTimeout(this.noticeTimer);
    this.noticeTitle.textContent = target?.label ?? 'Осмотр';
    this.noticeText.textContent = target?.text ?? 'Подойдите ближе к предмету.';
    this.notice.hidden = false;
    this.noticeTimer = window.setTimeout(() => { this.notice.hidden = true; }, 3900);
  }

  bindAudio(unlock: () => void, volume: (value: number) => void, initial: number): void {
    this.start.addEventListener('click', unlock);
    const label = document.createElement('label');
    label.textContent = 'Громкость ';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '1';
    slider.step = '0.05';
    slider.value = String(initial);
    slider.addEventListener('input', () => volume(slider.valueAsNumber));
    label.append(slider);
    this.title.querySelector('.title-copy')?.append(label);
    label.className = 'audio-setting';
  }

  updateStatus(clock: string, weather: string, gold: number, shopState = 'closed'): void {
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    if (this.weather.textContent !== weather) this.weather.textContent = weather;
    const amount = `${gold} зол.`;
    const progress=`${clock} · ${amount}`;
    if(this.progressValue.textContent!==progress)this.progressValue.textContent=progress;
    if (this.gold.textContent !== amount) this.gold.textContent = amount;
    const label = shopState === 'open' ? 'Открыто' : shopState === 'closing' ? 'Закрываемся' : 'Закрыто';
    if (this.shopState.textContent !== label) {
      this.shopState.textContent = label;
      this.shopState.dataset.state = shopState;
    }
  }

  openObject(target: ShopObject, rest?: () => void): void {
    this.resetInput();
    element('dialog-title').textContent = target.label ?? '';
    element('dialog-text').textContent = target.text ?? '';
    this.confirm.hidden = !rest;
    this.confirm.onclick = () => {
      rest?.();
      this.dialog.close();
    };
    this.dialog.showModal();
  }

  storageWarning(message: string): void {
    this.saveStatus.textContent = message;
    this.saveStatus.hidden = !message;
  }

  private setPlaying(playing: boolean): void {
    if(this.playing&&!playing)this.showContinuation();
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
    if (this.orientation.matches) {
      this.dialog.close();
      this.panel.dialog.close();
      this.alchemyDialog.close();
    }
    this.rotate.hidden = !this.orientation.matches;
    this.game.inert = this.orientation.matches;
    this.resetInput();
  };

  private readonly cancelAction = (event: PointerEvent): void => {
    if (event.pointerId === this.actionPointer) this.releaseAction();
  };

  private releaseAction(): void {
    const pointer = this.actionPointer;
    this.actionPointer = undefined;
    this.actionButton.classList.remove('is-pressed');
    if (pointer !== undefined && this.actionButton.hasPointerCapture?.(pointer)) {
      this.actionButton.releasePointerCapture(pointer);
    }
  }

  private readonly resetInput = (): void => {
    this.revision++;
    this.keyboard.reset();
    this.joystick.reset();
    this.releaseAction();
    this.requestedAction = false;
  };
}
