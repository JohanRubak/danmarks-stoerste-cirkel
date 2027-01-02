// Pakker Strava-delen til netlify/functions/. Netlify kører den selv ved hvert push.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
// The Strava part is switched off everywhere but on the real site, so that dev and previews can't touch people's connections.
const live = !process.env.NETLIFY || process.env.CONTEXT === 'production';
const here = fileURLToPath(new URL('.', import.meta.url));
await build({
  entryPoints: ['strava', 'strava-work', 'strava-tick', 'signup-mail-event'].map(f => `${here}src/${f}.mjs`),
  outdir: `${here}functions`, outExtension: { '.js': '.mjs' },
  bundle: true, platform: 'node', target: 'node20', format: 'esm', logLevel: 'warning', define: { __LIVE__: String(live) },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" }
});
