/// <reference types="vitest/config" />
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { packFiles } from './src/core/pack.ts';

/** The commit this build came from, shown on the benchmark's results so a screenshot names its build. */
function buildId(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (sha) return sha.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

const PUBLIC = new URL('./public/', import.meta.url);
const under = (dir: string): string[] =>
  readdirSync(new URL(`${dir}/`, PUBLIC), { withFileTypes: true })
    .flatMap((f) => (f.isDirectory() ? under(`${dir}/${f.name}`) : [`${dir}/${f.name}`]))
    .filter((f) => !f.endsWith('.license.json'))
    .sort();
const hash = (files: Iterable<Uint8Array | string>) => {
  const h = createHash('sha256');
  for (const f of files) h.update(f);
  return h.digest('hex').slice(0, 10);
};

/**
 * What the game fetches as it plays, put under /assets by its contents, where a browser may keep it for good
 * (vercel.json): the 3D models in one file, one request a visit instead of forty-nine, and the sound, effects
 * and ground textures in a folder that changes its name when any of them does. The dev server serves them all
 * from public/. (The models' file is called .glb because that is a type the host compresses: 1.4 MB on the
 * wire instead of 6.6.)
 */
function keptFiles(): Plugin {
  const out: { fileName: string; source: Uint8Array }[] = [];
  return {
    name: 'kept-files',
    config(_, { command }) {
      let models = '';
      let files = '';
      if (command === 'build') {
        out.length = 0;
        const read = (f: string) => new Uint8Array(readFileSync(new URL(f, PUBLIC)));
        const pack = packFiles(under('models').filter((f) => f.endsWith('.glb')).map((f) => ({ id: f.slice('models/'.length, -'.glb'.length), bytes: read(f) })));
        models = `assets/models-${hash([pack])}.glb`;
        out.push({ fileName: models, source: pack });
        const rest = ['audio', 'fx', 'tex'].flatMap(under).map((f) => ({ f, source: read(f) }));
        files = `assets/files-${hash(rest.flatMap((r) => [r.f, r.source]))}/`;
        for (const r of rest) out.push({ fileName: files + r.f, source: r.source });
      }
      return { define: { __MODELS__: JSON.stringify(models), __FILES__: JSON.stringify(files) } };
    },
    generateBundle() {
      for (const f of out) this.emitFile({ type: 'asset', ...f });
    },
  };
}

export default defineConfig({
  plugins: [keptFiles()],
  define: { __BUILD__: JSON.stringify(buildId()) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        // three.js in a file of its own: it changes far less often than the game, so a returning player's
        // browser keeps it cached across releases and fetches only the game's own code again
        manualChunks: (id) => (id.includes('/node_modules/three/') ? 'three' : undefined),
      },
    },
  },
  server: { host: true },
  test: { testTimeout: 120000 },
});
