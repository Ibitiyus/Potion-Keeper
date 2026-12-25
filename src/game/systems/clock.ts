export const DAWN = 480;
export const DAY_MS = 720_000;
export const WEATHER = ['clear', 'rain', 'fog'] as const;
export type Weather = typeof WEATHER[number];
export const weatherNames: Record<Weather, string> = { clear: 'Ясно', rain: 'Дождь', fog: 'Туман' };

export class GameClock {
  day = 1;
  minute = DAWN;

  advance(milliseconds: number): void {
    const total = this.minute + milliseconds * 1440 / DAY_MS;
    this.day += Math.floor(total / 1440);
    this.minute = total % 1440;
  }

  rest(): void {
    this.day++;
    this.minute = DAWN;
  }

  get weather(): Weather { return WEATHER[(this.day - 1) % WEATHER.length]; }

  get display(): string {
    const time = [Math.floor(this.minute / 60), Math.floor(this.minute % 60)]
      .map(value => String(value).padStart(2, '0')).join(':');
    return `День ${this.day} · ${time}`;
  }
}

const light = [[0, .48], [300, .48], [480, .12], [660, .025], [990, .025],
  [1110, .18], [1260, .48], [1440, .48]] as const;

export function shadeAt(minute: number): number {
  const end = light.findIndex(([time]) => time > minute);
  if (end < 1) return light[0][1];
  const [a, darkA] = light[end - 1];
  const [b, darkB] = light[end];
  return darkA + (darkB - darkA) * (minute - a) / (b - a);
}
