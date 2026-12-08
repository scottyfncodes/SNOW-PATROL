import { describe, expect, it } from 'vitest';
import { beaconInterval, beaconPitch, busGains, chatter, DEFAULT_MIX, falloff, score, sliderGain, type ScoreInput } from '../src/audio/mix';
import { migrate, migrateSettings, mixOf, newProfile } from '../src/progress/profile';
import { mulberry32 } from '../src/sim/noise';

const calm: ScoreInput = { intensity: 0, snow: 0, wind: 0.1, cloud: 0.1, day: 1, danger: 1, indoors: false };

describe('the mixer', () => {
  it('a slider is silent at 0, full at 1, and its middle is well below half the gain', () => {
    expect(sliderGain(0)).toBe(0);
    expect(sliderGain(1)).toBe(1);
    expect(sliderGain(0.5)).toBeCloseTo(0.25);
    expect(sliderGain(NaN)).toBe(0);
    expect(sliderGain(7)).toBe(1);
  });

  it('mute silences the master and nothing else changes', () => {
    const on = busGains(DEFAULT_MIX);
    const off = busGains({ ...DEFAULT_MIX, muted: true });
    expect(off.master).toBe(0);
    expect(off.music).toBe(on.music);
    expect(on.master).toBeGreaterThan(0);
  });

  it('the music sits under the effects at the same slider position', () => {
    const g = busGains({ master: 1, music: 1, sfx: 1, muted: false });
    expect(g.music).toBeLessThan(g.sfx);
  });
});

describe('settings from older saves', () => {
  it('Sound off becomes the effects slider at 0, Music off the music slider at 0', () => {
    const s = migrateSettings({ sound: false, music: true, look: 1.5 }, newProfile().settings);
    expect(s.volSfx).toBe(0);
    expect(s.volMusic).toBe(DEFAULT_MIX.music);
    expect(s.look).toBe(1.5);
    expect('sound' in s).toBe(false);
    expect('music' in s).toBe(false);
  });

  it('a slider out of range or not a number is put back in range', () => {
    const s = migrateSettings({ volMaster: 3, volMusic: 'loud', volSfx: -1 }, newProfile().settings);
    expect(s.volMaster).toBe(1);
    expect(s.volMusic).toBe(DEFAULT_MIX.music);
    expect(s.volSfx).toBe(0);
  });

  it('a whole old save keeps its choice and the mix follows it', () => {
    const p = migrate({ settings: { sound: true, music: false } });
    expect(mixOf(p.settings)).toEqual({ master: DEFAULT_MIX.master, music: 0, sfx: DEFAULT_MIX.sfx, muted: false });
  });
});

describe('the score', () => {
  it('a calm sunny patrol: the theme alone, bright, no storm, no pulse', () => {
    const s = score(calm);
    expect(s.storm).toBe(0);
    expect(s.tension).toBe(0);
    expect(s.mission).toBe(0);
    expect(s.cutoff).toBeGreaterThan(8000);
    expect(s.dark).toBe(0);
  });

  it('a storm brings the storm bed in and darkens the key', () => {
    const s = score({ ...calm, snow: 0.9, wind: 0.9, cloud: 1 });
    expect(s.storm).toBeGreaterThan(0.8);
    expect(s.dark).toBeGreaterThan(0.5);
    expect(s.cutoff).toBeLessThan(score(calm).cutoff);
  });

  it('the pulse follows the danger rating: nothing at 2, all of it at 5', () => {
    expect(score({ ...calm, danger: 2 }).tension).toBe(0);
    expect(score({ ...calm, danger: 3 }).tension).toBeCloseTo(1 / 3);
    expect(score({ ...calm, danger: 5 }).tension).toBe(1);
  });

  it('night darkens and closes the filter; indoors is behind a wall', () => {
    expect(score({ ...calm, day: 0 }).dark).toBe(1);
    expect(score({ ...calm, day: 0 }).cutoff).toBeLessThan(4500);
    expect(score({ ...calm, indoors: true }).cutoff).toBeLessThanOrEqual(1400);
  });

  it('an emergency layers in and pushes the weather beds back so the rescue reads', () => {
    const storm = { ...calm, snow: 1, wind: 1, danger: 5 };
    const e = score({ ...storm, intensity: 2 });
    expect(e.emergency).toBeGreaterThan(0);
    expect(e.mission).toBeGreaterThan(0);
    expect(e.storm).toBeLessThan(score(storm).storm);
    expect(e.tension).toBeLessThan(score(storm).tension);
  });

  it('slow motion pulls the music under water', () => {
    expect(score({ ...calm, slow: 1 }).cutoff).toBeLessThan(1000);
  });
});

describe('the transceiver', () => {
  it('beeps faster the closer you get, never faster than the fine search', () => {
    const ds = [50, 30, 15, 8, 4, 2, 0.5];
    const iv = ds.map((d) => beaconInterval('coarse', d));
    for (let i = 1; i < iv.length; i++) expect(iv[i]).toBeLessThanOrEqual(iv[i - 1]);
    expect(iv[0]).toBeGreaterThan(0.9);
    expect(iv[iv.length - 1]).toBeLessThan(0.2);
    expect(Math.min(...iv)).toBeGreaterThanOrEqual(0.16);
  });

  it('no signal is a slow search tick at its own pitch; the fine search is higher', () => {
    expect(beaconInterval('signal', 0)).toBeGreaterThan(1);
    expect(beaconPitch('fine', 1)).toBeGreaterThan(beaconPitch('coarse', 20));
    expect(beaconPitch('signal', 0)).toBeLessThan(beaconPitch('coarse', 20));
  });
});

describe('distance', () => {
  it('falls off past the reference distance, loses its top end, and arrives late', () => {
    const near = falloff(10);
    const mid = falloff(300);
    const far = falloff(1400);
    expect(near.gain).toBeGreaterThan(0.95);
    expect(mid.gain).toBeLessThan(near.gain);
    expect(far.gain).toBeLessThan(mid.gain);
    expect(far.lowpass).toBeLessThan(mid.lowpass);
    expect(mid.delay).toBeCloseTo(300 / 340);
    expect(falloff(2000).gain).toBe(0);
    expect(falloff(Infinity).gain).toBe(0);
  });
});

describe('radio chatter', () => {
  it('is about as long as the line takes to read, capped, and never empty', () => {
    const r = mulberry32(7);
    const short = chatter('Round away.', r);
    const long = chatter('The Grauhorn weather station stopped transmitting overnight and the road crew want an update before the morning.', r);
    expect(short.length).toBeGreaterThan(0);
    expect(long.length).toBeGreaterThan(short.length);
    const end = long[long.length - 1];
    expect(end.at + end.dur).toBeLessThan(2);
    for (const s of long) expect(s.formant).toBeGreaterThanOrEqual(700);
  });
});
