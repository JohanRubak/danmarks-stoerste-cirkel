// Pakker Strava-delen til netlify/functions/. Netlify kører den selv ved hvert push.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
await build({
  entryPoints: ['strava', 'strava-work', 'strava-tick'].map(f => `${here}src/${f}.mjs`),
  outdir: `${here}functions`, outExtension: { '.js': '.mjs' },
  bundle: true, platform: 'node', target: 'node20', format: 'esm', logLevel: 'warning',
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" }
});
