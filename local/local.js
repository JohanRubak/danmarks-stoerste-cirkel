// Cirkelator on your own computer, for trying everything. Started by "Start Cirkelator.cmd".
// Serves the website, asks Strava now and then for new activities, and can run its own route server.
// Only this computer can reach it. Strava keys and access are stored in the my-data folder next to the start file.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { spawn } = require('node:child_process'), { pipeline } = require('node:stream/promises'), { Readable } = require('node:stream');
const env = process.env, root = path.join(__dirname, '..'), PORT = +(env.PORT || 8359), ME = `http://localhost:${PORT}`;
const DATA = env.DATA_DIR || path.join(root, 'my-data'), KEYS = path.join(DATA, 'strava-keys.json'), WIN = process.platform === 'win32';
const EVERY = +(env.POLL_MS || 180000), log = (...a) => console.log(new Date().toTimeString().slice(0, 5), ...a);
fs.mkdirSync(DATA, { recursive: true });
const UI = path.join(DATA, 'english'); // Danish unless this file exists
const en = () => fs.existsSync(UI), L = (da, english) => en() ? english : da;

// The race website with Cirkelator inside, if it is here; otherwise Cirkelator alone.
const combined = path.join(root, 'site'), both = fs.existsSync(path.join(combined, 'cirkelator', 'core.js'));
const site = both ? path.join(combined, 'cirkelator') : path.join(root, 'site');

// ---- Strava ----
const EVENT = 'https://danmarksstoerstecirkel.dk'; // the race page, until something else is typed on the start page
const LINKFILE = path.join(DATA, 'link.txt'), link = () => fs.existsSync(LINKFILE) ? fs.readFileSync(LINKFILE, 'utf8').trim() : EVENT;
function setLink(typed) { // true when it is an address, or empty
  const t = typed.trim();
  if (!t) { fs.writeFileSync(LINKFILE, ''); return true; }
  const full = /^https?:\/\//i.test(t) ? t : 'https://' + t;
  if (/\s/.test(t) || full.length > 200 || !URL.canParse(full) || !/^[^.]+(\.[^.]+)+$/.test(new URL(full).hostname)) return false;
  fs.writeFileSync(LINKFILE, full); return true;
}
let S = null, lastCheck = null, problem = '';
const store = require('../strava/files.js')(path.join(DATA, 'strava')), Core = require(path.join(site, 'core.js')), words = require(path.join(site, 'text.js'));
const RACE = new Function(fs.readFileSync(path.join(site, 'config.js'), 'utf8') + ';return CONFIG.race')(); // name and dates, as on the page
async function open() {
  if (!fs.existsSync(KEYS)) return;
  const k = JSON.parse(fs.readFileSync(KEYS, 'utf8'));
  S = require('../strava/web.js')({ ID: k.id, SECRET: k.secret, PUBLIC: ME, store, wake: async names => { S.deal(names).catch(e => log(e.message)); }, Core, words, RACE, picture: require('../strava/picture.js').picture, LINK: link, RACELINE: process.env.RACE_LINE === 'yes', OPEN: true, HOOK: false, SOLO: true, RETRY: Math.min(120000, EVERY * .8),
    CONTACT: L('arrangørerne (prøveversion)', 'the organisers (test version)'), WEB: env.STRAVA_WEB, API: env.STRAVA_API });
  for (const l of await store.list('lock/')) await store.del(l); // left behind if the window was closed halfway
  const old = path.join(DATA, 'athletes.json'); // from the version before: keep the connection, and what was seen
  if (fs.existsSync(old)) {
    for (const [id, a] of Object.entries(JSON.parse(fs.readFileSync(old, 'utf8')).athletes || {})) {
      await S.savePerson({ id, access: a.access, refresh: a.refresh, expires: a.expires, lang: a.lang, min: a.min || 0, on: !!a.on });
      if (a.seen) await store.set('seen/' + id, { base: a.base ?? Math.max(0, ...a.seen), ids: a.seen });
    }
    fs.renameSync(old, old + '.old'); fs.rmSync(old + '.old', { force: true });
  }
}

