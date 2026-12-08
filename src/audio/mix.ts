// The rules behind the sound, kept pure so they can be tested: the volume sliders, how the score
// follows the weather and the danger, the transceiver's beep rate, how distance dulls a sound, and the
// shape of the radio's chatter. audio.ts turns these numbers into nodes.

/** The three sliders (0..1) and the mute switch, as stored in the save. */
export interface Mix {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

export const DEFAULT_MIX: Mix = { master: 0.8, music: 0.7, sfx: 0.85, muted: false };

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/**
 * A slider's position to a gain. Ears hear loudness roughly logarithmically, so a linear slider
 * would do nothing over its top half and everything in its bottom few percent: a squared curve
 * spreads the change evenly along the slider (half way is about -12 dB) and 0 is true silence.
 */
export function sliderGain(v: number): number {
  const x = clamp01(v);
  return x * x;
}

/** The bus gains for a mix: master, music and effects (ambience rides with effects). */
export function busGains(m: Mix): { master: number; music: number; sfx: number } {
  return {
    master: m.muted ? 0 : sliderGain(m.master),
    // the theme sits under the action: full music slider is 0.5 of the effects' level
    music: sliderGain(m.music) * 0.5,
    sfx: sliderGain(m.sfx),
  };
}

/** What the score listens to, every frame. */
export interface ScoreInput {
  /** 0 patrol, 1 a call in hand, 2 the avalanche going or about to */
  intensity: 0 | 1 | 2;
  /** falling snow, wind, cloud 0..1 (weather.ts Conditions) */
  snow: number;
  wind: number;
  cloud: number;
  /** daylight 0..1 */
  day: number;
  /** avalanche danger 1..5 */
  danger: number;
  /** in the lodge or the garage */
  indoors: boolean;
  /** the slow-motion of a near miss, 0..1 */
  slow?: number;
}

/** The score's layers (gain 0..1 each), its brightness (lowpass on the music bus, Hz), and its pad's key. */
export interface Score {
  patrol: number;
  mission: number;
  emergency: number;
  /** a cold, low drone and a breathing noise swell: snow and wind */
  storm: number;
  /** a slow pulse under everything: the danger rating is high */
  tension: number;
  cutoff: number;
  /** 0 the open D major of a fine day, 1 the darker B minor of a storm or a night */
  dark: number;
}

/**
 * The score for a moment of play. The file theme (patrol / mission / emergency) carries the action; two
 * synthesised beds colour it: **storm** grows with the snow and wind, **tension** with the danger rating
 * (nothing at 1 or 2, then a third per level). Night and cloud darken the key and close the filter;
 * indoors the music is behind a wall. Emergency pushes the weather beds back so the rescue reads.
 */
export function score(i: ScoreInput): Score {
  const weather = clamp01(Math.max(i.snow, i.wind * 0.9) * 0.85 + i.cloud * 0.15);
  const storm = clamp01((weather - 0.25) / 0.6) * (i.intensity === 2 ? 0.5 : 1);
  const tension = clamp01((i.danger - 2) / 3) * (i.intensity === 2 ? 0.6 : 1);
  const night = 1 - clamp01(i.day);
  const dark = clamp01(Math.max(night, storm * 0.9));
  let cutoff = 9000 - night * 5200 - storm * 2400;
  if (i.indoors) cutoff = Math.min(cutoff, 1400);
  if (i.slow) cutoff = Math.min(cutoff, 9000 - 8200 * clamp01(i.slow));
  return {
    patrol: 1,
    mission: i.intensity >= 1 ? 0.9 : 0,
    emergency: i.intensity >= 2 ? 0.85 : 0,
    storm: storm * (i.indoors ? 0.35 : 1),
    tension,
    cutoff: Math.max(500, cutoff),
    dark,
  };
}

/**
 * The transceiver: seconds between beeps at `distance` metres. A real avalanche beacon beeps about once
 * a second at the edge of its range and races as you close in; the fine search (under 3 m) is a fast
 * double rate. No signal: a slow search tick.
 */
export function beaconInterval(stage: string, distance: number): number {
  if (stage === 'none' || stage === 'signal' || !Number.isFinite(distance)) return 1.4;
  const d = Math.max(0, distance);
  if (d < 3) return 0.16;
  return Math.max(0.2, Math.min(1.1, 0.2 + (d / 50) * 0.9));
}

/** The beep's pitch: higher in the fine search so the last metres sound different, not just faster. */
export function beaconPitch(stage: string, distance: number): number {
  if (stage === 'none' || stage === 'signal') return 1480;
  return distance < 3 ? 2350 : distance < 10 ? 2000 : 1760;
}

/**
 * Distance on a sound outdoors: the level falls off past a reference distance and the high end goes
 * first (air takes the treble), so something far off is quieter, duller and a moment late.
 */
export function falloff(dist: number, ref = 25, max = 1500): { gain: number; lowpass: number; delay: number } {
  const d = Math.max(0, Number.isFinite(dist) ? dist : max);
  const gain = d >= max ? 0 : Math.min(1, ref / Math.max(ref, d)) * (1 - d / max);
  const lowpass = 200 + 9000 * Math.min(1, ref / Math.max(ref, d)) ** 0.7;
  return { gain, lowpass, delay: Math.min(1.2, d / 340) };
}

/**
 * The murmur under an unvoiced radio line: a syllable every 90 to 200 ms for about as long as the line
 * takes to read (capped, so it never drowns the next thing), each one a short formant blip.
 * `rand` is 0..1 (Math.random in the game, seeded in tests).
 */
export function chatter(text: string, rand: () => number): { at: number; dur: number; formant: number; gain: number }[] {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const total = Math.min(1.8, 0.35 + words * 0.11);
  const out: { at: number; dur: number; formant: number; gain: number }[] = [];
  let t = 0.08;
  while (t < total) {
    const dur = 0.05 + rand() * 0.08;
    out.push({ at: t, dur, formant: 700 + rand() * 1300, gain: 0.5 + rand() * 0.5 });
    t += dur + 0.04 + rand() * 0.09;
  }
  return out;
}
