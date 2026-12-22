import { describe, expect, it } from 'vitest';
import { CHATTER, chatterLine } from '../src/game/journey';
import { FINALE_ID, GRETA, GRETA_LOST, GRETA_SCARF, mission, MISSIONS } from '../src/missions/catalog';
import { currentStep, interact, interactables, newRun, tickRun, type Snapshot } from '../src/missions/runner';
import { available, beginLongNight, complete, done, LONG_NIGHT_FROM, migrate, newProfile, seasonDone, seasonProgress, seasonSummary } from '../src/progress/profile';
import { buildColliders } from '../src/world/station';
import { conditions } from '../src/world/weather';

// The season has a last chapter and an end: the storm, the night, Greta, and the card after it.
const story = MISSIONS.filter((m) => !m.dynamic);
const snap = (o: Partial<Snapshot>): Snapshot => ({ x: 0, z: 0, vehicle: 'foot', heliLanded: true, heliAgl: 0, heliYaw: 0, avalancheDone: false, ...o });

describe('the last chapter', () => {
  it('is the last of the story, and opens only when every other chapter is done', () => {
    expect(story[story.length - 1].id).toBe(FINALE_ID);
    const p = newProfile();
    for (const m of story.slice(0, -1)) {
      expect(available(p), `before ${m.id}`).not.toContain(FINALE_ID);
      complete(p, m.id);
    }
    expect(available(p)).toContain(FINALE_ID);
  });

  it('plays from the call to the clinic door: the sled, the scarf, Koda, first aid, the ride down', () => {
    const def = mission(FINALE_ID);
    const r = newRun(FINALE_ID);
    const at = (i: number) => (def.steps[i] as { at: { x: number; z: number } }).at;
    tickRun(r, snap({ vehicle: 'sled' }), 0.1);
    expect(r.step).toBe(1);
    // the helicopter does not count: the Kettle is reached on the sled
    tickRun(r, snap({ ...at(1), vehicle: 'heli' }), 0.1);
    expect(r.step).toBe(1);
    tickRun(r, snap({ ...at(1), vehicle: 'sled' }), 0.1);
    expect(currentStep(r)?.kind).toBe('track');
    // Koda has nothing to follow until he has the scarf
    tickRun(r, snap({ ...GRETA_LOST }), 0.1);
    expect(r.step).toBe(2);
    expect(interactables(r).map((i) => i.id)).toEqual(['scent']);
    interact(r, 'scent');
    tickRun(r, snap({ x: GRETA_LOST.x + 2, z: GRETA_LOST.z }), 0.1);
    expect(r.step).toBe(3);
    interact(r, 'c-aid');
    expect(currentStep(r)?.kind).toBe('carry');
    interact(r, 'board');
    expect(r.passenger).toBe(true);
    tickRun(r, snap({ ...at(5), vehicle: 'foot' }), 0.1);
    expect(r.step).toBe(5);
    tickRun(r, snap({ ...at(5), vehicle: 'sled' }), 0.1);
    expect(r.step).toBe(6);
    expect(interact(r, 'c-handover').some((e) => e.type === 'complete')).toBe(true);
  });

  it("the scarf is by the Kettle's porch and Greta is found in the open, where the sled can reach her", () => {
    const solid = buildColliders();
    expect(Math.hypot(GRETA_SCARF.x - GRETA.x, GRETA_SCARF.z - GRETA.z)).toBeLessThan(10);
    for (const s of [GRETA_SCARF, GRETA_LOST, { x: GRETA_LOST.x + 4.5, z: GRETA_LOST.z + 2 }]) expect(solid.resolve(s.x, s.z, 0.6).hit).toBe(false);
    const trail = (mission(FINALE_ID).steps[2] as { trail: { x: number; z: number }[] }).trail;
    // the trail starts at the scarf and ends at her, with no long jump for Koda between its points
    expect(Math.hypot(trail[0].x - GRETA_SCARF.x, trail[0].z - GRETA_SCARF.z)).toBeLessThan(8);
    const end = trail[trail.length - 1];
    expect(Math.hypot(end.x - GRETA_LOST.x, end.z - GRETA_LOST.z)).toBeLessThan(5);
    for (let i = 1; i < trail.length; i++) expect(Math.hypot(trail[i].x - trail[i - 1].x, trail[i].z - trail[i - 1].z)).toBeLessThan(26);
  });
});

