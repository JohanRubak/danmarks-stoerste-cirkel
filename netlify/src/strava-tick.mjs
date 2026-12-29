import { app, ready } from './app.js';
export default async () => { if (ready()) await app().tick(); };
export const config = { schedule: '*/15 * * * *' };
