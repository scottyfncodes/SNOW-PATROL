// Synthesised sound, as in ROCKSLIDE: engines, rotors, wind, snow underfoot, Koda, the radio,
// charges and the avalanche are shaped from noise and oscillators. Only the voices, the Kessel theme
// and three stingers are files (files.ts), lazy-loaded, each with a synthesised fallback.
//
// The mix: master, music and effects buses under three sliders and a mute (mix.ts). The music bus runs
// through a lowpass that closes at night, in a storm, indoors and in slow motion, and two synthesised
// beds sit under the theme: a storm drone that follows the snow and wind, and a slow pulse that follows
// the avalanche danger rating. Distance dulls and delays what is far away.

import { FILES } from '../core/files';
import { crunch, type Snow } from './crunch';
import { AudioFiles, type Intensity, type Sting } from './files';
import type { VoiceLine } from './lines';
import { beaconInterval, beaconPitch, busGains, chatter, DEFAULT_MIX, falloff, score, type Mix, type ScoreInput } from './mix';

export type Landing = 'ski' | 'sled' | 'heli' | 'foot';
export type UiSound = 'tap' | 'open' | 'close' | 'toggle' | 'slide';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private engOsc!: OscillatorNode;
  private engOsc2!: OscillatorNode;
  private engGain!: GainNode;
  private engFilter!: BiquadFilterNode;
  private rotorGain!: GainNode;
  private rotorLfo!: OscillatorNode;
  private rotorFilter!: BiquadFilterNode;
  private hissGain!: GainNode;
  private hissFilter!: BiquadFilterNode;
  private rumbleGain!: GainNode;
  private fireGain!: GainNode;
  private mix: Mix = { ...DEFAULT_MIX };
  private musicLp!: BiquadFilterNode;
  private stormGain!: GainNode;
  private stormFilter!: BiquadFilterNode;
  private stormOsc: OscillatorNode[] = [];
  private tensionLevel = 0;
  private pulseTimer = 0;
  /** the audio-clock time of the next transceiver beep */
  private beaconTimer = 0;
  private pantTimer = 0;
  private pantPhase = 0;
  private lastCarve = 0;
  private chatterTimer = 40;
  private dark = 0;
  /** QA: transceiver beeps so far */
  private beeps = 0;
  private pads: { osc: OscillatorNode[]; gain: GainNode }[] = [];
  private chordTimer = 0;
  private chordIndex = 0;
  private birdTimer = 4;
  private crackleTimer = 0;
  private lastStep = 0;
  /** the boot-in-snow takes (crunch.ts), built once: six each for packed snow and powder */
  private crunches: Record<Snow, AudioBuffer[]> = { packed: [], powder: [] };
  private lastCrunch = -1;
  private lastThud = 0;
  private turbine!: OscillatorNode;
  private turbineGain!: GainNode;
  private echo!: GainNode;
  private bellTimer = 6;
  private duck = 1;
  private hidden = false;
  private files: AudioFiles | null = null;

  get ready() {
    return !!this.ctx;
  }

  /** Must be called from a user gesture (iOS). */
  unlock() {
    if (this.ctx) {
      // iOS leaves the context 'suspended' or 'interrupted' after a call, the lock screen or an
      // app switch, and only a touch may wake it
      if (this.ctx.state !== 'running' && !this.hidden) void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    // iOS: play through the ringer switch like any game (Safari 16.4+); without it the silent switch
    // mutes every sound the page makes
    try {
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
    } catch {
      /* not offered */
    }
    const ctx = new AC();
    this.ctx = ctx;
    const bus = busGains(this.mix);
    this.master = ctx.createGain();
    this.master.gain.value = bus.master;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.amb = ctx.createGain();
    this.music = ctx.createGain();
    this.musicLp = ctx.createBiquadFilter();
    this.musicLp.type = 'lowpass';
    this.musicLp.frequency.value = 9000;
    this.musicLp.Q.value = 0.5;
    this.sfx.connect(this.master);
    this.amb.connect(this.sfx);
    this.music.connect(this.musicLp).connect(this.master);
    this.music.gain.value = bus.music;
    this.sfx.gain.value = bus.sfx;
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (const snow of ['packed', 'powder'] as Snow[])
      for (let k = 1; k <= 6; k++) {
        const x = crunch(ctx.sampleRate, k, snow);
        const b = ctx.createBuffer(1, x.length, ctx.sampleRate);
        b.getChannelData(0).set(x);
        this.crunches[snow].push(b);
      }

    // wind
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 380;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.08;
    this.loopNoise().connect(this.windFilter).connect(this.windGain).connect(this.amb);

    // the sled's two-stroke: two detuned saws through a lowpass
    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 600;
    this.engFilter.Q.value = 2;
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.engOsc = ctx.createOscillator();
    this.engOsc.type = 'sawtooth';
    this.engOsc.frequency.value = 50;
    this.engOsc2 = ctx.createOscillator();
    this.engOsc2.type = 'square';
    this.engOsc2.frequency.value = 25;
    const g2 = ctx.createGain();
    g2.gain.value = 0.4;
    this.engOsc.connect(this.engFilter);
    this.engOsc2.connect(g2).connect(this.engFilter);
    this.engFilter.connect(this.engGain).connect(this.sfx);
    this.engOsc.start();
    this.engOsc2.start();

    // the rotor: low noise chopped by an LFO
    this.rotorFilter = ctx.createBiquadFilter();
    this.rotorFilter.type = 'lowpass';
    this.rotorFilter.frequency.value = 260;
    const chop = ctx.createGain();
    chop.gain.value = 0.5;
    this.rotorLfo = ctx.createOscillator();
    this.rotorLfo.type = 'sine';
    this.rotorLfo.frequency.value = 0;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    this.rotorLfo.connect(depth).connect(chop.gain);
    this.rotorLfo.start();
    this.rotorGain = ctx.createGain();
    this.rotorGain.gain.value = 0;
    this.loopNoise().connect(this.rotorFilter).connect(chop).connect(this.rotorGain).connect(this.sfx);

    // the turbine: a thin whine over the rotor that rises as it spools up
    this.turbine = ctx.createOscillator();
    this.turbine.type = 'triangle';
    this.turbine.frequency.value = 600;
    const tf = ctx.createBiquadFilter();
    tf.type = 'bandpass';
    tf.frequency.value = 2000;
    tf.Q.value = 3;
    this.turbineGain = ctx.createGain();
    this.turbineGain.gain.value = 0;
    this.turbine.connect(tf).connect(this.turbineGain).connect(this.sfx);
    this.turbine.start();

    // snow hiss under skis and runners
    const hf = ctx.createBiquadFilter();
    hf.type = 'bandpass';
    hf.frequency.value = 3200;
    hf.Q.value = 0.6;
    this.hissFilter = hf;
    this.hissGain = ctx.createGain();
    this.hissGain.gain.value = 0;
    this.loopNoise().connect(hf).connect(this.hissGain).connect(this.sfx);

    // avalanche rumble
    const rf = ctx.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.value = 120;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    this.loopNoise().connect(rf).connect(this.rumbleGain).connect(this.sfx);

    // the fire in the lodge
    const ff = ctx.createBiquadFilter();
    ff.type = 'lowpass';
    ff.frequency.value = 500;
    this.fireGain = ctx.createGain();
    this.fireGain.gain.value = 0;
    this.loopNoise().connect(ff).connect(this.fireGain).connect(this.amb);

    // music: slow, warm pads
    for (let i = 0; i < 3; i++) {
      const g = ctx.createGain();
      g.gain.value = 0;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 800;
      const oscs = [0, 1].map((k) => {
        const o = ctx.createOscillator();
        o.type = k ? 'triangle' : 'sine';
        o.detune.value = k ? 5 : -4;
        o.connect(f);
        o.start();
        return o;
      });
      f.connect(g).connect(this.music);
      this.pads.push({ osc: oscs, gain: g });
    }
    // a long, dark echo for the music: the valley answering
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.5;
    const dl = ctx.createDelay(1.5);
    dl.delayTime.value = 0.62;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const ef = ctx.createBiquadFilter();
    ef.type = 'lowpass';
    ef.frequency.value = 1800;
    this.echo.connect(dl).connect(ef).connect(fb).connect(dl);
    ef.connect(this.music);
    this.nextChord(true);

    // the storm bed: a low open fifth on two detuned saws, filtered dark and breathing with a slow LFO,
    // over a swell of wind-like noise. Silent on a fine day.
    this.stormFilter = ctx.createBiquadFilter();
    this.stormFilter.type = 'lowpass';
    this.stormFilter.frequency.value = 260;
    this.stormFilter.Q.value = 3;
    this.stormGain = ctx.createGain();
    this.stormGain.gain.value = 0;
    for (const [f, det] of [[73.42, -6], [110, 5], [73.42, 9]] as const) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(this.stormFilter);
      o.start();
      this.stormOsc.push(o);
    }
    const breathe = ctx.createOscillator();
    breathe.frequency.value = 0.07;
    const bdepth = ctx.createGain();
    bdepth.gain.value = 140;
    breathe.connect(bdepth).connect(this.stormFilter.frequency);
    breathe.start();
    const swellF = ctx.createBiquadFilter();
    swellF.type = 'bandpass';
    swellF.frequency.value = 520;
    swellF.Q.value = 0.7;
    const swellG = ctx.createGain();
    swellG.gain.value = 0.25;
    this.loopNoise().connect(swellF).connect(swellG).connect(this.stormGain);
    this.stormFilter.connect(this.stormGain).connect(this.music);

    this.files = new AudioFiles(ctx, this.music, this.sfx, FILES);
    this.files.warm();
    if (this.mix.music > 0) this.files.startTheme();
  }

  private loopNoise(): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.start(0, Math.random() * 1.5);
    return s;
  }

  /** The sliders and the mute: ramps, so dragging a slider never clicks. */
  setMix(m: Mix) {
    this.mix = { ...m };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const bus = busGains(this.mix);
    this.master.gain.setTargetAtTime(bus.master, t, 0.05);
    this.sfx.gain.setTargetAtTime(bus.sfx, t, 0.05);
    // the music bus is also ducked every frame (update), which reads the mix from here
    this.music.gain.setTargetAtTime(bus.music * this.duck, t, 0.05);
    if (m.music > 0) this.files?.startTheme();
  }

  get mixNow(): Mix {
    return { ...this.mix };
  }

  private nextChord(first = false) {
    if (!this.ctx) return;
    // D major-ish, open and calm; at night or in a storm, B minor and lower
    const bright = [
      [146.83, 220.0, 293.66],
      [123.47, 185.0, 293.66],
      [130.81, 196.0, 329.63],
      [110.0, 164.81, 277.18],
    ];
    const darkSet = [
      [123.47, 185.0, 293.66],
      [98.0, 146.83, 246.94],
      [110.0, 164.81, 261.63],
      [92.5, 138.59, 220.0],
    ];
    const c = (this.dark > 0.5 ? darkSet : bright)[this.chordIndex++ % 4];
    const t = this.ctx.currentTime;
    // once the Kessel theme is playing, the pads bow out
    const theme = !!this.files?.themeOn;
    this.pads.forEach((p, i) => {
      for (const o of p.osc) o.frequency.setTargetAtTime(c[i], t, first ? 0.01 : 2);
      p.gain.gain.setTargetAtTime(theme ? 0 : 0.035 - i * 0.007, t, 3);
    });
  }

  private burst(o: { dur: number; gain: number; type: BiquadFilterType; freq: number; q?: number; delay?: number; freqEnd?: number; pan?: number; dest?: AudioNode; attack?: number }) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (o.delay ?? 0);
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = o.type;
    f.frequency.setValueAtTime(o.freq, t);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
    f.Q.value = o.q ?? 0.8;
    const g = ctx.createGain();
    if (o.attack) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.gain, t + o.attack);
    } else g.gain.setValueAtTime(o.gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    const p = ctx.createStereoPanner();
    p.pan.value = o.pan ?? 0;
    s.connect(f).connect(g).connect(p).connect(o.dest ?? this.sfx);
    s.start(t, Math.random() * 1.5);
    s.stop(t + o.dur + 0.05);
  }

  private tone(freq: number, gain: number, dur: number, type: OscillatorType = 'sine', delay = 0, slide = 1, dest?: AudioNode) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest ?? this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** effects can be heard (no nodes are made for a sound nobody will hear) */
  private get on() {
    return !!this.ctx && !this.mix.muted && this.mix.sfx > 0 && this.mix.master > 0;
  }

  /**
   * A footstep in snow, on the frame the boot lands: a synthesised crunch (crunch.ts), the crackle of the
   * snow compressing under the heel and then the ball of the foot, over a soft press of weight. `hard`
   * 0..1: a run lands harder and brighter than a walk; `soft` 0..1: powder (a deeper, softer whumpf)
   * against packed snow (a crisp crunch); 0 is ice, short and bright.
   */
  step(hard = 0.5, soft = 0) {
    if (!this.on) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    if (now - this.lastStep < 0.12) return;
    this.lastStep = now;
    const set = this.crunches[soft > 0.6 ? 'powder' : 'packed'];
    if (!set.length) return;
    // a different take every time, never the same twice running
    let i = Math.floor(Math.random() * set.length);
    if (i === this.lastCrunch) i = (i + 1) % set.length;
    this.lastCrunch = i;
    const src = ctx.createBufferSource();
    src.buffer = set[i];
    src.playbackRate.value = (soft === 0 ? 1.15 : 1) * (0.93 + hard * 0.1 + Math.random() * 0.08);
    const g = ctx.createGain();
    g.gain.value = (0.16 + hard * 0.18) * (soft > 0.6 ? 0.9 : 1);
    const p = ctx.createStereoPanner();
    p.pan.value = (Math.random() - 0.5) * 0.16;
    src.connect(g).connect(p).connect(this.sfx);
    src.start(now);
  }

  /** Something heavy landing in snow at a distance (m): timber, a slab block. */
  thud(weight = 1, dist = 10) {
    if (!this.on) return;
    // a run of impacts reads as a rumble of separate thumps, not one smeared roar
    const now = this.ctx!.currentTime;
    if (now - this.lastThud < 0.07) return;
    this.lastThud = now;
    const k = Math.min(1, 25 / Math.max(5, dist)) * Math.min(1, weight);
    if (k < 0.04) return;
    // further away is duller and a moment later (sound is slow over a valley)
    const ok = this.files?.hit('thud', 0.55 * k, { rate: 0.75 + Math.random() * 0.2, lowpass: 400 + 1800 * k, delay: Math.min(0.4, dist / 340) }) ?? false;
    if (!ok) this.burst({ dur: 0.3, gain: 0.3 * k, type: 'lowpass', freq: 320 });
  }

  /**
   * Koda's bark, `dist` metres away: a husky's "rowf" is a voiced, falling pitch through an open-mouth
   * formant with a breathy edge, two of them, the second a touch lower. Never the same twice.
   */
  bark(dist = 4) {
    if (!this.on) return;
    const ctx = this.ctx!;
    const fo = falloff(dist, 8, 400);
    if (fo.gain < 0.02) return;
    const n = Math.random() < 0.3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + fo.delay + i * (0.2 + Math.random() * 0.05);
      const f0 = (330 + Math.random() * 50) * (1 - i * 0.06);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * 0.8, t);
      o.frequency.linearRampToValueAtTime(f0 * 1.15, t + 0.03);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + 0.16);
      // two formants: the open mouth (~900 Hz) and the chest (~400 Hz)
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = 850 + Math.random() * 150;
      f1.Q.value = 5;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = 420;
      f2.Q.value = 3;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = fo.lowpass;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.26 * fo.gain, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(f1).connect(g);
      o.connect(f2).connect(g);
      g.connect(lp).connect(this.sfx);
      o.start(t);
      o.stop(t + 0.25);
      this.burst({ dur: 0.12, gain: 0.045 * fo.gain, type: 'bandpass', freq: 1800, q: 1.2, delay: t - ctx.currentTime, attack: 0.01 });
    }
  }

  /** A husky's pant: quick in-out breaths (called by update while Koda is near and puffed). */
  private breath(level: number) {
    const out = this.pantPhase++ % 2 === 0;
    this.burst({ dur: out ? 0.13 : 0.1, gain: level * (out ? 0.07 : 0.045), type: 'bandpass', freq: out ? 1250 : 1900, q: 1.6, attack: 0.03 });
  }

  /**
   * Koda howling back at the wind: a husky's "awoo", a voiced glide up, a long held wavering note and
   * a fall, through an open-mouth formant. About two seconds.
   */
  howl(dist = 3) {
    if (!this.on) return;
    const ctx = this.ctx!;
    const fo = falloff(dist, 8, 600);
    if (fo.gain < 0.02) return;
    const t = ctx.currentTime + fo.delay;
    const f0 = 420 + Math.random() * 60;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.7, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.25, t + 0.45);
    o.frequency.linearRampToValueAtTime(f0 * 1.2, t + 1.5);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + 2.1);
    // the waver of a held howl
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const depth = ctx.createGain();
    depth.gain.value = f0 * 0.02;
    lfo.connect(depth).connect(o.frequency);
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 900;
    f1.Q.value = 4;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(2400, fo.lowpass);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2 * fo.gain, t + 0.35);
    g.gain.setValueAtTime(0.2 * fo.gain, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(f1).connect(g).connect(lp).connect(this.sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 2.3);
    lfo.stop(t + 2.3);
    this.burst({ dur: 2, gain: 0.025 * fo.gain, type: 'bandpass', freq: 1600, q: 1, delay: fo.delay, attack: 0.3 });
  }

  /** A raven, `dist` metres off: a hoarse, falling "kraa", throaty and a little nasal. */
  caw(dist = 15) {
    if (!this.on) return;
    const ctx = this.ctx!;
    const fo = falloff(dist, 10, 500);
    if (fo.gain < 0.02) return;
    const t = ctx.currentTime + fo.delay;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f0 = 380 + Math.random() * 60;
    o.frequency.setValueAtTime(f0 * 1.15, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.82, t + 0.32);
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 1300;
    f1.Q.value = 3;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = fo.lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18 * fo.gain, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(f1).connect(g).connect(lp).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.4);
    // the rasp
    this.burst({ dur: 0.3, gain: 0.06 * fo.gain, type: 'bandpass', freq: 2200, q: 2, delay: fo.delay, attack: 0.02 });
  }

  /** A gust: wind rising, hissing past and falling away, over about two seconds. */
  gust(strength = 1) {
    if (!this.on) return;
    const k = Math.min(1, Math.max(0.3, strength));
    this.burst({ dur: 2.2, gain: 0.16 * k, type: 'bandpass', freq: 500, freqEnd: 1400, q: 0.7, attack: 0.7 });
    this.burst({ dur: 1.6, gain: 0.07 * k, type: 'highpass', freq: 3000, q: 0.5, delay: 0.4, attack: 0.5 });
  }

  /** Snow running somewhere across the valley, `dist` metres away: a low rumble that comes late. */
  rumble(dist = 250) {
    if (!this.on) return;
    const fo = falloff(dist, 60, 2000);
    const k = Math.max(0.2, fo.gain);
    this.burst({ dur: 3.2, gain: 0.3 * k, type: 'lowpass', freq: 220, delay: fo.delay, attack: 0.6 });
    this.burst({ dur: 2.4, gain: 0.08 * k, type: 'bandpass', freq: 600, q: 0.6, delay: fo.delay + 0.3, attack: 0.5 });
  }

  /** A happy little husky whine. */
  whine() {
    if (!this.on) return;
    this.tone(900, 0.08, 0.35, 'sine', 0, 1.5);
    this.tone(1200, 0.06, 0.3, 'sine', 0.3, 0.8);
  }

  click() {
    if (!this.on) return;
    this.tone(1400, 0.05, 0.05, 'square');
  }

  /**
   * Interface sounds, soft and papery to fit the storybook cards: a tap is a muted wooden tick, a panel
   * opening a lift of card, closing a set-down, a toggle a two-step tick, a slider a fine detent.
   */
  ui(kind: UiSound) {
    if (!this.on) return;
    if (kind === 'tap') {
      this.tone(880, 0.07, 0.045, 'triangle');
      this.burst({ dur: 0.03, gain: 0.06, type: 'bandpass', freq: 3200, q: 2 });
    } else if (kind === 'toggle') {
      this.tone(740, 0.06, 0.04, 'triangle');
      this.tone(988, 0.06, 0.05, 'triangle', 0.05);
    } else if (kind === 'slide') this.tone(1600 + Math.random() * 200, 0.025, 0.025, 'sine');
    else if (kind === 'open') this.burst({ dur: 0.09, gain: 0.12, type: 'bandpass', freq: 2600, freqEnd: 4400, q: 0.9, attack: 0.02 });
    else this.burst({ dur: 0.08, gain: 0.12, type: 'bandpass', freq: 4000, freqEnd: 1800, q: 0.9 });
  }

  /** The radio: a squelch before someone speaks. */
  radio() {
    if (!this.on) return;
    this.duck = 0.45;
    this.burst({ dur: 0.12, gain: 0.12, type: 'bandpass', freq: 2400, q: 2 });
    this.tone(1800, 0.04, 0.08, 'square', 0.1);
  }

  /**
   * A line on the radio that has no recorded voice: the key-up click and squelch, a murmur of
   * band-limited syllables for about as long as it takes to read, and the squelch tail on release.
   * `self`: Vince keying his own handset, only the clicks.
   */
  chatter(text: string, self = false) {
    if (!this.on) return;
    this.burst({ dur: 0.07, gain: 0.08, type: 'bandpass', freq: 2600, q: 2 });
    this.tone(1900, 0.025, 0.04, 'square', 0.03);
    if (self) return;
    const sy = chatter(text, Math.random);
    for (const s of sy) this.burst({ dur: s.dur, gain: 0.16 * s.gain, type: 'bandpass', freq: s.formant, q: 4, delay: 0.12 + s.at, attack: 0.012 });
    const end = 0.12 + (sy.length ? sy[sy.length - 1].at + sy[sy.length - 1].dur : 0.3);
    this.burst({ dur: 0.18, gain: 0.07, type: 'bandpass', freq: 2100, q: 1.4, delay: end + 0.03 });
  }

  /** An objective done. */
  chime() {
    if (!this.on) return;
    [659.25, 987.77].forEach((f, i) => this.tone(f, 0.12, 0.6, 'sine', i * 0.09));
  }

  /** Play a stinger file, or the synthesised version if the file is not there. */
  private sting(id: Sting, synth: () => void, delay = 0) {
    if (!this.files) return synth();
    void this.files.sting(id, 0.8, delay).then((ok) => ok || (this.on && synth()));
  }

  /** A mission done: the Kessel fanfare (synthesised: a rising arpeggio). */
  reward() {
    if (!this.on) return;
    this.sting('complete', () => [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, 0.12, 0.9, 'triangle', i * 0.11)));
  }

  /** Charges set, clear the slope: the avalanche warning (synthesised: a two-tone horn). */
  warning() {
    if (!this.on) return;
    this.sting('avalanche', () => {
      for (let i = 0; i < 3; i++) {
        this.tone(660, 0.07, 0.32, 'square', i * 0.7);
        this.tone(495, 0.07, 0.32, 'square', i * 0.7 + 0.35);
      }
    });
  }

  /**
   * Say a subtitle aloud if it is one of the voiced lines (lines.ts). `hold` hears the clip's
   * length so the subtitle can stay up while it plays. Radio lines get a squelch either side.
   */
  say(text: string, hold: (seconds: number) => void): boolean {
    if (!this.on || !this.files) return false;
    return this.files.voice(text, (secs: number, line: VoiceLine) => {
      hold(secs);
      if (line.radio) {
        this.burst({ dur: 0.1, gain: 0.07, type: 'bandpass', freq: 2400, q: 2 });
        this.burst({ dur: 0.16, gain: 0.06, type: 'bandpass', freq: 2000, q: 1.5, delay: secs + 0.02 });
      }
    });
  }

  /** A badge found. */
  sparkle() {
    if (!this.on) return;
    [1318.5, 1567.98, 2093].forEach((f, i) => this.tone(f, 0.07, 0.4, 'sine', i * 0.06));
  }

  /** Something you cannot do (yet): a soft low double knock, never a buzzer. */
  deny() {
    if (!this.on) return;
    this.tone(196, 0.09, 0.12, 'triangle');
    this.tone(165, 0.08, 0.16, 'triangle', 0.09);
  }

  /** A held job finished: a solid, satisfying clunk. */
  done() {
    if (!this.on) return;
    this.tone(220, 0.14, 0.18, 'triangle', 0, 0.7);
    this.burst({ dur: 0.08, gain: 0.12, type: 'bandpass', freq: 1600, q: 1.2 });
    this.tone(880, 0.06, 0.3, 'sine', 0.06);
  }

  /** A call taken: two rising notes under the radio squelch. */
  accept() {
    if (!this.on) return;
    this.tone(392, 0.08, 0.35, 'triangle');
    this.tone(587.33, 0.08, 0.5, 'triangle', 0.12);
  }

  /** Promoted: the reward arpeggio, then a held chord. */
  promote() {
    if (!this.on) return;
    this.sting(
      'rankup',
      () => {
        [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, 0.1, 0.7, 'triangle', 0.9 + i * 0.09));
        [293.66, 440, 587.33, 739.99].forEach((f) => this.tone(f, 0.06, 2.4, 'sine', 1.3));
      },
      1.4,
    );
  }

  /** A panel opening: a dry flick of paper. */
  paper() {
    if (!this.on) return;
    this.burst({ dur: 0.07, gain: 0.06, type: 'bandpass', freq: 4200, freqEnd: 2400, q: 0.9 });
  }

  /** Hold-to-act work noise: sawing, digging, fixing. */
  work(kind: 'saw' | 'dig' | 'fix') {
    if (!this.on) return;
    if (kind === 'saw') this.tone(140 + Math.random() * 20, 0.06, 0.15, 'sawtooth');
    else if (kind === 'dig') this.burst({ dur: 0.2, gain: 0.12, type: 'lowpass', freq: 700 });
    else this.burst({ dur: 0.05, gain: 0.1, type: 'bandpass', freq: 3000, q: 4 });
  }

  /** A charge going off. */
  boom(dist = 50) {
    if (!this.on) return;
    // a charge is loud enough to carry across the whole valley: a floor, then distance dulls and delays it
    const fo = falloff(dist, 80, 3000);
    const k = Math.max(0.25, fo.gain);
    const top = Math.max(500, fo.lowpass);
    this.tone(55, 1.2 * k, 1.6, 'sine', fo.delay, 0.5);
    this.burst({ dur: 0.25, gain: 0.8 * k, type: 'lowpass', freq: Math.min(2400, top), freqEnd: 200, delay: fo.delay });
    this.burst({ dur: 2.2, gain: 0.35 * k, type: 'lowpass', freq: 300, delay: 0.1 + fo.delay });
    this.echoes(0.18 * k, fo.delay);
  }

  /** Cowbells and mittens at the bottom of the run: a few people very pleased about something, `dist` metres off. */
  cowbells(dist = 20, people = 6) {
    if (!this.on) return;
    const fo = falloff(dist, 25, 700);
    const k = 0.09 * fo.gain;
    if (k < 0.004) return;
    const bells = Math.max(1, Math.min(4, Math.round(people / 4)));
    for (let b = 0; b < bells; b++) {
      const f = 520 * (1 + b * 0.13) * (0.97 + Math.random() * 0.06);
      const beat = 0.17 + b * 0.021;
      for (let i = 0; i < 11 - b; i++) {
        const at = fo.delay + 0.05 + b * 0.11 + i * beat + Math.random() * 0.02;
        const g = k * (i % 2 ? 0.55 : 1) * (1 - i / 16);
        this.tone(f, g, 0.22, 'triangle', at);
        this.tone(f * 1.51, g * 0.6, 0.13, 'triangle', at);
      }
    }
    // gloves clapping
    for (let i = 0; i < 16; i++) this.burst({ dur: 0.05, gain: k * 0.8, type: 'bandpass', freq: 900 + Math.random() * 500, delay: fo.delay + 0.1 + Math.random() * 1.9 });
  }

  /** The valley throwing a bang back: three falling, darkening repeats off the far walls. */
  private echoes(gain: number, delay: number) {
    [0.7, 1.55, 2.6].forEach((d, i) => this.burst({ dur: 0.9 + i * 0.4, gain: gain * (0.6 - i * 0.17), type: 'lowpass', freq: 700 - i * 180, delay: delay + d, attack: 0.04 }));
  }

  /**
   * A gun firing, `dist` metres away. The howitzer is a hard supersonic crack over a deep thump that
   * rolls round the valley; the Avalauncher is compressed gas, a hollow "thoonk" and a hiss.
   */
  gun(kind: 'howitzer' | 'avalauncher', dist = 10) {
    if (!this.on) return;
    const fo = falloff(dist, 30, 3000);
    const k = Math.max(0.15, fo.gain);
    if (kind === 'howitzer') {
      this.burst({ dur: 0.09, gain: 1.6 * k, type: 'highpass', freq: 900, delay: fo.delay });
      this.tone(42, 1.6 * k, 1.2, 'sine', fo.delay, 0.6);
      this.burst({ dur: 0.5, gain: 1.2 * k, type: 'lowpass', freq: 2400, freqEnd: 160, delay: fo.delay });
      this.burst({ dur: 2.6, gain: 0.3 * k, type: 'lowpass', freq: 260, delay: 0.08 + fo.delay, attack: 0.05 });
      this.echoes(0.25 * k, fo.delay);
    } else {
      this.burst({ dur: 0.22, gain: 1.8 * k, type: 'bandpass', freq: 380, freqEnd: 120, q: 2.5, delay: fo.delay });
      this.tone(95, 1.2 * k, 0.3, 'sine', fo.delay, 0.55);
      this.burst({ dur: 0.7, gain: 0.3 * k, type: 'highpass', freq: 3500, delay: fo.delay + 0.03, attack: 0.02 });
      this.echoes(0.08 * k, fo.delay);
    }
  }

  /** The slab cracking. */
  crack() {
    if (!this.on) return;
    this.burst({ dur: 0.08, gain: 0.5, type: 'highpass', freq: 1800 });
    this.burst({ dur: 0.5, gain: 0.3, type: 'bandpass', freq: 1400, freqEnd: 300, q: 0.6 });
  }

  /**
   * Coming down, `hard` m/s into the snow. Skis: the compressing whumpf of the snow and the clack of
   * both skis meeting it; the sled: the suspension bottoming out with a metal knock; the helicopter: the
   * skids crunching onto the snow.
   */
  landing(hard: number, kind: Landing = 'foot') {
    if (!this.on) return;
    const k = Math.min(1, hard / 10);
    this.burst({ dur: 0.25 + k * 0.15, gain: Math.min(0.5, hard * 0.05), type: 'lowpass', freq: 600 - k * 200 });
    if (kind === 'ski') {
      this.burst({ dur: 0.035, gain: 0.12 + k * 0.1, type: 'highpass', freq: 2600 });
      this.burst({ dur: 0.03, gain: 0.08 + k * 0.08, type: 'highpass', freq: 3000, delay: 0.025 });
      this.burst({ dur: 0.35, gain: 0.06 + k * 0.08, type: 'bandpass', freq: 2200, freqEnd: 900, q: 0.8, delay: 0.02 });
    } else if (kind === 'sled') {
      this.tone(68, 0.25 + k * 0.3, 0.3, 'sine', 0, 0.6);
      this.tone(610, 0.03 + k * 0.04, 0.22, 'triangle', 0.01, 0.97);
      this.burst({ dur: 0.05, gain: 0.1 + k * 0.08, type: 'bandpass', freq: 1500, q: 3, delay: 0.01 });
    } else if (kind === 'heli') {
      this.burst({ dur: 0.3, gain: 0.12, type: 'bandpass', freq: 1400, freqEnd: 600, q: 0.7 });
      this.tone(80, 0.18, 0.25, 'sine', 0, 0.7);
    }
    if (hard > 3) this.files?.hit('thud', Math.min(0.5, hard * 0.04), { rate: 0.9, lowpass: 900 });
  }

  /** The pop off the snow (0..1 how charged): the skis' scuff and the tails slapping up, deeper for a big one. */
  pop(charge: number) {
    if (!this.on) return;
    this.burst({ dur: 0.1 + charge * 0.06, gain: 0.1 + charge * 0.08, type: 'bandpass', freq: 2600, freqEnd: 900, q: 0.9 });
    this.tone(150 - charge * 30, 0.05 + charge * 0.05, 0.09, 'sine', 0, 0.5);
  }

  /** Climbing skins: smoothed on tip to tail (two strokes and the clip), or ripped off. */
  skins(on: boolean) {
    if (!this.on) return;
    if (on) {
      this.burst({ dur: 0.2, gain: 0.07, type: 'bandpass', freq: 900, freqEnd: 2100, q: 1.1, attack: 0.05 });
      this.burst({ dur: 0.2, gain: 0.07, type: 'bandpass', freq: 1000, freqEnd: 2300, q: 1.1, attack: 0.05, delay: 0.24 });
      this.burst({ dur: 0.03, gain: 0.12, type: 'highpass', freq: 2600, delay: 0.5 });
    } else this.burst({ dur: 0.26, gain: 0.13, type: 'bandpass', freq: 1500, freqEnd: 3600, q: 1.6, attack: 0.02 });
  }

  /** One ski sliding through on skins, and the other pole biting. `soft`: 0 ice .. 1 powder. */
  skinGlide(soft: number) {
    if (!this.on) return;
    this.burst({ dur: 0.24, gain: 0.05 + 0.02 * soft, type: 'bandpass', freq: 1500 - soft * 700, freqEnd: 800 - soft * 250, q: 0.7, attack: 0.07 });
    this.burst({ dur: 0.045, gain: 0.05, type: 'bandpass', freq: 1900 - soft * 800, q: 1.2, delay: 0.05 });
  }

  /** Air under you on a trick: a short whoosh. */
  whoosh() {
    if (!this.on) return;
    this.burst({ dur: 0.35, gain: 0.16, type: 'bandpass', freq: 700, freqEnd: 2200, q: 1.2 });
  }

  /** A trick lands clean: two quick notes, higher for a bigger combo. */
  stomp(combo: number) {
    if (!this.on) return;
    const f = 520 * Math.pow(1.122, Math.min(6, combo));
    this.tone(f, 0.07, 0.12, 'triangle');
    this.tone(f * 1.5, 0.07, 0.18, 'triangle', 0.09);
  }

  /** A wipeout: a thump into the snow and a spray of it. */
  crash() {
    if (!this.on) return;
    this.tone(70, 0.4, 0.35, 'sine', 0, 0.5);
    this.burst({ dur: 0.6, gain: 0.3, type: 'lowpass', freq: 1400, freqEnd: 300 });
  }

  bump(hard: number) {
    if (!this.on) return;
    this.tone(90, Math.min(0.6, hard * 0.05), 0.25, 'sine', 0, 0.5);
    this.burst({ dur: 0.15, gain: Math.min(0.4, hard * 0.04), type: 'bandpass', freq: 900 });
  }

  /**
   * Continuous sound for this frame. `engine`: sled 0..1 throttle, `speed` m/s; `rotor` 0..1;
   * `hiss` 0..1 (snow under you); `rumble` 0..1 (avalanche) and `rumbleDist` (m, to the nearest moving
   * snow); `fire` 0..1 (by the hearth); `beacon`: the transceiver's reading while searching; `pant`
   * 0..1 (Koda puffed and close); `score`: what the music follows.
   */
  update(
    dt: number,
    o: {
      engine: number;
      speed: number;
      rotor: number;
      hiss: number;
      carve?: number;
      wind: number;
      rumble: number;
      rumbleDist?: number;
      fire: number;
      outdoors: number;
      day?: number;
      talking?: boolean;
      intensity?: Intensity;
      beacon?: { stage: string; distance: number } | null;
      pant?: number;
      score?: ScoreInput;
    },
  ) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const day = o.day ?? 1;
    const sc = o.score ? score(o.score) : null;
    if (o.intensity !== undefined) this.files?.setIntensity(o.intensity);
    if (sc) {
      this.dark = sc.dark;
      this.musicLp.frequency.setTargetAtTime(sc.cutoff, t, o.score?.slow ? 0.08 : 1.2);
      this.stormGain.gain.setTargetAtTime(sc.storm * 0.06, t, 2.5);
      this.tensionLevel += (sc.tension - this.tensionLevel) * Math.min(1, dt * 0.3);
    }
    // the music dips under a voice on the radio and comes back after; quieter and lower at night
    this.duck += ((o.talking ? 0.5 : 1) - this.duck) * Math.min(1, dt * (o.talking ? 6 : 0.8));
    this.music.gain.setTargetAtTime(busGains(this.mix).music * this.duck * (0.7 + 0.3 * day), t, 0.25);
    // the danger pulse: a low double heartbeat, slower the calmer it is; only once the danger is up
    if (this.tensionLevel > 0.05 && this.mix.music > 0) {
      this.pulseTimer -= dt;
      if (this.pulseTimer < 0) {
        this.pulseTimer = 2.4 - this.tensionLevel * 0.9;
        const g = 0.09 * this.tensionLevel;
        this.tone(55, g, 0.45, 'sine', 0, 0.85, this.music);
        this.tone(55, g * 0.6, 0.4, 'sine', 0.32, 0.85, this.music);
      }
    }
    this.turbineGain.gain.setTargetAtTime(o.rotor * o.rotor * 0.018, t, 0.3);
    this.turbine.frequency.setTargetAtTime(600 + o.rotor * 1500, t, 0.6);
    this.engGain.gain.setTargetAtTime(o.engine > 0 ? 0.05 + o.engine * 0.07 : 0, t, 0.08);
    const rpm = 42 + o.speed * 5 + o.engine * 30;
    this.engOsc.frequency.setTargetAtTime(rpm, t, 0.1);
    this.engOsc2.frequency.setTargetAtTime(rpm / 2, t, 0.1);
    this.engFilter.frequency.setTargetAtTime(400 + o.engine * 900 + o.speed * 20, t, 0.1);
    this.rotorGain.gain.setTargetAtTime(o.rotor * 0.5, t, 0.2);
    // blade slap: the chop quickens with the rotor and a little with airspeed
    this.rotorLfo.frequency.setTargetAtTime(o.rotor * (11 + Math.min(3, o.speed * 0.06)), t, 0.3);
    this.rotorFilter.frequency.setTargetAtTime(220 + o.rotor * 80 + Math.min(120, o.speed * 2.5), t, 0.3);
    // a carve: louder, lower and grittier as the edges bite into a turn at speed
    const carve = o.carve ?? 0;
    this.hissGain.gain.setTargetAtTime(o.hiss * (0.08 + carve * 0.09), t, 0.08);
    this.hissFilter.frequency.setTargetAtTime(3200 - carve * 1700, t, 0.08);
    this.hissFilter.Q.value = 0.6 + carve * 1.4;
    // the edges biting at the start of a hard turn: a short scrape
    if (carve > 0.55 && this.lastCarve <= 0.55 && o.hiss > 0.3 && this.on) this.burst({ dur: 0.28, gain: 0.07 * o.hiss, type: 'bandpass', freq: 1800, freqEnd: 900, q: 1.8, attack: 0.02 });
    this.lastCarve = carve;
    this.windGain.gain.setTargetAtTime((0.03 + o.wind * 0.14 + Math.min(0.12, o.speed * 0.004)) * o.outdoors, t, 0.4);
    this.windFilter.frequency.setTargetAtTime(280 + o.wind * 500 + o.speed * 12, t, 0.4);
    // the wind bed: always a breath of it outdoors at altitude, a roar in a storm
    this.files?.setWind(this.on ? (0.18 + o.wind * 0.75) * o.outdoors : 0);
    // the avalanche: a slide across the valley is a distant grumble, one on top of you a roar
    const rf = falloff(o.rumbleDist ?? 60, 120, 2500);
    this.rumbleGain.gain.setTargetAtTime(o.rumble * 0.9 * Math.max(0.12, rf.gain), t, 0.3);
    this.fireGain.gain.setTargetAtTime(o.fire * 0.05, t, 0.3);
    if (o.fire > 0.1) {
      this.crackleTimer -= dt;
      if (this.crackleTimer < 0) {
        this.crackleTimer = 0.05 + Math.random() * 0.4;
        if (this.on) this.burst({ dur: 0.02, gain: 0.06 * o.fire, type: 'highpass', freq: 2500 + Math.random() * 3000 });
      }
    }
    // the transceiver: a beep that races as you close in, higher on the last metres
    // (scheduled a quarter second ahead on the audio clock, so a slow frame never breaks the rhythm)
    if (o.beacon && this.on) {
      if (this.beaconTimer < t - 0.5) this.beaconTimer = t + 0.02;
      const none = o.beacon.stage === 'none' || o.beacon.stage === 'signal';
      while (this.beaconTimer < t + 0.25) {
        const at = this.beaconTimer - t;
        this.beeps++;
        if (none) this.tone(1480, 0.015, 0.03, 'square', at);
        else this.tone(beaconPitch(o.beacon.stage, o.beacon.distance), 0.045, 0.07, 'square', at);
        this.beaconTimer += beaconInterval(o.beacon.stage, o.beacon.distance);
      }
    } else this.beaconTimer = 0;
    // Koda panting after a run, close by
    if ((o.pant ?? 0) > 0.05 && this.on) {
      this.pantTimer -= dt;
      if (this.pantTimer <= 0) {
        this.pantTimer = 0.17 + Math.random() * 0.03;
        this.breath(o.pant!);
      }
    }
    // the radio now and then, outdoors and quiet: other crews talking across the valley
    this.chatterTimer -= dt;
    if (this.chatterTimer < 0) {
      this.chatterTimer = 35 + Math.random() * 50;
      if (this.on && !o.talking && o.outdoors > 0.5 && o.rumble < 0.1) this.distantChatter();
    }
    this.chordTimer -= dt;
    if (this.chordTimer < 0) {
      this.chordTimer = 9;
      this.nextChord();
    }
    // now and then a few notes over the pads, from the chord in play (daytime, outdoors, calm)
    this.bellTimer -= dt;
    if (this.bellTimer < 0) {
      this.bellTimer = 5 + Math.random() * 9;
      if (this.mix.music > 0 && !this.files?.themeOn && day > 0.3 && o.rumble < 0.1) {
        const scale = [587.33, 659.25, 739.99, 880, 987.77, 1174.66];
        let k = Math.floor(Math.random() * scale.length);
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          k = Math.max(0, Math.min(scale.length - 1, k + (Math.random() < 0.5 ? -1 : 1)));
          this.bell(scale[k] * (day < 0.6 ? 0.5 : 1), i * (0.38 + Math.random() * 0.2));
        }
      }
    }
    this.birdTimer -= dt;
    // birds sing in daylight only
    if (this.birdTimer < 0 && o.outdoors > 0.5 && o.wind < 0.5 && day > 0.5) {
      this.birdTimer = 8 + Math.random() * 14;
      if (this.on) {
        const base = 2800 + Math.random() * 1200;
        for (let i = 0; i < 3; i++) this.tone(base * (1 + i * 0.08), 0.015, 0.08, 'sine', i * 0.11, 1.2, this.amb);
      }
    }
  }

  /** Two other crews on the band, faint: a squelch and a few words nobody here needed. */
  private distantChatter() {
    const sy = chatter('copy that, we are heading up to the top station now', Math.random);
    this.burst({ dur: 0.06, gain: 0.03, type: 'bandpass', freq: 2600, q: 2 });
    for (const s of sy) this.burst({ dur: s.dur, gain: 0.035 * s.gain, type: 'bandpass', freq: s.formant, q: 5, delay: 0.1 + s.at, attack: 0.012 });
  }

  /** A soft glockenspiel note into the music bus and its echo. */
  private bell(freq: number, delay: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 3.01;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    const g2 = ctx.createGain();
    g2.gain.value = 0.18;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(this.music);
    g.connect(this.echo);
    o.start(t);
    o2.start(t);
    o.stop(t + 1.9);
    o2.stop(t + 1.9);
  }

  stats() {
    return this.files?.stats() ? { ...this.files.stats(), state: this.ctx?.state, mix: this.mixNow, beeps: this.beeps } : null;
  }

  private meter: AnalyserNode | null = null;
  /** QA: the peak and RMS level (dBFS) leaving the master bus right now. */
  level(): { peak: number; rms: number } | null {
    if (!this.ctx) return null;
    if (!this.meter) {
      this.meter = this.ctx.createAnalyser();
      this.meter.fftSize = 2048;
      this.master.connect(this.meter);
    }
    const b = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(b);
    let pk = 0;
    let sq = 0;
    for (const v of b) {
      pk = Math.max(pk, Math.abs(v));
      sq += v * v;
    }
    const db = (x: number) => (x > 0 ? Math.round(20 * Math.log10(x) * 10) / 10 : -120);
    return { peak: db(pk), rms: db(Math.sqrt(sq / b.length)) };
  }

    suspend() {
    this.hidden = true;
    void this.ctx?.suspend();
  }

  resume() {
    this.hidden = false;
    void this.ctx?.resume();
  }
}
