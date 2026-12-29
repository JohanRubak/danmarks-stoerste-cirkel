// web.js on a server of your own. Node 20 or newer, no packages. See README.md.
const http = require('node:http'), path = require('node:path'), fs = require('node:fs');
const env = process.env, need = k => env[k] || (console.error(`Missing ${k}, see README.md`), process.exit(1));
const site = env.SITE_DIR || path.join(__dirname, '../site/cirkelator'), PUBLIC = need('PUBLIC_URL').replace(/\/$/, '');
const { race: RACE, siteUrl } = new Function(fs.readFileSync(path.join(site, 'config.js'), 'utf8') + ';return CONFIG')();
const store = require('./files.js')(env.DATA_DIR || path.join(__dirname, 'data'));
const app = require('./web.js')({ ID: need('STRAVA_CLIENT_ID'), SECRET: need('STRAVA_CLIENT_SECRET'), PUBLIC, store, wake: async names => { app.deal(names).catch(e => console.error(e.message)); },
  Core: require(path.join(site, 'core.js')), words: require(path.join(site, 'text.js')), RACE, picture: require('./picture.js').picture, LINK: () => env.LINK || siteUrl, SIGN: env.SIGNATURE, RACELINE: env.RACE_LINE === 'yes', OPEN: env.STRAVA_OPEN === 'yes', CONTACT: env.CONTACT_EMAIL, HOME: env.HOME_PATH || '/', WEB: env.STRAVA_WEB, API: env.STRAVA_API, RETRY: +(env.RETRY_MS || 120000) });
http.createServer(async (q, r) => {
  try {
    let body = ''; for await (const d of q) { body += d; if (body.length > 1e5) return q.destroy(); }
    const a = await app.handle(new Request(new URL(q.url, PUBLIC), { method: q.method, headers: { cookie: q.headers.cookie || '', origin: q.headers.origin || '' }, ...(q.method === 'POST' && { body }) }));
    r.writeHead(a.status, { ...Object.fromEntries([...a.headers].filter(([k]) => k !== 'set-cookie')), 'set-cookie': a.headers.getSetCookie() }); r.end(Buffer.from(await a.arrayBuffer()));
  } catch (e) { console.error(e.message); if (!r.headersSent) r.writeHead(400); r.end(); }
}).listen(+(env.PORT || 8080), async () => {
  for (const l of await store.list('lock/')) await store.del(l); // left behind if the server stopped halfway
  const go = () => app.tick().catch(e => console.error(e.message)); go(); setInterval(go, +(env.TICK_MS || 60000)); });
