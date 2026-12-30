import * as THREE from 'three';
import type { KeepsakeId, Wall } from '../progress/keepsakes';
import { CARDS_MAX } from '../progress/keepsakes';
import { bakeInPlace, box, cyl, mat, PAL } from './kit';

/**
 * The wall by the lodge door: an oak ledge and a row of pegs, bare on the first morning, that fill with
 * what the people you bring home send up (src/progress/keepsakes.ts says which). Built facing -x, its
 * middle at the origin, y = 0 at the floor. Everything is a size up from life: it is seen from across
 * the room, from above.
 */

const PAPER = '#f4ead6';
const LAMP = new THREE.Color(1.75, 1.6, 1.35);

/** paper with something drawn on it */
function paper(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.MeshLambertMaterial {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map });
}

type P = [number, number];

/** A wax crayon: a line gone over a few times by someone pressing hard, never twice in the same place. */
function crayon(g: CanvasRenderingContext2D, color: string, width: number, pts: P[], close = false) {
  let seed = pts.length * 97 + Math.round(pts[0][0] * 7 + pts[0][1]);
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  g.strokeStyle = color;
  for (let k = 0; k < 3; k++) {
    g.globalAlpha = 0.62;
    g.lineWidth = width * (0.7 + 0.15 * k);
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const px = x + r() * width * 0.35;
      const py = y + r() * width * 0.35;
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    });
    if (close) g.closePath();
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** Colouring in: back and forth inside a shape, with gaps, and over the edge here and there. */
function scribble(g: CanvasRenderingContext2D, color: string, shape: P[], gap = 9, width = 8) {
  const xs = shape.map((p) => p[0]);
  const ys = shape.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  g.save();
  g.beginPath();
  shape.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.clip();
  const pts: P[] = [];
  let k = 0;
  for (let t = x0 - (y1 - y0); t < x1 + 10; t += gap) pts.push(...((k++ % 2 ? [[t, y1 + 4], [t + (y1 - y0) * 0.7, y0 - 4]] : [[t + (y1 - y0) * 0.7, y0 - 4], [t, y1 + 4]]) as P[]));
  crayon(g, color, width, pts);
  g.restore();
}

const oval = (cx: number, cy: number, rx: number, ry: number, n = 20): P[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry]);

