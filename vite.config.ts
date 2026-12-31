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

/**
 * Every 3D model in one file under /assets, named after its contents: one request a visit instead of
 * forty-nine, and cached for good (vercel.json) until a model changes. The dev server serves them singly.
 * (Called .glb because that is a type the host compresses: 1.4 MB on the wire instead of 6.6.)
 */
function modelPack(): Plugin {
  let name = '';
  let bytes = new Uint8Array();
  return {
    name: 'model-pack',
    config(_, { command }) {
      if (command === 'build') {
        const dir = new URL('./public/models/', import.meta.url);
        const ids = readdirSync(dir).filter((f) => f.endsWith('.glb')).sort();
        bytes = packFiles(ids.map((f) => ({ id: f.slice(0, -4), bytes: readFileSync(new URL(f, dir)) })));
        name = `assets/models-${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}.glb`;
      }
      return { define: { __MODELS__: JSON.stringify(name) } };
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: name, source: bytes });
    },
  };
}

export default defineConfig({
  plugins: [modelPack()],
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