// Strava cannot call this computer, so ask now and then instead. What is new goes on the same to-do list as online.
let checking = null, nextCheck = Date.now() + EVERY;
const check = () => checking ??= look().catch(e => { problem = S ? S.said(L('da', 'en'), S.wrong(e)) : e.message; log(problem); }).finally(() => { checking = null; });
async function look() {
  const s = S; if (!s) return;
  for (const k of await store.list('person/')) {
    const who = k.slice(7), me = await s.person(who); if (!me) continue;
    const list = await s.api(me, '/athlete/activities?per_page=100'), ids = list.map(x => x.id); // sorted by the day ridden, so a late sync of older ones can be far down
    // Activity numbers grow with each upload. Up to base, everything was there when Strava was connected.
    const seen = await store.get('seen/' + who) || { base: Math.max(0, ...ids), ids };
    for (const x of list.filter(x => x.id > seen.base && !seen.ids.includes(x.id)).reverse()) if (me.on) await s.todo(who, x.id, { write: true, fresh: true });
    if (S === s && await store.get('person/' + who)) await store.set('seen/' + who, { base: seen.base, ids: [...new Set([...ids, ...seen.ids])].slice(0, 2000) });
  }
  lastCheck = new Date(); problem = '';
  await s.tick();
}
setInterval(() => { nextCheck = Date.now() + EVERY; check(); }, EVERY);
const clock = d => d.toTimeString().slice(0, 5), minutes = Math.max(1, Math.round(EVERY / 60000));

// ---- own route server: Java, BRouter and the map of Denmark, fetched once when asked for ----
const R = path.join(DATA, 'route-server'), MAPS = ['E5_N50', 'E10_N50', 'E5_N55', 'E10_N55', 'E15_N55'];
let routes = { state: 'off', text: '' }, java = null;
const ready = path.join(R, 'ready');
async function fetchTo(url, file, what, sha) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${what}: ${r.status}`);
  let got = 0; const all = +r.headers.get('content-length') || 0, hash = crypto.createHash('sha256');
  await pipeline(Readable.fromWeb(r.body), async function* (src) { for await (const c of src) { got += c.length; hash.update(c); routes.text = `${L('Henter', 'Fetching')} ${what}, ${Math.round(got / 1e6)}${all ? L(' af ', ' of ') + Math.round(all / 1e6) : ''} MB`; yield c; } }, fs.createWriteStream(file + '.part'));
  if (all && got !== all) throw new Error(what + L(': hentningen stoppede halvvejs', ': the download stopped halfway'));
  if (sha && hash.digest('hex') !== sha) throw new Error(what + L(': filen er ikke, som den skal være', ': the file is not what it should be'));
  fs.renameSync(file + '.part', file);
}
const run = (cmd, args) => new Promise((ok, no) => spawn(cmd, args, { stdio: 'ignore', windowsHide: true }).on('error', no).on('exit', c => c ? no(new Error(`${path.basename(cmd)} stopped with ${c}`)) : ok()));
const find = (dir, name) => fs.readdirSync(dir, { recursive: true }).map(f => path.join(dir, f)).find(f => path.basename(f) === name);
const tar = WIN ? path.join(env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar'; // part of Windows 10 and 11, also reads zip files
async function install() {
  if (routes.state === 'fetching') return;
  routes = { state: 'fetching', text: L('Starter', 'Starting') };
  try {
    for (const d of ['map', 'java', 'brouter', 'custom']) fs.mkdirSync(path.join(R, d), { recursive: true });
    if (!env.JAVA && !find(path.join(R, 'java'), WIN ? 'java.exe' : 'java')) {
      const api = `https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=${process.arch === 'arm64' ? 'aarch64' : 'x64'}&image_type=jre&os=${WIN ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux'}&vendor=eclipse`;
      const pkg = (await (await fetch(api)).json())[0].binary.package, f = path.join(R, 'java-download');
      await fetchTo(pkg.link, f, 'Java', pkg.checksum); await run(tar, ['-xf', f, '-C', path.join(R, 'java')]); fs.rmSync(f);
    }
    if (!find(path.join(R, 'brouter'), 'brouter-1.7.10-all.jar')) {
      const f = path.join(R, 'brouter.zip');
      await fetchTo(env.BROUTER_ZIP || 'https://github.com/abrensch/brouter/releases/download/v1.7.10/brouter-1.7.10.zip', f, L('ruteprogram', 'route program'), '023fec3ba997758e8cd7ab9e1bae52e962af3f00b57683e3de86b84ffad01532');
      await run(WIN ? tar : 'unzip', WIN ? ['-xf', f, '-C', path.join(R, 'brouter')] : ['-qo', f, '-d', path.join(R, 'brouter')]); fs.rmSync(f);
    }
    for (const m of (env.MAPS || MAPS.join()).split(',')) if (!fs.existsSync(path.join(R, 'map', m + '.rd5'))) await fetchTo(`https://brouter.de/brouter/segments4/${m}.rd5`, path.join(R, 'map', m + '.rd5'), L('kort ', 'map ') + m);
    fs.writeFileSync(ready, ''); startRoutes();
  } catch (e) { routes = { state: 'failed', text: e.message }; log('Route server:', e.message); }
}
function startRoutes() {
  const jar = find(path.join(R, 'brouter'), 'brouter-1.7.10-all.jar'), exe = env.JAVA || find(path.join(R, 'java'), WIN ? 'java.exe' : 'java');
  if (!jar || !exe) { routes = { state: 'failed', text: L('Der mangler nogle filer. Tryk på knappen for at hente dem igen.', 'Some files are missing. Press the button to fetch them again.') }; return; }
  java = spawn(exe, ['-Xmx1200M', '-DmaxRunningTime=60', '-cp', jar, 'btools.server.RouteServer', path.join(R, 'map'), path.join(path.dirname(jar), 'profiles2'), path.join(R, 'custom'), String(PORT + 1), '8', '127.0.0.1'], { stdio: 'ignore', windowsHide: true });
  routes = { state: 'on', text: '' };
  java.on('error', e => { routes = { state: 'failed', text: e.message }; }).on('exit', c => { if (routes.state === 'on') routes = { state: 'failed', text: L(`Ruteserveren stoppede (${c}).`, `The route server stopped (${c}).`) }; });
}
const quit = () => { routes.state = 'off'; java?.kill(); process.exit(); };
process.on('SIGINT', quit).on('SIGTERM', quit).on('SIGHUP', quit).on('exit', () => java?.kill());

