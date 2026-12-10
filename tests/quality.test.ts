import { describe, expect, it } from 'vitest';
import { AUTO_SLOW_MS, AUTO_WINDOW, AutoQuality, skipFrame } from '../src/render/autoQuality';
import { presetQuality } from '../src/render/rig';
import { migrateSettings, newProfile } from '../src/progress/profile';

const run = (a: AutoQuality, ms: (i: number) => number, scale = 1, n = AUTO_WINDOW) => {
  let out = null;
  for (let i = 0; i < n; i++) out = a.sample(ms(i), scale) ?? out;
  return out;
};

describe('graphics presets', () => {
  it('Balanced and Full keep the budgets the phone and desktop tiers had', () => {
    expect(presetQuality('balanced', 3)).toMatchObject({ tier: 'low', pixelRatio: 1.5, shadowSize: 1024, trees: 0.55, fx: true, maxFps: 0 });
    expect(presetQuality('full', 3)).toMatchObject({ tier: 'high', pixelRatio: 2, shadowSize: 2048, trees: 1, fx: true, maxFps: 0 });
  });
  it('Battery is the old Light look at 30 frames a second', () => {
    expect(presetQuality('battery', 3)).toMatchObject({ tier: 'low', pixelRatio: 1.5, fx: false, maxFps: 30 });
  });
  it('a screen below the cap is never drawn above its own pixel ratio', () => {
    expect(presetQuality('full', 1).pixelRatio).toBe(1);
  });
});

describe('Auto', () => {
  it('keeps Full while it holds 40 frames a second', () => {
    const a = new AutoQuality('full');
    expect(run(a, () => 16.7)).toBeNull();
    // a few hitches (under one frame in twenty) are not a verdict
    expect(run(a, (i) => (i % 25 === 0 ? 80 : 17))).toBeNull();
    expect(a.preset).toBe('full');
  });
  it('steps Full down to Balanced when nineteen frames in twenty are not under 25 ms', () => {
    const a = new AutoQuality('full');
    expect(run(a, (i) => (i % 10 === 0 ? AUTO_SLOW_MS + 5 : 16.7))).toBe('balanced');
    expect(a.reason).toMatch(/30\.0 ms at p95/);
  });
  it('steps down when the render scale has already had to drop, before blurring the picture further', () => {
    const a = new AutoQuality('full');
    expect(run(a, () => 18, 0.8)).toBe('balanced');
    expect(a.reason).toMatch(/80% render scale/);
  });
  it('judges a whole window, never a part of one', () => {
    const a = new AutoQuality('full');
    expect(run(a, () => 60, 1, AUTO_WINDOW - 1)).toBeNull();
    a.reset();
    expect(run(a, () => 16.7, 1, AUTO_WINDOW)).toBeNull();
  });
  it('steps down once, and never below Balanced', () => {
    const a = new AutoQuality('full');
    run(a, () => 60);
    expect(a.preset).toBe('balanced');
    expect(run(a, () => 60)).toBeNull();
    expect(new AutoQuality('balanced').sample(200, 0.6)).toBeNull();
  });
});

describe('the Graphics setting in old saves', () => {
  const base = newProfile().settings;
  it('Light becomes Battery and the old Full stays Full', () => {
    expect(migrateSettings({ quality: 'low' }, base).quality).toBe('battery');
    expect(migrateSettings({ quality: 'high' }, base).quality).toBe('full');
    expect(migrateSettings({ quality: 'auto' }, base).quality).toBe('auto');
    expect(migrateSettings({ quality: 'balanced' }, base).quality).toBe('balanced');
  });
  it('anything unknown falls back to Auto', () => {
    expect(migrateSettings({ quality: 'ultra' }, base).quality).toBe('auto');
    expect(migrateSettings({}, base).quality).toBe('auto');
  });
});

describe('the Battery frame cap', () => {
  const drawn = (hz: number, cap: number, jitter = 0) => {
    let last = 0;
    let n = 0;
    for (let i = 1; i <= hz; i++) {
      const t = (i * 1000) / hz + (i % 2 ? jitter : -jitter);
      if (skipFrame(t - last, cap)) continue;
      last = t;
      n++;
    }
    return n;
  };
  it('draws 30 frames a second on a 60 Hz and a 120 Hz screen, even with jittery vsync', () => {
    expect(drawn(60, 30)).toBe(30);
    expect(drawn(120, 30)).toBe(30);
    expect(drawn(60, 30, 1.5)).toBe(30);
  });
  it('draws every frame with no cap', () => {
    expect(drawn(120, 0)).toBe(120);
  });
});
