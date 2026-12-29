import type { Terrain } from '../world/terrain';
import { LAKE, PADS, PEAKS, ROUTES, BOWL, WORLD_HALF, elevation, DISTRICTS } from '../world/places';
import { LIFTS } from '../world/lifts';

/** pads inside the town: the districts label them */
const TOWN_PADS = ['hq', 'village', 'resort', 'parking'];

/** A label waiting for a place on the map: its size, and where it may go in order of preference (each the middle of its box). */
export interface MapLabel {
  w: number;
  h: number;
  at: { x: number; y: number }[];
}
export interface MapBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
const overlap = (a: MapBox, b: MapBox) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Lays labels out so none covers another or a symbol: each, in order, takes the first of its places that
 * is clear and on the sheet, or failing that the one that covers least. Returns the index of the place.
 */
export function placeLabels(labels: MapLabel[], taken: MapBox[], sheet: { w: number; h: number }): number[] {
  const boxes = [...taken];
  return labels.map((l) => {
    let best = 0;
    let least = Infinity;
    let box: MapBox | null = null;
    l.at.forEach((p, i) => {
      const b = { x: p.x - l.w / 2, y: p.y - l.h / 2, w: l.w, h: l.h };
      const off = l.w * l.h - overlap(b, { x: 0, y: 0, ...sheet });
      const cost = off * 4 + boxes.reduce((s, o) => s + overlap(b, o), 0);
      if (cost < least - 1e-6) {
        least = cost;
        best = i;
        box = b;
      }
    });
    if (box) boxes.push(box);
    return best;
  });
}

/**
 * The valley as a patrol map: shaded relief, 20 m contours with every fifth one heavy, roads,
 * tracks and the piste, the lake, the avalanche path hatched. Drawn once onto a canvas and used
 * on the mission table in the lodge, the mission board and the map screen.
 */
export function drawTopo(t: Terrain, size = 640): HTMLCanvasElement {
  const job = topoJob(t, size);
  job.step(Infinity);
  return job.canvas;
}

/**
 * The same map drawn a slice at a time: `step(ms)` works for about that long and returns true when
 * the map is finished. The game draws a sharp, large copy this way while the player is busy, for
 * zooming in on the map, without a hitch. `view` draws only a square of the valley (its north-west corner
 * and side, m) and leaves the names off, for a sheet that carries its own.
 */