// ---- pages ----
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const button = (to, text, cls = '', more = '') => `<form method="post" action="${to}">${more}<button class="${cls}">${text}</button></form>`;
const STYLE = `@font-face{font-family:"Barlow Condensed";src:url(/cirkelator/barlow-700.woff2) format("woff2");font-weight:700}@font-face{font-family:"Public Sans";src:url(/cirkelator/public-sans.woff2) format("woff2");font-weight:100 900}
:root{color-scheme:light dark;--ink:light-dark(#13222e,#e4ebed);--line:light-dark(#c3cdd1,#2e4250);--red:light-dark(#c8102e,#ff4b5c);--soft:light-dark(#56666f,#93a3ab);--top:light-dark(#fff,#13222e)}*{box-sizing:border-box}
body{margin:0;background:light-dark(#f1f4f4,#0d1820);color:var(--ink);font:17px/1.55 "Public Sans",system-ui,sans-serif}main{max-width:820px;margin:auto;padding:36px 20px 80px}
h1,h2{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-weight:700;line-height:.9;margin:0}h1{font-size:clamp(60px,13vw,108px);letter-spacing:-.015em}h2{font-size:38px;margin-bottom:12px}section{border-top:2px solid;margin-top:40px;padding-top:18px}
a{color:inherit}button,.go{display:inline-block;font:700 20px/1.1 "Barlow Condensed","Arial Narrow",sans-serif;background:none;color:var(--ink);border:1.5px solid;border-radius:6px;min-height:46px;padding:11px 20px;cursor:pointer;text-decoration:none}.go{background:var(--red);color:light-dark(#fff,#1a0508);border-color:var(--red)}.strava{background:#fc5200;color:#fff;border-color:#fc5200}
form{margin:0;display:inline-block}label{display:block;font-weight:600;font-size:15px;margin:12px 0}input[type=text],input[type=password]{display:block;width:100%;max-width:440px;font:16px "Public Sans",sans-serif;padding:11px;border:1.5px solid var(--line);border-radius:6px;background:var(--top);color:inherit}
li{margin:7px 0}.state{font:700 26px/1.1 "Barlow Condensed","Arial Narrow",sans-serif;padding:13px 16px;border-radius:6px;border:2px solid;margin:0 0 12px}.state.off{background:var(--red);color:light-dark(#fff,#1a0508)}.small{min-height:36px;padding:6px 12px;font-size:17px}td label{margin:0;font-weight:400;font-size:inherit;cursor:pointer}input[type=checkbox]{width:22px;height:22px;accent-color:var(--red)}.pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:20px;margin:14px 0 24px}figure{margin:0}img{width:100%;height:auto;display:block;border-radius:6px;border:1px solid var(--line)}figcaption{padding-top:8px}figcaption .row{align-items:center;margin-top:8px}h3{font:700 26px/1 "Barlow Condensed","Arial Narrow",sans-serif;margin:28px 0 8px}.row{display:flex;flex-wrap:wrap;gap:10px}h1{margin-top:24px}table{width:100%;border-collapse:collapse}td{border-top:1px solid var(--line);padding:10px 8px 10px 0;vertical-align:top}.soft{color:var(--soft);font-size:15px}code{background:var(--top);padding:2px 6px;border-radius:4px}blockquote{margin:8px 0;padding:12px 14px;background:var(--top);border-radius:6px;white-space:pre-line}:focus-visible{outline:3px solid var(--red);outline-offset:2px}`;
const page = (body, again) => `<!DOCTYPE html><html lang="${L('da', 'en')}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${L('Prøv Cirkelator', 'Try Cirkelator')}</title>${again ? `<meta http-equiv="refresh" content="${again}">` : ''}<style>${STYLE}</style><main>${body}</main></html>`;
let linkBad = false;
const back = () => `<p><a href="/start">${L('Tilbage til forsiden', 'Back to the start page')}</a></p>`;

