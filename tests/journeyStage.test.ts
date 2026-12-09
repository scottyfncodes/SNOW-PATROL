import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../src/game/journey';
import { JourneyStage, type StageContext, type StageHost } from '../src/game/journeyStage';

// The staging side of the rides' moments: when the game needs the screen, the caption and the camera
// give it back at once.

function host() {
  const calls: string[] = [];
  const cam = new THREE.PerspectiveCamera(55, 1, 0.25, 7000);
  const h: StageHost = {
    scene: new THREE.Scene(),
    camera: cam,
    height: () => 0,
    slope: () => 0,
    particles: { emit: () => {} } as unknown as StageHost['particles'],
    sound: { bark: () => {}, howl: () => {}, caw: () => {}, gust: () => {}, rumble: () => {} },
    say: {
      radio: () => calls.push('radio'),
      place: () => calls.push('place'),
      toast: () => calls.push('toast'),
      hush: () => calls.push('hush'),
    },
  };
  return { h, calls };
}

const ctx: StageContext = { wind: 0, night: 0, rescue: false, radioFree: true, kodaAboard: true, lowTier: true, reducedMotion: false, chatter: null };

describe('journey stage', () => {
  it('a landmark leans the camera toward the view, and lets go the moment the game needs the screen', () => {
    const { h, calls } = host();
    const stage = new JourneyStage(h);
    const lm = LANDMARKS.find((l) => l.id === 'kessel-bowl')!;
    const r = { x: lm.x, y: 0, z: lm.z, heading: 0, speed: 15 };
    stage.start({ kind: 'landmark', landmark: lm }, r, ctx);
    expect(calls).toContain('place');
    let out = stage.update(1.5, r, ctx);
    expect(Math.abs(out.lean)).toBeGreaterThan(0.05);
    stage.hush();
    expect(calls).toContain('hush');
    out = stage.update(0.1, r, ctx);
    expect(out.lean).toBe(0);
    expect(stage.busy).toBe(false);
  });

  it('an animal already running finishes its run through a hush', () => {
    const { h, calls } = host();
    const stage = new JourneyStage(h);
    const r = { x: 400, y: 0, z: -400, heading: 0, speed: 15 };
    stage.start({ kind: 'hare' }, r, ctx);
    stage.update(0.5, r, ctx);
    stage.hush();
    expect(stage.busy).toBe(true);
    expect(calls).not.toContain('hush');
    for (let i = 0; i < 100; i++) stage.update(0.05, r, ctx);
    expect(stage.busy).toBe(false);
    expect(h.scene.children.length).toBe(0);
  });
});

describe('journey animals', () => {
  // each mesh is one draw call (two if it casts a shadow); the low tier's budget for a moment is 25
  const calls = (g: THREE.Object3D) => {
    let n = 0;
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) n += o.castShadow ? 2 : 1;
    });
    return n;
  };
  it('the elk, the raven and the hare each draw in a handful of calls', async () => {
    const { Elk, Hare, Raven } = await import('../src/render/wildlife');
    const elk = calls(new Elk(true).group);
    const raven = calls(new Raven().group);
    const hare = calls(new Hare().group);
    expect(elk).toBeLessThanOrEqual(25);
    expect(raven).toBeLessThanOrEqual(25);
    expect(hare).toBeLessThanOrEqual(25);
  });
});
