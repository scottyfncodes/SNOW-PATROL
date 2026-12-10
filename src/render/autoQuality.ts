import type { Preset } from './rig';

/** Frames per judgement: about four seconds of play at 60 frames a second. */
export const AUTO_WINDOW = 240;
/** Full has to hold 40 frames a second (25 ms) on nineteen frames in twenty, or Auto steps it down. */
export const AUTO_SLOW_MS = 25;

/**
 * Auto's judge. It watches play frames (wall time, never panels or the title) and steps Full down to
 * Balanced, once, when Full cannot hold 40 frames a second on nineteen frames in twenty, or when the
 * render scale has already had to drop to keep up. A smaller shadow map and pixel ratio keep the picture
 * sharper than drawing Full at a lowered scale. It never steps up and never goes below Balanced: past
 * that the render scale (Rig.adapt) does the work, and Battery's frame cap is the player's choice.
 */
export class AutoQuality {
  private frames: number[] = [];
  /** why Auto chose what it did, for the stats readout and the benchmark's results */
  reason: string;

  constructor(public preset: Preset) {
    this.reason = preset === 'full' ? 'started on Full (large screen)' : 'started on Balanced (phone or small screen)';
  }

  /** One play frame. Returns the preset to switch to, or null to stay. */
  sample(frameMs: number, renderScale: number): Preset | null {
    if (this.preset !== 'full') return null;
    this.frames.push(frameMs);
    if (this.frames.length < AUTO_WINDOW) return null;
    const sorted = this.frames.sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    this.frames = [];
    if (p95 <= AUTO_SLOW_MS && renderScale >= 1) return null;
    this.preset = 'balanced';
    this.reason = renderScale < 1 ? `stepped down to Balanced: Full needed a ${Math.round(renderScale * 100)}% render scale` : `stepped down to Balanced: Full ran ${p95.toFixed(1)} ms at p95`;
    return this.preset;
  }

  /** Start the window again (after a teleport, a load or a panel, whose frames say nothing about play). */
  reset() {
    this.frames = [];
  }
}

/**
 * Whether a display frame is skipped under a frame cap (0: none). A few milliseconds' grace, so a 60 Hz
 * screen draws every other frame for 30 a second, and a 120 Hz one every fourth, rather than drifting.
 */
export const skipFrame = (sinceLastMs: number, maxFps: number) => maxFps > 0 && sinceLastMs < 1000 / maxFps - 4;