async function start() {
  const who = S && (await store.list('person/'))[0], a = who && await S.person(who.slice(7));
  const strava = !S ? L(`<ol><li>Åbn <a href="https://www.strava.com/settings/api" target="_blank">strava.com/settings/api</a>, og opret en app. Website: <code>http://localhost</code>. Authorization Callback Domain: <code>localhost</code>.</li><li>Kopiér Client ID og Client Secret fra den side til felterne her.</li><li>Forbind.</li></ol>`,
    `<ol><li>Open <a href="https://www.strava.com/settings/api" target="_blank">strava.com/settings/api</a> and create an app. Website: <code>http://localhost</code>. Authorization Callback Domain: <code>localhost</code>.</li><li>Copy the Client ID and the Client Secret from that page into the fields below.</li><li>Connect.</li></ol>`)
    + `<form method="post" action="/start/keys"><label>Client ID<input type="text" name="id" inputmode="numeric" pattern="[0-9]+" required></label><label>Client Secret<input type="password" name="secret" autocomplete="off" required></label><button class="go">${L('Gem på denne computer', 'Save on this computer')}</button></form><p class="soft">`
    + L('Din Client Secret gemmes i mappen my-data på denne computer og sendes kun til Strava. Strava kræver et betalt abonnement for at oprette en app. Har du brugt Cirkelator før, så luk programmet, flyt mappen my-data fra den gamle mappe hertil, og start igen. Uden abonnement kan du bruge “Bedøm en tur” i Cirkelator med en GPX-fil. Det giver samme score og tekst.', 'The secret is saved in the my-data folder on this computer and is sent only to Strava. Strava asks new app owners to have a paid Strava subscription. If you have used Cirkelator before, close it, move the my-data folder from the old folder to this one, and start again. Without a subscription, use “Score a ride” in Cirkelator with a GPX file: it gives the same score and text.') + '</p>'
  : `<p class="state${a && !a.on ? ' off' : ''}">${a ? a.on ? L('Automatisk tekst er slået til', 'Automatic text is on') : L('Automatisk tekst er slået fra', 'Automatic text is off') : L('Klar til at forbinde', 'Ready to connect')}</p>
<p>${a ? L(`Cirkelator tjekker Strava hvert ${minutes}. minut, så længe programmet er åbent.`, `Cirkelator checks Strava every ${minutes} min, as long as this program is open.`) + (lastCheck ? ` ${L('Sidst tjekket', 'Last looked at')} ${clock(lastCheck)}. ${L('Næste gang', 'Next time')} ${clock(new Date(nextCheck))}.` : '') : L('Åbn Cirkelator, lav en cirkel, og tryk på knappen til Strava under teksten. Det er sådan, andre kommer til at gøre.', 'Open Cirkelator, make a circle and press the Strava button below the text. That is how others will do it.')}</p>${problem ? `<p><strong>${esc(problem)}</strong></p>` : ''}
<p class="row">${a ? `<a class="go" href="/strava/mine">${L('Åbn Mine cirkler', 'Open My circles')}</a>${button('/start/check', L('Tjek for nye aktiviteter nu', 'Look for new activities now'))}` : `<a class="strava go" href="/strava/connect?lang=${L('da', 'en')}">${L('Eller forbind med Strava her', 'Or connect with Strava here')}</a>`}</p>
<p>${button('/start/forget', L('Afbryd, og slet Strava-nøglerne', 'Disconnect and delete the Strava keys'))}</p>`;
  const fast = { on: `<p>${L('Kører. Cirkler i Danmark laves nu på denne computer på få sekunder.', 'Running. Circles in Denmark are now made on this computer, in seconds.')}</p>`,
    fetching: `<p><strong>${esc(routes.text)}</strong></p><p class="soft">${L('Siden opdaterer sig selv. Du kan bruge Cirkelator imens.', 'This page updates itself. You can use Cirkelator meanwhile.')}</p>`,
    off: `<p>${L('Cirkelator virker uden, men de gratis offentlige rutetjenester er langsomme. Knappen henter en ruteserver og kortet over Danmark, cirka 500 MB, til mappen my-data.', 'Cirkelator works without this, but the free public route services are slow. This fetches a route server and the map of Denmark, about 500 MB, into the my-data folder.')}</p>${button('/start/routes', L('Hent ruteserveren', 'Fetch the route server'))}`,
    failed: `<p>${esc(routes.text)}</p>${button('/start/routes', L('Prøv igen', 'Try again'))}` }[routes.state];
  return page(`${button('/start/language', L('English', 'Dansk'))}<h1>${L('Prøv det hele', 'Try it all')}</h1><p>${L('Alt her kører på din egen computer, og kun du kan se det. Lad det sorte vindue være åbent imens.', 'Everything here runs on your own computer, and only you can see it. Keep the black window open while you use it.')}</p>
<section><h2>${L('Hjemmesiden', 'The website')}</h2><p class="row">${both ? `<a class="go" href="/">${L('Åbn løbets hjemmeside', 'Open the race website')}</a>` : ''}<a class="go" href="/cirkelator/">${L('Åbn Cirkelator', 'Open Cirkelator')}</a></p></section>
<section><h2>${L('Automatisk Strava-tekst', 'Automatic Strava text')}</h2>${strava}</section><section><h2>${L('Link til løbets hjemmeside', 'Link to the race website')}</h2><form method="post" action="/start/link"><label>${L('Står sidst i teksten, du selv kopierer i Cirkelator', 'Last in the text you copy in Cirkelator')}<input type="text" name="link" value="${esc(link())}" placeholder="${L('Tom: intet link', 'Empty: no link')}" autocomplete="off" inputmode="url"></label><button>${L('Gem link', 'Save link')}</button></form>${linkBad ? `<p><strong>${L('Det ligner ikke en adresse. Skriv den for eksempel som mitløb.dk', 'That does not look like an address. Write it like myrace.com')}</strong></p>` : ''}</section><section><h2>${L('Hurtige ruter', 'Fast routes')}</h2>${fast}</section>`, routes.state === 'fetching' ? 3 : 0);
}
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', geojson: 'application/json', gpx: 'application/gpx+xml', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon', txt: 'text/plain; charset=utf-8' };
function file(r, base, name) {
  const f = path.join(base, path.normalize('/' + name));
  if (!f.startsWith(base + path.sep) && f !== base) return false;
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return false;
  let b = fs.readFileSync(f);
  if (f === path.join(site, 'config.js')) b = b.toString().replace('ownRouter: false', `ownRouter: ${routes.state === 'on'}`).replace(/siteUrl: '[^']*'/, () => `siteUrl: ${JSON.stringify(link())}`);
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(b); return true;
}
const body = q => new Promise((ok, no) => { let s = ''; q.on('data', d => { s += d; if (s.length > 1e5) q.destroy(); }); q.on('end', () => ok(new URLSearchParams(s))); q.on('error', no); });