/** Mia, nine, wax crayon on paper: Koda, the size of a bus; Vince and Mia, not. */
export function miasDrawing(g: CanvasRenderingContext2D) {
  const INK = '#3b3340';
  const GREY = '#77808f';
  const RED = '#c4372b';
  // the sky along the top, as skies are, and a sun in the corner
  scribble(g, '#7ba7c9', [[0, 0], [640, 0], [640, 46], [0, 52]], 13, 11);
  scribble(g, '#e0a92a', oval(588, 78, 38, 38), 8, 8);
  for (let i = 0; i < 7; i++) {
    const a = 1.4 + i * 0.36;
    crayon(g, '#e0a92a', 7, [[588 + Math.cos(a) * 52, 78 + Math.sin(a) * 52], [588 + Math.cos(a) * 80, 78 + Math.sin(a) * 80]]);
  }
  // mountains, and the snow they stand in
  crayon(g, '#5f7796', 8, [[0, 210], [70, 116], [122, 190], [196, 92], [262, 178], [330, 120], [396, 186]]);
  crayon(g, '#9db7cc', 9, [[0, 424], [150, 416], [330, 426], [500, 414], [640, 424]]);
  // Koda
  const body: P[] = [[128, 214], [180, 186], [300, 180], [410, 190], [444, 236], [440, 318], [390, 338], [190, 338], [132, 312], [116, 262]];
  scribble(g, GREY, [[128, 214], [180, 186], [300, 180], [410, 190], [444, 236], [430, 262], [300, 248], [180, 256], [118, 262]], 8, 9);
  crayon(g, INK, 8, body, true);
  for (const x of [160, 214, 352, 404]) crayon(g, INK, 9, [[x, 334], [x - 4, 412], [x + 22, 414], [x + 26, 338]]);
  // the tail, curled over his back
  crayon(g, GREY, 20, [[128, 226], [84, 196], [70, 150], [98, 116], [136, 128], [138, 158]]);
  // the head, all smile
  const head: P[] = oval(486, 214, 74, 66, 18);
  scribble(g, GREY, oval(486, 184, 66, 38), 8, 9);
  crayon(g, INK, 8, head, true);
  for (const [a, b, c] of [[[428, 176], [424, 106], [468, 150]], [[506, 148], [548, 104], [546, 174]]] as P[][]) {
    scribble(g, GREY, [a, b, c], 7, 7);
    crayon(g, INK, 8, [a, b, c]);
  }
  for (const x of [462, 516]) {
    scribble(g, '#3f86b8', oval(x, 204, 11, 12), 5, 6);
    crayon(g, INK, 5, oval(x, 204, 13, 14, 12), true);
  }
  scribble(g, INK, oval(494, 234, 13, 9), 4, 6);
  crayon(g, INK, 6, [[446, 244], [466, 264], [492, 268], [520, 262], [538, 240]]);
  scribble(g, '#d2606a', oval(494, 280, 12, 15), 5, 6);
  // his red patrol vest, with the cross
  scribble(g, RED, [[270, 184], [372, 186], [378, 300], [268, 300]], 8, 9);
  crayon(g, PAPER, 17, [[322, 212], [322, 272]]);
  crayon(g, PAPER, 17, [[292, 242], [352, 242]]);
  // Mia up on his back, in the yellow beanie, arms in the air
  const kid = (x: number, y: number, s: number, coat: string, hat: string) => {
    scribble(g, coat, [[x - 15 * s, y + 18 * s], [x + 15 * s, y + 18 * s], [x + 20 * s, y + 56 * s], [x - 20 * s, y + 56 * s]], 6, 6);
    crayon(g, INK, 4.5, oval(x, y, 15 * s, 15 * s, 14), true);
    scribble(g, hat, [[x - 16 * s, y - 5 * s], [x - 9 * s, y - 24 * s], [x + 9 * s, y - 24 * s], [x + 16 * s, y - 5 * s]], 5, 6);
    crayon(g, INK, 3.5, [[x - 7 * s, y + 5 * s], [x, y + 9 * s], [x + 7 * s, y + 5 * s]]);
    crayon(g, coat, 7, [[x - 14 * s, y + 26 * s], [x - 34 * s, y + 4 * s]]);
    crayon(g, coat, 7, [[x + 14 * s, y + 26 * s], [x + 34 * s, y + 4 * s]]);
  };
  kid(230, 124, 1, RED, '#e0a92a');
  // Vince, down there somewhere
  kid(560, 350, 0.82, RED, '#2f4a6b');
  crayon(g, INK, 6, [[552, 396], [548, 418]]);
  crayon(g, INK, 6, [[568, 396], [572, 418]]);
  g.fillStyle = INK;
  g.font = '600 46px "Jost", sans-serif';
  // the letters lean every way: nobody has shown her a baseline
  [...'KODA'].forEach((ch, i) => {
    g.save();
    g.translate(200 + i * 46, 462 + (i % 2 ? 5 : -2));
    g.rotate([-0.1, 0.07, -0.05, 0.12][i]);
    g.fillText(ch, 0, 0);
    g.restore();
  });
}

/** Pepper's paw, in ink */
function pawPrint(g: CanvasRenderingContext2D) {
  g.fillStyle = '#4a2330';
  const blot = (x: number, y: number, rx: number, ry: number, a = 0) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
    g.fill();
  };
  blot(98, 118, 30, 25);
  blot(58, 82, 12, 16, -0.4);
  blot(84, 58, 12, 17, -0.1);
  blot(116, 58, 12, 17, 0.1);
  blot(140, 84, 12, 16, 0.4);
  // and the smear where she left
  g.globalAlpha = 0.35;
  blot(150, 138, 26, 7, 0.5);
  g.globalAlpha = 1;
}

