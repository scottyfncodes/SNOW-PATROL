// Captures the share card's hero from a running build (npx vite preview --port 4173), with the HTML UI hidden:
// Vince and Koda in front of the lodge at dusk, framed for the card's right-hand 780 x 630 panel, at 2x.
// Usage: node art/pipeline/4_share_card_capture.mjs <outdir>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 780, height: 630 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/');
await page.waitForFunction(() => window.patrol);
await page.click('[data-a=new]');
await page.waitForTimeout(1500);
await page.addStyleTag({ content: '#ui,#loading{visibility:hidden!important}' });
const stage = (s) => page.evaluate((s) => {
  const P = window.patrol, g = P.game;
  g.skipIntro();
  P.closePanel();
  P.setTime(s.minute);
  const [vx, vz] = s.vince, [cx, cy, cz] = s.eye;
  P.teleport(vx, vz, Math.atan2(vx - cx, vz - cz) + s.turn); // forward is (-sin yaw, -cos yaw): toward the camera
  P.dogTo(...s.koda);
  g.markers.group.visible = false; // no waypoint in the picture
  g.cam.update = () => {
    const c = g.rig.camera;
    // Koda stands where he is put and looks out of the picture too, instead of trotting round to Vince
    P.dogTo(...s.koda);
    g.dogMesh.group.rotation.y = g.dog.yaw = Math.atan2(s.koda[0] - cx, s.koda[1] - cz) - 0.45;
    c.position.set(cx, g.terrain.height(cx, cz) + cy, cz);
    c.lookAt(s.look[0], g.terrain.height(vx, vz) + s.look[1], s.look[2]);
  };
}, s);
const shot = { minute: Number(process.argv[3] ?? 19 * 60 + 5), vince: [370.8, 296.9], koda: [371.9, 299.2], eye: [377, 1.7, 301.5], look: [356, 2.5, 296.6], turn: 0.2 };
await stage(shot);
await page.waitForTimeout(3000);
await stage(shot);
await page.waitForTimeout(250);
await page.screenshot({ path: `${out}/dusk.png` });
await browser.close();