export function topoJob(t: Terrain, size: number, view?: { x: number; z: number; span: number }): { canvas: HTMLCanvasElement; step: (ms: number) => boolean } {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  // a CPU-backed canvas: the pixels are written here and read back once for the PNG, so a GPU-backed
  // one only adds an upload and a read-back (seconds on a software renderer) for nothing
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.createImageData(size, size);
  const span = view?.span ?? WORLD_HALF * 2;
  const px = (i: number, from = -WORLD_HALF) => from + ((i + 0.5) / size) * span;
  const H = new Float32Array(size * size);
  let hRow = 0;
  let pRow = 0;
  let done = false;
  const step = (ms: number) => {
    if (done) return true;
    const until = performance.now() + ms;
    do {
      // heights run a row ahead of the shading, which needs the row below
      if (hRow < size) {
        const j = hRow++;
        for (let i = 0; i < size; i++) H[j * size + i] = t.height(px(i, view?.x), px(j, view?.z));
      }
      while (pRow < size && (pRow < hRow - 1 || hRow === size)) shadeRow(pRow++);
    } while (pRow < size && performance.now() < until);
    if (pRow < size) return false;
    g.putImageData(img, 0, 0);
    overlay();
    done = true;
    return true;
  };
  const shadeRow = (j: number) => {
    const step = 20;
    for (let i = 0; i < size; i++) {
      const h = H[j * size + i];
      const hr = H[j * size + Math.min(size - 1, i + 1)];
      const hd = H[Math.min(size - 1, j + 1) * size + i];
      // hillshade from the north-west
      const dx = (hr - h) / (span / size);
      const dz = (hd - h) / (span / size);
      const shade = Math.max(0, Math.min(1, 0.72 - dx * 0.55 - dz * 0.45));
      // paper: warm cream low, cooler high
      const k = Math.min(1, Math.max(0, (h - 80) / 700));
      let r = 236 - k * 18;
      let gg = 232 - k * 10;
      let b = 220 + k * 6;
      r *= 0.78 + shade * 0.28;
      gg *= 0.8 + shade * 0.26;
      b *= 0.84 + shade * 0.2;
      // contour lines
      const a = Math.floor(h / step);
      const edge = a !== Math.floor(hr / step) || a !== Math.floor(hd / step);
      if (edge) {
        const major = a % 5 === 0 || Math.floor(hr / step) % 5 === 0;
        const w = major ? 0.55 : 0.78;
        r *= w;
        gg *= w * 0.98;
        b *= w * 0.92;
      }
      const o = (j * size + i) * 4;
      img.data[o] = r;
      img.data[o + 1] = gg;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
  };
  const overlay = () => {
  // everything below is laid out on the whole valley's sheet, `full` px across; a view slides it into frame
  const full = (size * WORLD_HALF * 2) / span;
  const S = (v: number) => ((v + WORLD_HALF) / (WORLD_HALF * 2)) * full;
  const k = view ? size / 460 : size / 640;
  if (view) g.translate(-S(view.x), -S(view.z));
  // the avalanche path, hatched in red
  g.save();
  g.beginPath();
  g.ellipse(S(BOWL.cx), S((BOWL.zTop + BOWL.zBottom) / 2), (BOWL.halfWidth * 0.8 * full) / 2000, ((BOWL.zBottom - BOWL.zTop) * 0.5 * full) / 2000, 0, 0, Math.PI * 2);
  g.clip();
  g.strokeStyle = 'rgba(200,60,40,0.35)';
  g.lineWidth = 1.2 * k;
  for (let d = -full; d < full; d += 6 * k) {
    g.beginPath();
    g.moveTo(d, 0);
    g.lineTo(d + full, full);
    g.stroke();
  }
  g.restore();
  // lake
  g.fillStyle = '#a9c9d8';
  g.beginPath();
  g.arc(S(LAKE.x), S(LAKE.z), (LAKE.r * full) / 2000, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#6f97ab';
  g.lineWidth = 1.2 * k;
  g.stroke();
  // routes
  for (const r of ROUTES) {
    g.beginPath();
    r.pts.forEach(([x, z], i) => (i ? g.lineTo(S(x), S(z)) : g.moveTo(S(x), S(z))));
    if (r.kind === 'road') {
      g.strokeStyle = '#3a2f28';
      g.lineWidth = 3.2 * k;
      g.setLineDash([]);
      g.stroke();
      g.strokeStyle = '#e9b44c';
      g.lineWidth = 1.6 * k;
      g.stroke();
    } else if (r.kind === 'track') {
      g.strokeStyle = '#4a3b30';
      g.lineWidth = 1.4 * k;
      g.setLineDash([5 * k, 3 * k]);
      g.stroke();
    } else {
      g.strokeStyle = 'rgba(40,110,190,0.75)';
      g.lineWidth = 3 * k;
      g.setLineDash([]);
      g.stroke();
    }
  }
  g.setLineDash([]);
  // the lifts
  for (const l of LIFTS) {
    g.strokeStyle = '#2b2b2b';
    g.lineWidth = 1.2 * k;
    g.beginPath();
    g.moveTo(S(l.from[0]), S(l.from[1]));
    g.lineTo(S(l.to[0]), S(l.to[1]));
    g.stroke();
    const n = Math.round(Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1]) / 66);
    g.fillStyle = '#2b2b2b';
    for (let i = 0; i <= n; i++) g.fillRect(S(l.from[0] + ((l.to[0] - l.from[0]) * i) / n) - 1.5 * k, S(l.from[1] + ((l.to[1] - l.from[1]) * i) / n) - 1.5 * k, 3 * k, 3 * k);
  }
  // the town: each district a tinted patch. Their names are the map view's own labels (panels.ts), which
  // come in once the map is close enough to tell them apart; here only the town's name stands over all.
  const TINT: Record<string, string> = { hq: 'rgba(216,56,42,0.22)', yard: 'rgba(216,56,42,0.14)', village: 'rgba(233,180,76,0.26)', plaza: 'rgba(40,110,190,0.22)', parking: 'rgba(60,60,60,0.14)', park: 'rgba(40,110,190,0.14)' };
  for (const d of DISTRICTS) {
    g.fillStyle = TINT[d.id];
    g.beginPath();
    g.arc(S(d.x), S(d.z), (d.r * full) / 2000, 0, Math.PI * 2);
    g.fill();
  }
  // the names: every symbol is drawn first, then each name takes a clear place beside its own
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const names: (MapLabel & { lines: { text: string; font: string; dy: number }[]; ink: string })[] = [];
  const symbols: MapBox[] = [];
  const name = (x: number, y: number, lines: { text: string; font: string; h: number }[], ink: string, gap: number, sides: 'over' | 'under' | 'on') => {
    const w = Math.max(...lines.map((l) => ((g.font = l.font), g.measureText(l.text).width))) + 4 * k;
    const h = lines.reduce((a, l) => a + l.h, 0);
    let top = -h / 2;
    const placed = lines.map((l) => {
      const dy = top + l.h / 2;
      top += l.h;
      return { text: l.text, font: l.font, dy };
    });
    const v = gap + h / 2;
    const u = gap + w / 2;
    const over = { x, y: y - v };
    const under = { x, y: y + v };
    const sidesOf = [{ x: x + u, y }, { x: x - u, y }, { x: x + u * 0.8, y: y - v }, { x: x - u * 0.8, y: y - v }, { x: x + u * 0.8, y: y + v }, { x: x - u * 0.8, y: y + v }];
    names.push({ w, h, lines: placed, ink, at: sides === 'on' ? [{ x, y }] : sides === 'over' ? [over, under, ...sidesOf] : [under, over, ...sidesOf] });
  };
  const jost = (px: number, weight = 600, style = '') => `${style}${weight} ${px * k}px "Jost", sans-serif`;
  name(S(470), S(502), [{ text: 'Tannberg Village', font: jost(13, 700), h: 14 * k }], '#2a2520', 0, 'on');
  name(S(LAKE.x), S(LAKE.z), [{ text: LAKE.name, font: jost(10.5, 600, 'italic '), h: 12 * k }], '#4c7488', 0, 'on');
  name(S(BOWL.cx), S(-320), [{ text: 'Kessel Bowl', font: jost(10.5, 600, 'italic '), h: 12 * k }], '#a83a28', 0, 'on');
  for (const p of PEAKS) {
    const x = S(p.x);
    const y = S(p.z);
    g.fillStyle = '#3d3329';
    g.beginPath();
    g.moveTo(x, y - 5 * k);
    g.lineTo(x + 4.5 * k, y + 3 * k);
    g.lineTo(x - 4.5 * k, y + 3 * k);
    g.fill();
    symbols.push({ x: x - 5 * k, y: y - 6 * k, w: 10 * k, h: 10 * k });
    name(x, y - k, [{ text: p.name, font: jost(11), h: 12 * k }, { text: `${elevation(t.height(p.x, p.z))} m`, font: `500 ${9 * k}px "IBM Plex Mono", monospace`, h: 10.5 * k }], '#3d3329', 6 * k, 'under');
  }
  for (const p of PADS) {
    if (p.id === 'ridge' || TOWN_PADS.includes(p.id)) continue;
    const x = S(p.x);
    const y = S(p.z);
    g.fillStyle = '#2a2520';
    g.beginPath();
    g.arc(x, y, 3.5 * k, 0, Math.PI * 2);
    g.fill();
    symbols.push({ x: x - 4 * k, y: y - 4 * k, w: 8 * k, h: 8 * k });
    name(x, y, [{ text: p.name, font: jost(10.5), h: 12 * k }], '#2a2520', 5 * k, 'over');
  }
  const spots = view ? [] : placeLabels(names, symbols, { w: size, h: size });
  g.lineJoin = 'round';
  names.forEach((n, i) => {
    const at = n.at[spots[i]];
    if (!at) return;
    for (const l of n.lines) {
      g.font = l.font;
      // a breath of paper round the letters, so a contour or a road running under a name does not cut it
      g.strokeStyle = 'rgba(240,235,222,0.72)';
      g.lineWidth = 2.6 * k;
      g.strokeText(l.text, at.x, at.y + l.dy);
      g.fillStyle = n.ink;
      g.fillText(l.text, at.x, at.y + l.dy);
    }
  });
  // grid ticks every 250 m
  g.strokeStyle = 'rgba(60,50,40,0.18)';
  g.lineWidth = 1;
  for (let v = -750; v <= 750; v += 250) {
    g.beginPath();
    g.moveTo(S(v), 0);
    g.lineTo(S(v), full);
    g.moveTo(0, S(v));
    g.lineTo(full, S(v));
    g.stroke();
  }
  };
  return { canvas: c, step };
}

/** World (x, z) to a 0..1 map position. */
export const mapUV = (x: number, z: number) => ({ u: (x + WORLD_HALF) / (WORLD_HALF * 2), v: (z + WORLD_HALF) / (WORLD_HALF * 2) });
