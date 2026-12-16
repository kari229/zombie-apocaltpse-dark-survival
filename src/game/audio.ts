import { WeaponId, ZombieType } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterSfx: GainNode | null = null;
  private masterMusic: GainNode | null = null;
  private musicTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxVolume = 0.75;
  private musicVolume = 0.45;
  private musicPlaying = false;
  private musicMood: 'menu' | 'combat' | 'boss' = 'menu';
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterSfx = this.ctx.createGain();
      this.masterSfx.gain.value = this.sfxVolume;
      this.masterSfx.connect(this.ctx.destination);

      this.masterMusic = this.ctx.createGain();
      this.masterMusic.gain.value = this.musicVolume;
      this.masterMusic.connect(this.ctx.destination);

      // Shared white-noise buffer for gunshots, explosions, and steps
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setVolumes(music: number, sfx: number) {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    if (this.masterMusic && this.ctx) {
      this.masterMusic.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
    }
    if (this.masterSfx && this.ctx) {
      this.masterSfx.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  public setMusicMood(mood: 'menu' | 'combat' | 'boss') {
    this.musicMood = mood;
  }

  public startMusic() {
    if (this.musicPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicPlaying = true;
    this.stepIndex = 0;

    // Creepy horror step sequencer (eerie minor drone + pulsing bass + distant chimes)
    const bassNotes = [55, 55, 65.41, 51.91, 55, 55, 48.99, 61.74]; // A1, C2, G#1, G1, B1
    const chimeNotes = [440, 523.25, 415.3, 392, 659.25, 466.16]; // A4, C5, G#4, G4, E5, Bb4

    const tick = () => {
      if (!this.musicPlaying || !this.ctx || !this.masterMusic) return;
      if (this.ctx.state !== 'running') {
        this.musicTimer = window.setTimeout(tick, 450);
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.stepIndex++;

      if (this.musicVolume > 0.01) {
        // Deep ominous drone bass
        const freq = bassNotes[step % bassNotes.length];
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = this.musicMood === 'boss' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(this.musicMood === 'boss' ? 320 : 190, now);

        const amp = this.musicMood === 'menu' ? 0.16 : this.musicMood === 'boss' ? 0.24 : 0.2;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(amp, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterMusic);
        osc.start(now);
        osc.stop(now + 0.62);

        // Eerie horror bell / dissonant chime every 4 steps
        if (step % 4 === 0 || (this.musicMood === 'boss' && step % 2 === 1)) {
          const chime = this.ctx.createOscillator();
          const cGain = this.ctx.createGain();
          const cFreq = chimeNotes[(step + (this.musicMood === 'boss' ? 2 : 0)) % chimeNotes.length];
          chime.type = 'sine';
          chime.frequency.setValueAtTime(cFreq, now);
          chime.frequency.linearRampToValueAtTime(cFreq * 0.985, now + 1.1);
          cGain.gain.setValueAtTime(0.001, now);
          cGain.gain.linearRampToValueAtTime(0.055, now + 0.04);
          cGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.2);
          chime.connect(cGain);
          cGain.connect(this.masterMusic);
          chime.start(now);
          chime.stop(now + 1.25);
        }

        // Tension heartbeat pulse in combat/boss
        if (this.musicMood !== 'menu' && step % 2 === 0) {
          const pulse = this.ctx.createOscillator();
          const pGain = this.ctx.createGain();
          pulse.type = 'sine';
          pulse.frequency.setValueAtTime(this.musicMood === 'boss' ? 75 : 58, now);
          pulse.frequency.exponentialRampToValueAtTime(32, now + 0.16);
          pGain.gain.setValueAtTime(0.14, now);
          pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          pulse.connect(pGain);
          pGain.connect(this.masterMusic);
          pulse.start(now);
          pulse.stop(now + 0.2);
        }
      }

      const intervalMs = this.musicMood === 'boss' ? 320 : this.musicMood === 'combat' ? 420 : 540;
      this.musicTimer = window.setTimeout(tick, intervalMs);
    };

    tick();
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playNoiseBurst(duration: number, filterFreq: number, filterType: BiquadFilterType, volume: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterSfx);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playShoot(weapon: WeaponId) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;

    if (weapon === 'pistol') {
      this.playNoiseBurst(0.11, 1400, 'bandpass', 0.42);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (weapon === 'shotgun') {
      this.playNoiseBurst(0.28, 700, 'lowpass', 0.65);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (weapon === 'assault') {
      this.playNoiseBurst(0.085, 1900, 'bandpass', 0.34);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.07);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (weapon === 'sniper') {
      this.playNoiseBurst(0.34, 2400, 'highpass', 0.55);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (weapon === 'grenade') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.14);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (weapon === 'plasma') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.16);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  }

  public playExplosion() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(0.65, 380, 'lowpass', 0.85);
    const sub = ctx.createOscillator();
    const g = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    g.gain.setValueAtTime(0.65, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(g);
    g.connect(this.masterSfx);
    sub.start(now);
    sub.stop(now + 0.62);
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    [0, 0.22].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 440 : 660, now + offset);
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.masterSfx!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  public playEmptyClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.masterSfx);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playZombieHit(isKill = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(0.07, 900, 'lowpass', 0.24);
    if (isKill) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.09);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.masterSfx);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  }

  public playZombieGrowl(type: ZombieType) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const base =
      type === 'boss'
        ? 58
        : type === 'giant'
          ? 74
          : type === 'heavy'
            ? 92
            : type === 'fast'
              ? 240
              : 130;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.72, now + 0.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(type === 'boss' ? 0.26 : 0.12, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.masterSfx);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playPlayerHurt() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(0.16, 520, 'lowpass', 0.45);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterSfx);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playPickup(kind: 'health' | 'ammo' | 'coin') {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const notes =
      kind === 'health'
        ? [523.25, 659.25, 783.99]
        : kind === 'ammo'
          ? [392, 587.33]
          : [880, 1174.66];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      g.gain.setValueAtTime(0.14, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.12);
      osc.connect(g);
      g.connect(this.masterSfx!);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.14);
    });
  }

  public playJumpOrDodge() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.1);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.masterSfx);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

export const soundEngine = new SoundEngine();
