import * as THREE from 'three';
import { SHAPES, type Snowpack } from '../missions/avalanche';
import { fracturePiece, generateBlock } from '../sim/fracture';
import type { Terrain } from '../world/terrain';
import { ball, box, cyl, glow, mat } from './kit';
import { pieceGeometry } from './pieceGeometry';

/**
 * Wayfinding in the world, in the language of SKYTRACE's instruments: a light column over where
 * you are going, a ring where you can act, pins over the slopes the scanner reads, flags where
 * charges go, paw prints on a scent trail.
 */
const ROUTE_DOTS = 64;

/**
 * The navigation blue in the world: the notebook's nav pencil (--nav-ink) by day, so the way reads as
 * drawn on the snow, easing to the interface's pale cyan (--cyan) at night, when ink would be lost on
 * dark snow. The same two colours the HUD and the panels navigate with: like the HUD they are drawn,
 * not lit, so the markers skip the film curve (toneMapped: false), which would lift the ink to teal.
 */
export const NAV = { day: 0x2f6f8f, night: 0xa9d6ea };
/** a call waiting to be taken */
export const WAITING = 0xf2c230;
/** what a marker is about: the way (navigation) or a call waiting */
export type MarkerTone = 'nav' | 'waiting';

/** a shaft of light: bright down its middle, soft at its edges, spent by the time it reaches the sky */
function beamMaterial(color: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0.6 } },
    vertexShader: /* glsl */ `
      varying float vUp; varying vec3 vN; varying vec3 vV;
      void main() {
        vUp = uv.y;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = mat3(modelMatrix) * vec3(normal.x, 0.0, normal.z);
        vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity;
      varying float vUp; varying vec3 vN; varying vec3 vV;
      void main() {
        float face = clamp(dot(normalize(vN.xz), normalize(vV.xz)), 0.0, 1.0);
        float core = pow(face, 9.0);
        float a = (face * face * 0.4 + core * 0.6) * pow(1.0 - vUp, 1.7) * uOpacity;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.3), a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
}

/** A warm body as a thermal camera draws one: near white at the core, through amber to a dull red edge. */
let glowTex: THREE.CanvasTexture | null = null;
function heatGlow(): THREE.CanvasTexture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,232,176,1)');
  r.addColorStop(0.16, 'rgba(248,178,66,1)');
  r.addColorStop(0.4, 'rgba(222,92,40,0.85)');
  r.addColorStop(0.7, 'rgba(150,34,34,0.35)');
  r.addColorStop(1, 'rgba(110,20,30,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

export class Markers {
  readonly group = new THREE.Group();
  private beacon: THREE.Group;
  private beaconRing: THREE.Mesh;
  private beaconMat: THREE.ShaderMaterial;
  private rings: THREE.Mesh[] = [];
  private ringMat: THREE.MeshBasicMaterial;
  private pins = new Map<string, { g: THREE.Group; head: THREE.MeshBasicMaterial; prog: THREE.Mesh }>();
  private flags = new Map<string, THREE.Group>();
  private paws: THREE.InstancedMesh;
  private heat: THREE.Sprite[] = [];
  private pawCount = 0;
  private t = 0;
  /** the navigation blue for this hour (NAV) */
  private readonly nav = new THREE.Color(NAV.day);
  private readonly navDay = new THREE.Color(NAV.day);
  private readonly navNight = new THREE.Color(NAV.night);
  private readonly waiting = new THREE.Color(WAITING);
  /** the route line (an assist): dots on the ground along the way to the objective */
  private route: THREE.InstancedMesh;
  private routeMat: THREE.MeshBasicMaterial;

  constructor(private terrain: Terrain) {
    this.beaconMat = beamMaterial(NAV.day);
    this.beacon = new THREE.Group();
    const col = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.7, 120, 20, 1, true), this.beaconMat);
    col.position.y = 60;
    this.beaconRing = new THREE.Mesh(new THREE.RingGeometry(4, 4.8, 40), new THREE.MeshBasicMaterial({ color: NAV.day, toneMapped: false, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.beaconRing.rotation.x = -Math.PI / 2;
    this.beaconRing.position.y = 0.3;
    this.beacon.add(col, this.beaconRing);
    this.beacon.visible = false;
    this.group.add(this.beacon);
    this.ringMat = new THREE.MeshBasicMaterial({ color: WAITING, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 32), this.ringMat);
      r.rotation.x = -Math.PI / 2;
      r.visible = false;
      this.rings.push(r);
      this.group.add(r);
    }
    const pawGeo = new THREE.CircleGeometry(0.16, 8);
    pawGeo.rotateX(-Math.PI / 2);
    this.paws = new THREE.InstancedMesh(pawGeo, new THREE.MeshBasicMaterial({ color: NAV.day, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false }), 200);
    this.paws.count = 0;
    this.paws.frustumCulled = false;
    this.group.add(this.paws);
    const dot = new THREE.CircleGeometry(0.46, 12);
    dot.rotateX(-Math.PI / 2);
    this.routeMat = new THREE.MeshBasicMaterial({ color: NAV.day, toneMapped: false, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: true });
    this.route = new THREE.InstancedMesh(dot, this.routeMat, ROUTE_DOTS);
    this.route.count = 0;
    this.route.frustumCulled = false;
    this.route.renderOrder = 2;
    this.group.add(this.route);
  }

  /**
   * The route line: a dotted line on the snow along `pts` (the next stretch of the way, from where you
   * stand), every 2.6 m, getting smaller towards its end so it reads as leading off ahead.
   */
  /** how many route dots are down (QA) */
  get routeDots() {
    return this.route.count;
  }

  setRoute(pts: { x: number; z: number }[] | null, tone: MarkerTone = 'nav') {
    if (!pts || pts.length < 2) {
      this.route.count = 0;
      return;
    }
    this.routeMat.color.copy(this.toneColor(tone));
    const m = new THREE.Matrix4();
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    let n = 0;
    // start a couple of metres out, so the line does not sit under your feet
    let s = 2.4;
    let walked = 0;
    for (let i = 1; i < pts.length && n < ROUTE_DOTS; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      while (s <= walked + d && n < ROUTE_DOTS) {
        const f = (s - walked) / (d || 1);
        const x = a.x + (b.x - a.x) * f;
        const z = a.z + (b.z - a.z) * f;
        const k = 1 - 0.55 * (s / Math.max(total, 1));
        m.makeScale(k, 1, k).setPosition(x, this.terrain.height(x, z) + 0.12, z);
        this.route.setMatrixAt(n++, m);
        s += 2.6;
      }
      walked += d;
    }
    this.route.count = n;
    this.route.instanceMatrix.needsUpdate = true;
  }

  private toneColor(tone: MarkerTone) {
    return tone === 'nav' ? this.nav : this.waiting;
  }

  setBeacon(x: number | null, z = 0, tone: MarkerTone = 'nav') {
    if (x === null) {
      this.beacon.visible = false;
      return;
    }
    this.beacon.visible = true;
    this.beacon.position.set(x, this.terrain.height(x, z), z);
    (this.beaconMat.uniforms.uColor.value as THREE.Color).copy(this.toneColor(tone));
    (this.beaconRing.material as THREE.MeshBasicMaterial).color.copy(this.toneColor(tone));
  }

  setRings(spots: { x: number; z: number; r: number }[]) {
    this.rings.forEach((r, i) => {
      const s = spots[i];
      r.visible = !!s;
      if (s) {
        r.position.set(s.x, this.terrain.height(s.x, s.z) + 0.15, s.z);
        r.scale.setScalar(Math.min(3, s.r * 0.6));
      }
    });
  }

  /** A SKYTRACE recon pin over a contact: grey ?, filling as it is read, then red (loaded) or green. */
  setPins(list: { id: string; x: number; z: number; state: 'unknown' | 'loaded' | 'stable'; progress: number }[]) {
    const seen = new Set<string>();
    for (const p of list) {
      seen.add(p.id);
      let pin = this.pins.get(p.id);
      if (!pin) {
        const g = new THREE.Group();
        const head = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
        g.add(cyl(0.12, 0.12, 9, 5, mat(0x262a30), 0, 4.5, 0));
        const h = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), head);
        h.position.y = 10.5;
        const tipM = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2, 12), head);
        tipM.rotation.x = Math.PI;
        tipM.position.y = 9.1;
        const prog = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.5, 32, 1, 0, Math.PI * 2), new THREE.MeshBasicMaterial({ color: NAV.day, toneMapped: false, side: THREE.DoubleSide, fog: false }));
        prog.position.y = 10.5;
        g.add(h, tipM, prog);
        this.group.add(g);
        pin = { g, head, prog };
        this.pins.set(p.id, pin);
      }
      pin.g.position.set(p.x, this.terrain.height(p.x, p.z), p.z);
      pin.head.color.setHex(p.state === 'unknown' ? 0xf3efe6 : p.state === 'loaded' ? 0xe0412c : 0x3fbf6a);
      pin.prog.visible = p.state === 'unknown' && p.progress > 0;
      pin.prog.geometry.dispose();
      pin.prog.geometry = new THREE.RingGeometry(2.0, 2.5, 32, 1, Math.PI / 2, Math.max(0.01, p.progress) * Math.PI * 2);
      pin.g.visible = true;
    }
    for (const [id, pin] of this.pins) if (!seen.has(id)) pin.g.visible = false;
  }

  /**
   * What the thermal scanner sees: a glow over each warm body, drawn through the trees, the closer to the
   * middle of the view the clearer. One being read tightens as it resolves; one already read and passed over
   * cools to an ember. `k`: 0..1 how clearly it shows.
   */
  setHeat(list: { x: number; z: number; size: number; k: number; progress: number; cold: boolean }[]) {
    while (this.heat.length < list.length) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heatGlow(), transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      s.renderOrder = 5;
      this.heat.push(s);
      this.group.add(s);
    }
    this.heat.forEach((s, i) => {
      const h = list[i];
      s.visible = !!h && h.k > 0.01;
      if (!s.visible) return;
      s.position.set(h.x, this.terrain.height(h.x, h.z) + h.size * 0.35, h.z);
      // a body breathes: the glow does too, and settles as the scanner holds on it
      const breath = 1 + Math.sin(this.t * 2.6 + i * 2) * 0.08 * (1 - h.progress);
      s.scale.setScalar(h.size * breath * (1.25 - h.progress * 0.35));
      s.material.opacity = h.k * (h.cold ? 0.3 : 0.75 + h.progress * 0.25);
    });
  }

  /** Orange flags on loaded slopes; a placed charge blinks. */
  setFlags(list: { id: string; x: number; z: number; charged: boolean }[]) {
    const seen = new Set<string>();
    for (const f of list) {
      seen.add(f.id);
      let g = this.flags.get(f.id);
      if (!g) {
        g = new THREE.Group();
        g.add(cyl(0.05, 0.05, 2.4, 4, mat(0x262a30), 0, 1.2, 0));
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), mat(0xff7a1a, { side: THREE.DoubleSide }));
        flag.position.set(0.45, 2.1, 0);
        g.add(flag);
        const charge = new THREE.Group();
        charge.add(box(0.5, 0.35, 0.35, 0xd8382a, 0, 0.18, 0.5), ball(0.07, glow(0xff2a1a), 0, 0.4, 0.5, 6));
        charge.name = 'charge';
        g.add(charge);
        this.group.add(g);
        this.flags.set(f.id, g);
      }
      g.position.set(f.x, this.terrain.height(f.x, f.z), f.z);
      g.getObjectByName('charge')!.visible = f.charged && Math.sin(this.t * 6) > -0.2;
      g.visible = true;
    }
    for (const [id, g] of this.flags) if (!seen.has(id)) g.visible = false;
  }

  /** Paw prints along the part of a trail Koda has covered. */
  setPaws(trail: { x: number; z: number }[], upto: number) {
    if (upto <= 0 || trail.length < 2) {
      this.paws.count = 0;
      this.pawCount = 0;
      return;
    }
    const m = new THREE.Matrix4();
    let n = 0;
    for (let i = 0; i < Math.min(upto, trail.length - 1); i++) {
      const a = trail[i];
      const b = trail[i + 1];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.floor(d / 1.4);
      for (let k = 0; k < steps && n < 200; k++) {
        const f = k / steps;
        const side = k % 2 ? 0.18 : -0.18;
        const x = a.x + (b.x - a.x) * f + ((b.z - a.z) / d) * side;
        const z = a.z + (b.z - a.z) * f - ((b.x - a.x) / d) * side;
        m.makeTranslation(x, this.terrain.height(x, z) + 0.08, z);
        this.paws.setMatrixAt(n++, m);
      }
    }
    this.paws.count = n;
    this.pawCount = n;
    this.paws.instanceMatrix.needsUpdate = true;
  }

  /** `night`: 0 by day to 1 at night (the rig's), for the navigation blue. */
  update(dt: number, eye?: { x: number; z: number }, night = 0) {
    this.t += dt;
    this.nav.lerpColors(this.navDay, this.navNight, night);
    (this.paws.material as THREE.MeshBasicMaterial).color.copy(this.nav);
    const s = 1 + Math.sin(this.t * 3) * 0.08;
    this.beaconRing.scale.setScalar(s);
    // the column is a landmark from afar; arriving, the camera passes right by it, where it would wash the
    // whole view: it fades out inside 40 m and is gone inside 12 m (the ring on the snow stays)
    const p = this.beacon.position;
    const near = eye ? Math.min(1, Math.max(0, (Math.hypot(eye.x - p.x, eye.z - p.z) - 12) / 28)) : 1;
    this.beaconMat.uniforms.uOpacity.value = (0.62 + Math.sin(this.t * 2) * 0.1) * near;
    this.ringMat.opacity = 0.6 + Math.sin(this.t * 5) * 0.25;
    this.routeMat.opacity = 0.86 + Math.sin(this.t * 2.4) * 0.08;
    for (const [, p] of this.pins) {
      p.g.rotation.y += dt * 0.6;
      (p.prog.material as THREE.MeshBasicMaterial).color.copy(this.nav);
    }
    void this.pawCount;
  }
}

/** The slab and the avalanche, drawn from fractured snow blocks (ROCKSLIDE's Voronoi fracture). */
export class AvalancheView {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private axis = new THREE.Vector3();

  constructor(private max = 640) {
    const parent = generateBlock([1, 0.42, 1], 5, 0.25);
    const cells = fracturePiece(parent, [0.3, 1, 0.2], SHAPES, 77, 0.0005).cells;
    const shapes = cells.length ? cells.map((c) => c.shape) : [parent];
    const mat = new THREE.MeshLambertMaterial({ color: 0xf3f6fa, flatShading: true });
    for (let i = 0; i < SHAPES; i++) {
      const sh = shapes[i % shapes.length];
      const geo = pieceGeometry(sh);
      // normalise so every cell reads as a block of about 1 m
      geo.computeBoundingBox();
      const bb = geo.boundingBox!;
      const size = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) || 1;
      geo.scale(1 / size, 1 / size, 1 / size);
      const mesh = new THREE.InstancedMesh(geo, mat, max);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
  }

  sync(pack: Snowpack) {
    const counts = new Array(SHAPES).fill(0);
    for (const b of pack.blocks) {
      // the resting slab is part of the snow surface; blocks show once they break away
      if (b.state < 2) continue;
      const mesh = this.meshes[b.shape];
      const k = counts[b.shape]++;
      if (k >= this.max) continue;
      this.p.set(b.x, b.y, b.z);
      if (b.state === 0 || b.state === 1) {
        // resting slab: flat pillows of wind-packed snow
        this.q.identity();
        this.s.set(b.size * 1.3, b.size * 0.4, b.size * 1.3);
      } else {
        this.axis.set(b.ax, 0, b.az);
        if (this.axis.lengthSq() < 1e-6) this.axis.set(1, 0, 0);
        this.q.setFromAxisAngle(this.axis.normalize(), b.angle);
        this.s.set(b.size, b.size * 0.7, b.size);
      }
      this.m.compose(this.p, this.q, this.s);
      mesh.setMatrixAt(k, this.m);
    }
    this.meshes.forEach((m, i) => {
      m.count = Math.min(this.max, counts[i]);
      m.instanceMatrix.needsUpdate = true;
    });
  }
}
