import { DEFAULT_CONTROLS, loadControls, normalizeControls, saveControls } from '../game/input/control-settings.ts';

export class ControlPanel {
  readonly dialog = document.querySelector<HTMLDialogElement>('#control-dialog')!;
  private readonly form = this.dialog.querySelector('form')!;
  private readonly notice = this.dialog.querySelector<HTMLElement>('[role="status"]')!;
  private controls = loadControls();

  constructor(private readonly hud: HTMLElement, onChange: () => void) {
    this.sync();
    this.form.addEventListener('input', () => {
      const fields = this.form.elements;
      const number = (name: string) => (fields.namedItem(name) as HTMLInputElement).valueAsNumber;
      this.controls = normalizeControls({
        zoom: number('zoom'),
        joystickSize: number('joystickSize'),
        buttonSize: number('buttonSize'),
        opacity: number('opacity'),
        mode: (fields.namedItem('mode') as HTMLSelectElement).value,
        leftHanded: (fields.namedItem('leftHanded') as HTMLInputElement).checked,
        tapMove: (fields.namedItem('tapMove') as HTMLInputElement).checked,
      });
      this.apply(onChange);
    });
    this.form.querySelector('#reset-controls')!.addEventListener('click', () => {
      this.controls = { ...DEFAULT_CONTROLS };
      this.apply(onChange);
    });
  }

  get tapMove():boolean { return this.controls.tapMove; }

  get zoom(): number {
    return this.controls.zoom;
  }

  open(): void {
    this.dialog.showModal();
    const title=this.dialog.querySelector<HTMLElement>('h2');
    if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
    this.dialog.scrollTop=0;
  }

  private apply(onChange: () => void): void {
    this.sync();
    this.notice.textContent = saveControls(this.controls) ? '' : 'Браузер заблокировал сохранение настроек.';
    onChange();
  }

  private sync(): void {
    const { zoom, joystickSize, buttonSize, opacity, mode, leftHanded, tapMove } = this.controls;
    this.hud.style.setProperty('--stick-size', `${joystickSize}px`);
    this.hud.style.setProperty('--action-size', `${buttonSize}px`);
    this.hud.style.setProperty('--control-alpha', String(opacity / 100));
    this.hud.classList.toggle('left-handed', leftHanded);
    (this.form.elements.namedItem('tapMove') as HTMLInputElement).checked = tapMove;
    this.hud.querySelector<HTMLElement>('#joystick-zone')!.dataset.mode = mode;

    for (const [name, value, unit] of [
      ['zoom', zoom, '×'], ['joystickSize', joystickSize, ' пикс.'],
      ['buttonSize', buttonSize, ' пикс.'], ['opacity', opacity, '%'],
    ] as const) {
      (this.form.elements.namedItem(name) as HTMLInputElement).value = String(value);
      this.form.querySelector<HTMLOutputElement>(`output[for="${name}"]`)!.value = `${value}${unit}`;
    }
    (this.form.elements.namedItem('mode') as HTMLSelectElement).value = mode;
    (this.form.elements.namedItem('leftHanded') as HTMLInputElement).checked = leftHanded;
  }
}