const server = http.createServer(async (q, r) => {
  const html = (t, code = 200) => { r.writeHead(code, { 'Content-Type': TYPES.html, 'Cache-Control': 'no-store' }); r.end(t); }, go = to => { r.writeHead(303, { Location: to }); r.end(); };
  try {
    // Other websites open in the same browser must not be able to press the buttons here.
    if (q.headers.host !== `localhost:${PORT}` || (q.method !== 'GET' && q.headers.origin !== ME)) return html('Not allowed', 403);
    const u = new URL(q.url, ME), p = u.searchParams, at = u.pathname;
    if (at === '/strava' || at.startsWith('/strava/')) { // the same pages as online
      if (!S) return at === '/strava/status' ? void r.writeHead(200, { 'Content-Type': TYPES.json }).end(JSON.stringify({ open: false, me: false, link: link() })) : go('/start');
      const a = await S.handle(new Request(u, { method: q.method, headers: { cookie: q.headers.cookie || '', origin: q.headers.origin || '' }, ...(q.method === 'POST' && { body: String(await body(q)) }) }));
      r.writeHead(a.status, { ...Object.fromEntries([...a.headers].filter(([k]) => k !== 'set-cookie')), 'set-cookie': a.headers.getSetCookie() });
      r.end(Buffer.from(await a.arrayBuffer())); if (at === '/strava/callback') check(); return;
    }
    if (q.method === 'POST') {
      const f = await body(q);
      if (at === '/start/keys' && /^\d+$/.test(f.get('id')) && f.get('secret')) { fs.writeFileSync(KEYS, JSON.stringify({ id: f.get('id'), secret: f.get('secret').trim() }), { mode: 0o600 }); await open(); }
      else if (at === '/start/link') linkBad = !setLink(f.get('link') || '');
      else if (at === '/start/check') await check();
      else if (at === '/start/routes') install();
      else if (at === '/start/forget') { S = null; lastCheck = null; problem = ''; fs.rmSync(KEYS, { force: true }); for (const k of await store.list('')) await store.del(k); }
      else if (at === '/start/language') { if (en()) fs.rmSync(UI); else fs.writeFileSync(UI, ''); }
      return go('/start');
    }
    if (at === '/start') return html(await start());
    if (at === '/brouter') {
      const away = () => { if (!r.headersSent) r.writeHead(503); r.end('route server is not running'); };
      if (routes.state !== 'on') return away();
      return void http.get({ host: '127.0.0.1', port: PORT + 1, path: q.url, agent: false }, x => { r.writeHead(x.statusCode, { 'Content-Type': 'application/json' }); x.pipe(r); }).on('error', away);
    }
    if (at === '/cirkelator') return go('/cirkelator/');
    const name = decodeURIComponent(at), full = name.endsWith('/') ? name + 'index.html' : name;
    if (full.startsWith('/cirkelator/') && file(r, site, full.slice(12))) return;
    if (both && file(r, combined, full)) return;
    if (at === '/') return go('/start');
    html('Not found', 404);
  } catch (e) { log(e.message); if (!r.headersSent) html(page(`<h1>${L('Det gik galt', 'That did not work')}</h1><p>${esc(e.message)}</p>${back()}`), 500); }
});
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  log(L('Cirkelator kører allerede i et andet vindue.', 'Cirkelator is already running in another window.')); show(); setTimeout(() => process.exit(), 3000);
});
const show = () => { if (WIN && !env.NO_BROWSER) spawn('cmd', ['/c', 'start', '', ME + '/start'], { windowsHide: true }); };
server.listen(PORT, 'localhost', async () => {
  await open(); if (fs.existsSync(ready)) startRoutes(); check();
  console.log(L(`\n  Cirkelator kører. Åbn ${ME}/start\n  Lad vinduet være åbent. Luk det for at stoppe.\n`, `\n  Cirkelator is running. Open ${ME}/start\n  Keep this window open. Close it to stop.\n`)); show();
});
