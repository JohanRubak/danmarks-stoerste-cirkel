import { app, ready, pass } from './app.js';
import { timingSafeEqual } from 'node:crypto';
export default async q => {
  const a = Buffer.from(q.headers.get('x-pass') || ''), b = ready() ? Buffer.from(pass()) : null;
  if (!b || a.length !== b.length || !timingSafeEqual(a, b)) return;
  await app().deal((await q.json()).filter(k => /^todo\/\d+\/\d+$/.test(k)));
};
export const config = { path: '/strava/work', background: true };
