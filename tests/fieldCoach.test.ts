import { describe, expect, it } from 'vitest';
import { FIELD_IDS, fieldCoach, fieldLearned, type FieldId, type FieldState } from '../src/game/coach';
import { mission } from '../src/missions/catalog';
import { migrate, newProfile } from '../src/progress/profile';

// The field lessons: the first flight, the first time on skis and the first avalanche-control job each
// teach themselves, one prompt at a time, beside the control, gone for good once done.

const base: FieldState = {
  device: 'touch',
  mode: 'foot',
  step: '',
  stepT: 0,
  action: null,
  agl: 0,
  flown: 0,
  hoverT: 0,
  assist: false,
  padDist: Infinity,
  speed: 0,
  skied: 0,
  carveT: 0,
  uphill: false,
  climbed: 0,
  braking: false,
  stopped: false,
  pops: 0,
  choose: false,
  charges: 0,
  fire: 'none',
  fired: false,
};

/** Run the lessons the way the game does: learned ones go into `seen` and never come back. */
function frame(s: FieldState, seen: Set<FieldId>) {
  for (const id of FIELD_IDS) if (fieldLearned(id, s)) seen.add(id);
  return fieldCoach(s, seen);
}

describe('the first flight', () => {
  it('on the pad: lift off, beside the Climb button', () => {
    const p = frame({ ...base, mode: 'heli' }, new Set());
    expect(p?.id).toBe('heli-climb');
    expect(p?.anchor).toBe('climb');
    expect(p?.text).toMatch(/Climb/);
    expect(frame({ ...base, mode: 'heli', device: 'keys' }, new Set())?.text).toMatch(/R or Shift/);
  });

  it('once up, flying; once flown, nothing until the job asks', () => {
    const seen = new Set<FieldId>();
    frame({ ...base, mode: 'heli', agl: 8 }, seen);
    expect(seen.has('heli-climb')).toBe(true);
    expect(frame({ ...base, mode: 'heli', agl: 8 }, seen)?.id).toBe('heli-fly');
    expect(frame({ ...base, mode: 'heli', agl: 30, flown: 200 }, seen)).toBeNull();
    expect(seen.has('heli-fly')).toBe(true);
  });

  it('a scan asks for a hover after two seconds, in words that fit the assist', () => {
    const seen = new Set<FieldId>(['heli-climb', 'heli-fly']);
    expect(frame({ ...base, mode: 'heli', agl: 20, step: 'scan', stepT: 1 }, seen)).toBeNull();
    const on = frame({ ...base, mode: 'heli', agl: 20, step: 'scan', stepT: 3, assist: true }, seen);
    expect(on?.id).toBe('heli-hover');
    expect(on?.text).toMatch(/Let go/);
    const off = frame({ ...base, mode: 'heli', agl: 20, step: 'scan', stepT: 3, assist: false }, seen);
    expect(off?.text).toMatch(/Settings has a hover assist/);
    frame({ ...base, mode: 'heli', agl: 20, step: 'scan', stepT: 6, hoverT: 2.5 }, seen);
    expect(seen.has('heli-hover')).toBe(true);
  });

  it('landing: near the pad, hold Descend; learned on touching down on it', () => {
    const seen = new Set<FieldId>(['heli-climb', 'heli-fly']);
    expect(frame({ ...base, mode: 'heli', agl: 30, step: 'land', padDist: 300 }, seen)).toBeNull();
    const p = frame({ ...base, mode: 'heli', agl: 30, step: 'land', padDist: 60 }, seen);
    expect(p?.id).toBe('heli-land');
    expect(p?.anchor).toBe('descend');
    expect(p?.text).toMatch(/Descend/);
    // set down off the pad: not yet
    frame({ ...base, mode: 'heli', agl: 0, step: 'land', padDist: 40 }, seen);
    expect(seen.has('heli-land')).toBe(false);
    frame({ ...base, mode: 'heli', agl: 0, step: 'land', padDist: 6 }, seen);
    expect(seen.has('heli-land')).toBe(true);
  });

  it('walks the Eyes on Kessel Bowl flight in order: lift off, fly, hover to scan, land', () => {
    expect(mission('survey').steps.map((s) => s.kind)).toEqual(['mount', 'goto', 'scan', 'land']);
    const seen = new Set<FieldId>();
    const shown: string[] = [];
    const go = (s: Partial<FieldState>) => {
      const p = frame({ ...base, mode: 'heli', ...s }, seen);
      if (p && shown[shown.length - 1] !== p.id) shown.push(p.id);
    };
    go({ step: 'mount' });
    go({ step: 'goto', agl: 10 });
    go({ step: 'goto', agl: 40, flown: 400 });
    go({ step: 'scan', agl: 25, flown: 900, stepT: 3, assist: true });
    go({ step: 'scan', agl: 25, flown: 900, stepT: 8, hoverT: 3 });
    go({ step: 'land', agl: 40, flown: 1500, padDist: 50 });
    go({ step: 'land', agl: 0, flown: 1600, padDist: 3 });
    expect(shown).toEqual(['heli-climb', 'heli-fly', 'heli-hover', 'heli-land']);
    expect([...seen].sort()).toEqual(['heli-climb', 'heli-fly', 'heli-hover', 'heli-land']);
  });
});