/** The postcards: eight small views of the valley on one sheet, so they share a material. */
function postcards(g: CanvasRenderingContext2D) {
  const sky = ['#8fb2c9', '#d9a06a', '#3e5878', '#a9bfca'];
  for (let i = 0; i < CARDS_MAX; i++) {
    const x = (i % 4) * 128;
    const y = Math.floor(i / 4) * 96;
    g.fillStyle = '#efe4cd';
    g.fillRect(x, y, 128, 96);
    g.fillStyle = sky[i % 4];
    g.fillRect(x + 8, y + 8, 112, 80);
    const peak = (cx: number, h: number, w: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x + cx - w, y + 88);
      g.lineTo(x + cx, y + 88 - h);
      g.lineTo(x + cx + w, y + 88);
      g.fill();
    };
    g.save();
    g.beginPath();
    g.rect(x + 8, y + 8, 112, 80);
    g.clip();
    peak(40 + i * 6, 58, 54, '#5f6f82');
    peak(40 + i * 6, 24 + 34, 20, '#eef1f4');
    peak(96 - i * 4, 40, 44, '#7e8c9a');
    g.fillStyle = '#eef1f4';
    g.fillRect(x + 8, y + 70, 112, 20);
    // one thing on each: a chalet, a tree, a gondola's dot of red
    g.fillStyle = ['#8f3c2f', '#3e5a48', '#c0352a', '#d9a429'][(i * 3) % 4];
    if (i % 2) peak(30 + i * 9, 30, 9, '#3e5a48');
    else g.fillRect(x + 56 + i * 3, y + 60, 20, 16);
    g.restore();
  }
}

export class KeepsakeWall {
  readonly group = new THREE.Group();
  private things = new Map<KeepsakeId, THREE.Object3D>();
  private cards: THREE.Mesh[] = [];

