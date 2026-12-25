export interface ControlSettings {
  zoom: number;
  joystickSize: number;
  buttonSize: number;
  opacity: number;
  mode: 'floating' | 'fixed';
  leftHanded: boolean;
  tapMove: boolean;
}

export const DEFAULT_CONTROLS: Readonly<ControlSettings> = {
  zoom: 1.25,
  joystickSize: 116,
  buttonSize: 76,
  opacity: 85,
  mode: 'fixed',
  leftHanded: false,
  tapMove: true,
};

const key = 'potion-keeper-controls-v1';

export function normalizeControls(value: unknown): ControlSettings {
  const input = (value && typeof value === 'object' ? value : {}) as Partial<ControlSettings>;
  const number = (field: keyof ControlSettings, min: number, max: number, step = 1) => {
    const current = input[field];
    return typeof current === 'number' && Number.isFinite(current)
      ? Math.min(max, Math.max(min, Math.round(current / step) * step))
      : Number(DEFAULT_CONTROLS[field]);
  };
  return {
    zoom: number('zoom', 1, 3, .25),
    joystickSize: number('joystickSize', 80, 160),
    buttonSize: number('buttonSize', 44, 100),
    opacity: number('opacity', 25, 100),
    mode: input.mode === 'floating' ? 'floating' : 'fixed',
    leftHanded: input.leftHanded === true,
    tapMove: input.tapMove !== false,
  };
}

export function loadControls(): ControlSettings {
  try {
    return normalizeControls(JSON.parse(localStorage.getItem(key) ?? 'null'));
  } catch {
    return { ...DEFAULT_CONTROLS };
  }
}

export function saveControls(settings: ControlSettings): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