describe('the first time on skis', () => {
  it('standing still: skate; learned after thirty metres', () => {
    const seen = new Set<FieldId>();
    expect(frame({ ...base, mode: 'skis' }, seen)?.id).toBe('ski-skate');
    frame({ ...base, mode: 'skis', skied: 40, speed: 3 }, seen);
    expect(seen.has('ski-skate')).toBe(true);
    expect(frame({ ...base, mode: 'skis', skied: 40 }, seen)).toBeNull();
  });

  it('a skier slowed by their own hockey stop is not stuck: no skate prompt while the stick is held back', () => {
    const seen = new Set<FieldId>();
    expect(frame({ ...base, mode: 'skis', speed: 0.8, braking: true }, seen)).toBeNull();
    expect(frame({ ...base, mode: 'skis', speed: 0.8 }, seen)?.id).toBe('ski-skate');
  });

  it('carve, then stop, then jump: each only once the one before it is known', () => {
    const seen = new Set<FieldId>(['ski-skate']);
    expect(frame({ ...base, mode: 'skis', speed: 10 }, seen)?.id).toBe('ski-carve');
    frame({ ...base, mode: 'skis', speed: 10, carveT: 3 }, seen);
    expect(frame({ ...base, mode: 'skis', speed: 6, carveT: 3 }, seen)).toBeNull();
    expect(frame({ ...base, mode: 'skis', speed: 10, carveT: 3 }, seen)?.id).toBe('ski-stop');
    frame({ ...base, mode: 'skis', speed: 0, carveT: 3, stopped: true }, seen);
    const j = frame({ ...base, mode: 'skis', speed: 7, carveT: 3, stopped: true }, seen);
    expect(j?.id).toBe('ski-jump');
    expect(j?.anchor).toBe('jump');
    frame({ ...base, mode: 'skis', speed: 7, pops: 1 }, seen);
    expect(seen.has('ski-jump')).toBe(true);
    expect(frame({ ...base, mode: 'skis', speed: 12 }, seen)).toBeNull();
  });

  it('a stop is taught in the words for each input', () => {
    const seen = new Set<FieldId>(['ski-skate', 'ski-carve']);
    expect(frame({ ...base, mode: 'skis', speed: 10 }, seen)?.text).toMatch(/Pull back/);
    expect(frame({ ...base, mode: 'skis', speed: 10, device: 'keys' }, seen)?.text).toMatch(/^S for a hockey stop/);
  });
});

describe('the first avalanche-control job', () => {
  it('Controlled Release: set a charge on each marked slope; learned with the first', () => {
    const seen = new Set<FieldId>();
    expect(frame({ ...base, step: 'charges' }, seen)?.id).toBe('ctl-charge');
    frame({ ...base, step: 'charges', charges: 1 }, seen);
    expect(seen.has('ctl-charge')).toBe(true);
  });

  it('a bowl you read yourself asks for your judgement instead', () => {
    const p = frame({ ...base, step: 'charges', choose: true }, new Set());
    expect(p?.id).toBe('ctl-read');
    expect(p?.text).toMatch(/judge/);
  });

  it('too close: get clear (the compass points to the ridge); clear: hold Fire', () => {
    const seen = new Set<FieldId>(['ctl-charge']);
    const c = frame({ ...base, step: 'fire', charges: 2, fire: 'too-close' }, seen);
    expect(c?.id).toBe('ctl-clear');
    expect(c?.anchor).toBe('compass');
    const f = frame({ ...base, step: 'fire', charges: 2, fire: 'ready', action: 'fire' }, seen);
    expect(seen.has('ctl-clear')).toBe(true);
    expect(f?.id).toBe('ctl-fire');
    expect(f?.anchor).toBe('action');
    frame({ ...base, step: 'watch', charges: 2, fired: true }, seen);
    expect(seen.has('ctl-fire')).toBe(true);
  });

  it('walking about with no control step asks nothing', () => {
    expect(frame({ ...base }, new Set())).toBeNull();
    expect(frame({ ...base, step: 'goto' }, new Set())).toBeNull();
    expect(frame({ ...base, mode: 'sled', speed: 12 }, new Set())).toBeNull();
  });
});