  constructor() {
    const g = this.group;
    g.name = 'keepsakes';
    // the ledge on its brackets, and the peg rail over it: what is there before anyone has sent anything
    const rail = new THREE.Group();
    rail.add(box(0.34, 0.07, 3.3, PAL.logLight, -0.2, 1.12, 0));
    for (const z of [-1.3, 0, 1.3]) rail.add(box(0.24, 0.2, 0.08, PAL.logDark, -0.15, 0.99, z));
    rail.add(box(0.06, 0.12, 3.3, PAL.logLight, -0.05, 2.3, 0));
    for (let i = 0; i < 6; i++) {
      const peg = cyl(0.028, 0.034, 0.16, 6, PAL.logDark, -0.14, 2.31, -1.4 + i * 0.56);
      peg.rotation.z = Math.PI / 2 - 0.25;
      rail.add(peg);
    }
    // boards behind the logs and along the floor: nobody looked at this wall closely before
    rail.add(box(0.06, 3.1, 5, PAL.logDark, 0.34, 1.35, 0.35), box(0.5, 0.16, 4.8, PAL.logLight, 0.02, 0.02, 0.3));
    // a brass lamp on a bracket over the drawing: the wall faces away from the morning
    rail.add(box(0.42, 0.04, 0.04, PAL.brass, -0.2, 2.62, -0.72));
    const shade = cyl(0.07, 0.2, 0.17, 10, PAL.brass, -0.42, 2.55, -0.72);
    shade.rotation.z = -0.35;
    rail.add(shade);
    bakeInPlace(rail, [], true);
    g.add(rail);

    // a sheet of paper on the wall, a brass pin at the top, hung a little off true
    const sheet = (w: number, h: number, m: THREE.Material, tilt = 0) => {
      const s = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      face.rotation.y = -Math.PI / 2;
      const pin = cyl(0.03, 0.03, 0.03, 8, PAL.brass, -0.015, h / 2 - 0.05, 0);
      pin.rotation.z = Math.PI / 2;
      s.add(face, pin);
      s.rotation.x = tilt;
      return s;
    };
    const put = (id: KeepsakeId, o: THREE.Object3D, y: number, z: number, x = -0.09) => {
      o.position.set(x, y, z);
      o.visible = false;
      this.things.set(id, o);
      g.add(o);
    };
    // the first thing anyone ever sent, in the middle, the biggest there will ever be
    put('drawing', sheet(1.26, 0.96, paper(640, 488, miasDrawing), 0.035), 1.72, -0.72);

    const glove = new THREE.Group();
    glove.add(box(0.12, 0.26, 0.24, 0xd8382a, 0, -0.2, 0), box(0.13, 0.12, 0.26, 0xf3efe6, 0, -0.03, 0));
    for (let i = 0; i < 4; i++) glove.add(box(0.1, 0.15, 0.05, 0xd8382a, 0, -0.39 + (i === 0 || i === 3 ? 0.02 : 0), -0.09 + i * 0.06));
    const thumb = box(0.1, 0.15, 0.07, 0xd8382a, 0, -0.22, 0.16);
    thumb.rotation.x = -0.5;
    glove.add(thumb);
    bakeInPlace(glove, [], true);
    put('glove', glove, 2.24, 0.28, -0.17);

    // the scarf: over a peg, both ends hanging, one longer
    const scarf = new THREE.Group();
    const wool = 0xe9c46a;
    scarf.add(box(0.12, 0.1, 0.24, wool, 0, 0.02, 0), box(0.07, 0.86, 0.15, wool, -0.03, -0.42, -0.07), box(0.07, 0.62, 0.15, wool, 0.02, -0.3, 0.09));
    for (const [y, z] of [[-0.74, -0.07], [-0.64, -0.07], [-0.5, 0.09]]) scarf.add(box(0.075, 0.05, 0.155, 0xf3efe6, z < 0 ? -0.031 : 0.019, y, z));
    bakeInPlace(scarf, [], true);
    put('scarf', scarf, 2.3, 0.84, -0.16);

    const mug = new THREE.Group();
    mug.add(cyl(0.13, 0.115, 0.24, 12, 0xf3efe6, 0, 0.12, 0), cyl(0.135, 0.135, 0.03, 12, PAL.red, 0, 0.235, 0), cyl(0.112, 0.112, 0.012, 12, 0x5a3a26, 0, 0.248, 0));
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 5, 10), mat(0xf3efe6));
    ear.position.set(0, 0.12, 0.15);
    ear.rotation.y = Math.PI / 2;
    mug.add(ear);
    bakeInPlace(mug, [], true);
    put('mug', mug, 1.155, 0.34, -0.22);

    // Pepper's mark, framed (Greta's doing), leaning on the ledge
    const paw = new THREE.Group();
    const print = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), paper(200, 176, pawPrint));
    print.rotation.y = -Math.PI / 2;
    print.position.x = -0.026;
    paw.add(box(0.04, 0.42, 0.46, PAL.logDark, 0, 0, 0), print);
    paw.rotation.z = -0.16;
    put('paw', paw, 1.36, 1.3, -0.16);

    // the van, carved, on its postcard-blue base
    const van = new THREE.Group();
    van.add(box(0.2, 0.16, 0.34, 0xe9e2d0, 0, 0.17, 0), box(0.19, 0.1, 0.1, 0xe9e2d0, 0, 0.13, -0.21), box(0.205, 0.035, 0.345, 0x2f5f9e, 0, 0.18, 0));
    for (const x of [-0.1, 0.1]) for (const z of [-0.17, 0.11]) {
      const w = cyl(0.045, 0.045, 0.03, 8, PAL.dark, x, 0.065, z);
      w.rotation.z = Math.PI / 2;
      van.add(w);
    }
    van.add(box(0.26, 0.03, 0.5, PAL.logLight, 0, 0.015, -0.03));
    bakeInPlace(van, [], true);
    put('van', van, 1.155, 0.82, -0.22);

    // the postcards, in the gaps: a row under the ledge
    const m = paper(512, 192, postcards);
    for (let i = 0; i < CARDS_MAX; i++) {
      const geo = new THREE.PlaneGeometry(0.33, 0.25);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) + (i % 4)) / 4, (uv.getY(k) + 1 - Math.floor(i / 4)) / 2);
      const card = new THREE.Mesh(geo, m);
      card.rotation.set(0, -Math.PI / 2, 0);
      card.rotateZ([0.05, -0.04, 0.02, -0.07, 0.06, -0.02, 0.04, -0.05][i]);
      card.position.set(-0.09, 0.72 + (i % 2) * 0.05, -1.4 + i * 0.4);
      card.visible = false;
      this.cards.push(card);
      g.add(card);
    }
    g.traverse((o) => {
      const q = o as THREE.Mesh;
      if (!q.isMesh) return;
      q.receiveShadow = true;
      // lit by the lamp: a warm lift on what is there, not one more light in the scene
      const lit = (q.material as THREE.MeshLambertMaterial).clone();
      lit.color.multiply(LAMP);
      q.material = lit;
    });
  }

  /** where one of them is, on the wall (metres, from its middle at the floor) */
  spot(id: KeepsakeId): THREE.Vector3 {
    return this.things.get(id)!.position;
  }

  set(w: Wall) {
    for (const [id, o] of this.things) o.visible = w.things.includes(id);
    this.cards.forEach((c, i) => (c.visible = i < w.cards));
  }
}
