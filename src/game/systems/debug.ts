import './debug.css';

interface DebugControls {
  hour: (value: number) => void;
  weather: (value: string) => void;
  collision: () => void;
  spawn: () => void;
  save: () => void;
  reset: () => void;
  supplies: () => void;
}

export function mountDebug(controls: DebugControls): (fps: number) => void {
  const panel = document.createElement('details');
  panel.className = 'debug-panel';
  panel.innerHTML = '<summary>Отладка</summary><output></output><label>Час <input type="number" min="0" max="23" value="8"></label><label>Погода <select><option value="">По дню</option><option value="clear">Ясно</option><option value="rain">Дождь</option><option value="fog">Туман</option></select></label>';
  const fpsLabel = panel.querySelector('output')!;
  panel.querySelector('input')!.addEventListener('change', event => {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    if (Number.isFinite(value)) controls.hour(Math.max(0, Math.min(23, value)));
  });
  panel.querySelector('select')!.addEventListener('change', event => controls.weather((event.target as HTMLSelectElement).value));
  for (const [label, action] of [
    ['Коллизии', controls.collision], ['На старт', controls.spawn],
    ['Пополнить ингредиенты', controls.supplies], ['Сохранить', controls.save], ['Сбросить сохранение', controls.reset],
  ] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', action);
    panel.append(button);
  }
  document.querySelector('#stage')?.append(panel);
  return fps => {
    const value = `${Math.round(fps)} FPS`;
    if (fpsLabel.value !== value) fpsLabel.value = value;
  };
}