describe('the field lessons', () => {
  it('once learned, a lesson never comes back', () => {
    for (const id of FIELD_IDS) {
      const seen = new Set<FieldId>(FIELD_IDS.filter((x) => x !== id));
      seen.add(id);
      const states: Partial<FieldState>[] = [
        { mode: 'heli' },
        { mode: 'heli', agl: 10 },
        { mode: 'heli', agl: 10, step: 'scan', stepT: 5 },
        { mode: 'heli', agl: 10, step: 'land', padDist: 20 },
        { mode: 'skis' },
        { mode: 'skis', speed: 12 },
        { mode: 'skis', uphill: true },
        { step: 'charges' },
        { step: 'fire', fire: 'too-close', charges: 1 },
        { step: 'fire', fire: 'ready', action: 'fire', charges: 1 },
      ];
      for (const s of states) expect(frame({ ...base, ...s }, new Set(seen))).toBeNull();
    }
  });

  it('every lesson has words for touch, keys and a pad, short enough to read at a glance', () => {
    const at: [FieldId, Partial<FieldState>, FieldId[]][] = [
      ['heli-climb', { mode: 'heli' }, []],
      ['heli-fly', { mode: 'heli', agl: 10 }, []],
      ['heli-hover', { mode: 'heli', agl: 10, step: 'scan', stepT: 5, assist: true }, ['heli-fly']],
      ['heli-land', { mode: 'heli', agl: 10, step: 'land', padDist: 40 }, ['heli-fly']],
      ['ski-skate', { mode: 'skis' }, []],
      ['ski-carve', { mode: 'skis', speed: 10 }, []],
      ['ski-stop', { mode: 'skis', speed: 10 }, ['ski-carve']],
      ['ski-jump', { mode: 'skis', speed: 10 }, ['ski-carve', 'ski-stop']],
      ['ski-skin', { mode: 'skis', uphill: true }, []],
      ['ctl-charge', { step: 'charges' }, []],
      ['ctl-read', { step: 'charges', choose: true }, []],
      ['ctl-clear', { step: 'fire', fire: 'too-close', charges: 1 }, []],
      ['ctl-fire', { step: 'fire', fire: 'ready', action: 'fire', charges: 1 }, []],
    ];
    expect(at.map((a) => a[0]).sort()).toEqual([...FIELD_IDS].sort());
    for (const [id, s, known] of at) {
      for (const device of ['touch', 'keys', 'pad'] as const) {
        const p = frame({ ...base, ...s, device }, new Set(known));
        expect(p?.id).toBe(id);
        expect(p!.text.length).toBeGreaterThan(8);
        expect(p!.text.length).toBeLessThanOrEqual(60);
      }
    }
  });

  it('a new patrol has learned none; a save keeps only real lessons', () => {
    expect(newProfile().lessons).toEqual([]);
    expect(migrate({ tutorial: 'done', lessons: ['heli-climb', 'nonsense', 3] }).lessons).toEqual(['heli-climb']);
  });

  it('a save from before the lessons is credited with what it has already done', () => {
    const flown = migrate({ completed: { rounds: 1, survey: 1 } }).lessons;
    expect(flown).toContain('heli-land');
    expect(flown).not.toContain('ski-carve');
    expect(flown).not.toContain('ctl-fire');
    const all = migrate({ completed: { survey: 1, release: 1 }, trickPoints: 400 }).lessons;
    // (all but the climbing skins: they are newer than any such save)
    expect([...all].sort()).toEqual(FIELD_IDS.filter((id) => id !== 'ski-skin').sort());
    expect(migrate({ completed: { rounds: 1 } }).lessons).toEqual([]);
  });
});
