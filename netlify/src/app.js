// web.js on Netlify: entries live in Netlify Blobs, and slow work is done by a background function.
import { getStore } from '@netlify/blobs';
import { createHmac } from 'node:crypto';
import web from '../../strava/web.js';
import Core from '../../site/cirkelator/core.js';
import words from '../../site/cirkelator/text.js';
import config from '../../site/cirkelator/config.js';
import pictures from '../../strava/picture.js';
const env = process.env;
export const PUBLIC = (env.PUBLIC_URL || env.URL || '').replace(/\/$/, ''); // Netlify sets URL to the main address of the site
export const pass = () => createHmac('sha256', env.STRAVA_CLIENT_SECRET).update('work').digest('hex');
// Only the main branch may touch Strava. On dev and in previews netlify/build.mjs sets this to false.
export const LIVE = __LIVE__;
export const ready = () => LIVE && !!(env.STRAVA_CLIENT_ID && env.STRAVA_CLIENT_SECRET);
export function app() {
  const blobs = getStore({ name: 'cirkelator', consistency: 'strong' });
  const store = {
    get: k => blobs.get(k, { type: 'json' }), set: (k, v) => blobs.setJSON(k, v), del: k => blobs.delete(k),
    add: async (k, v) => (await blobs.setJSON(k, v, { onlyIfNew: true })).modified,
    list: async prefix => (await blobs.list({ prefix })).blobs.map(b => b.key)
  };
  const wake = async names => { const r = await fetch(PUBLIC + '/strava/work', { method: 'POST', headers: { 'x-pass': pass(), 'content-type': 'application/json' }, body: JSON.stringify(names) }); if (!r.ok) console.error('work', r.status); };
  return web({ ID: env.STRAVA_CLIENT_ID, SECRET: env.STRAVA_CLIENT_SECRET, PUBLIC, store, wake, Core, words, RACE: config.CONFIG.race, picture: pictures.picture,
    LINK: () => env.LINK ?? PUBLIC, RACELINE: env.RACE_LINE === 'yes', OPEN: env.STRAVA_OPEN === 'yes', CONTACT: env.CONTACT_EMAIL || 'danmarksstoerstecirkel@gmail.com', WEB: env.STRAVA_WEB, API: env.STRAVA_API });
}