describe('the long night', () => {
  it('brings the storm and the dark with the call, and grounds the helicopter', () => {
    const p = newProfile();
    p.weather.minute = 10 * 60;
    beginLongNight(p);
    expect(p.weather.kind).toBe('whiteout');
    expect(p.weather.minute).toBe(LONG_NIGHT_FROM);
    const c = conditions(p.weather);
    expect(c.grounded).toBe(true);
    expect(c.light).toBeLessThan(0.25);
  });

  it('never turns the clock back: taken after dark, the hour stays as it is', () => {
    const p = newProfile();
    p.weather.minute = 21 * 60 + 30;
    beginLongNight(p);
    expect(p.weather.minute).toBe(21 * 60 + 30);
    // a second day's clock keeps its day
    p.weather.minute = 1440 + 9 * 60;
    beginLongNight(p);
    expect(p.weather.minute).toBe(1440 + LONG_NIGHT_FROM);
  });

  it('the storm blows out when Greta is safe, and the season is done', () => {
    const p = newProfile();
    for (const m of story.slice(0, -1)) complete(p, m.id);
    beginLongNight(p);
    p.active = newRun(FINALE_ID);
    expect(seasonDone(p)).toBe(false);
    const r = complete(p, FINALE_ID);
    expect(r.funds).toBe(mission(FINALE_ID).reward.funds);
    expect(p.weather.kind ?? null).toBeNull();
    expect(p.active).toBeNull();
    expect(seasonDone(p)).toBe(true);
    // nothing is taken away: the valley's repeat work is still there
    expect(done(p, 'release')).toBe(true);
  });

  it("a patrol day keeps its own weather, and a save left in the storm with no long night loads without it", () => {
    const p = newProfile();
    p.patrolDay = { plan: { calls: [] } } as unknown as typeof p.patrolDay;
    p.weather.kind = 'bluebird';
    beginLongNight(p);
    expect(p.weather.kind).toBe('bluebird');
    const q = newProfile();
    q.weather.kind = 'whiteout';
    expect(migrate(JSON.parse(JSON.stringify(q))).weather.kind ?? null).toBeNull();
    // mid-chapter, the storm is kept
    q.active = newRun(FINALE_ID);
    expect(migrate(JSON.parse(JSON.stringify(q))).weather.kind).toBe('whiteout');
  });
});

describe('the season', () => {
  it('counts its chapters', () => {
    const p = newProfile();
    expect(seasonProgress(p)).toEqual({ done: 0, of: story.length });
    complete(p, 'rounds');
    expect(seasonProgress(p).done).toBe(1);
  });

  it('sums up only what the patrol did', () => {
    const p = newProfile();
    for (const m of story) complete(p, m.id);
    p.played = 5400;
    const s = seasonSummary(p);
    const get = (l: string) => s.find((x) => x.label === l)?.value;
    expect(get('Chapters')).toBe(`${story.length} of ${story.length}`);
    expect(get('Kessel Bowl brought down')).toBe('once');
    expect(get('On the mountain')).toBe('1.5 hours');
    // nothing that never happened is listed
    expect(get('Dug out alive')).toBeUndefined();
    expect(get('Patrol days')).toBeUndefined();
    expect(get('Calls answered')).toBeUndefined();
    complete(p, 'tree');
    p.rescues = 2;
    const t = seasonSummary(p);
    expect(t.find((x) => x.label === 'Calls answered')?.value).toBe('1');
    expect(t.find((x) => x.label === 'Dug out alive')?.value).toBe('2');
  });

  it('nothing is heard from Greta while she is the one missing, and the storm is talked about before it comes', () => {
    const ctx = { mission: FINALE_ID as string | null, weather: 'whiteout', night: true, windy: true, done: story.slice(0, -1).map((m) => m.id) };
    for (let i = 0; i < 200; i++) expect(chatterLine(ctx as never, [], i / 200)?.who).not.toBe('Greta');
    const before = { ...ctx, mission: null, done: ['rounds', 'survey', 'supplies'] };
    const fits = CHATTER.filter((l) => !l.when || l.when(before as never)).map((l) => l.text);
    expect(fits.some((t) => /Something big is coming/.test(t))).toBe(true);
    const after = { ...ctx, mission: null, done: story.map((m) => m.id) };
    expect(CHATTER.filter((l) => !l.when || l.when(after as never)).some((l) => /Something big is coming|baking for the big storm/.test(l.text))).toBe(false);
  });
});
