import type { Weather } from './clock.ts';

export class ShopAudio {
  volume = .55;
  private context?: AudioContext;
  private master?: GainNode;
  private rain?: GainNode;
  private noise?: AudioBuffer;
  private music?: HTMLAudioElement;
  private nextStep = 0;
  private nextCrackle = 0;

  // Optional original or licensed loop supplied by the asset pack.
  constructor(musicUrl?: string) {
    if (musicUrl) {
      this.music = new Audio(musicUrl);
      this.music.loop = true;
    }
  }

  unlock(): void {
    if (!this.context) {
      this.context = new AudioContext();
      const context = this.context;
      this.master = context.createGain();
      this.master.connect(context.destination);
      this.noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.rain = context.createGain();
      this.rain.gain.value = 0;
      const source = context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1150;
      source.connect(filter).connect(this.rain).connect(this.master);
      source.start();
    }
    void this.context.resume().catch(() => undefined);
    void this.music?.play().catch(() => undefined);
  }

  update(time: number, active: boolean, weather: Weather, moving: boolean, hearth: number): void {
    if (!this.context || !this.master || !this.rain) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(active ? this.volume * .55 : 0, now, .05);
    this.rain.gain.setTargetAtTime(active && weather === 'rain' ? .07 : 0, now, .2);
    if (this.music) {
      this.music.volume = active ? this.volume * .35 : 0;
      this.music.muted = !active;
    }
    if (!active) return;
    if (moving && time > this.nextStep) {
      this.effect(190, .07, .19);
      this.nextStep = time + 290;
    }
    if (hearth > .02 && time > this.nextCrackle) {
      this.effect(800 + Math.random() * 1600, .045, hearth * .21);
      this.nextCrackle = time + 120 + Math.random() * 450;
    }
  }

  effect(frequency = 1400, duration = .13, volume = .11): void {
    if (!this.context || !this.master || !this.noise) return;
    const context = this.context;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(0, Math.random());
    source.stop(context.currentTime + duration);
  }
}
