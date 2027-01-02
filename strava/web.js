// Cirkelator and Strava: people connect once, new activities get the circle text, and each person has a page with
// their own circles and pictures. The same code runs on Netlify (netlify/), on a server (server.js) and on your own
// computer (local.js). They differ only in where things are stored and how work is started.
//
// Strava's rules (API Policy, June 2026) shape this: people see only their own activities, nothing from Strava is kept
// for more than seven days, and everything about a person is deleted when they disconnect.
const crypto = require('node:crypto');

const DA = { 'text added': 'teksten er tilføjet', 'text added, link refused': 'teksten er tilføjet uden linket, fordi Strava afviste det', 'text added, link removed': 'teksten er tilføjet, men Strava fjernede linket', 'already there': 'teksten er der allerede', 'no GPS track': 'intet GPS-spor, så ingen tekst', 'below the chosen limit': 'under 50 % rund, så ingen tekst',
  'Strava did not keep the text': 'Strava tog imod teksten, men gemte den ikke', 'automatic text was off': 'ingen tekst, fordi automatisk tekst var slået fra', 'waiting': 'venter på tur', 'waiting for GPS': 'intet GPS-spor endnu, prøver igen', 'unknown': '',
  'access': 'Strava har lukket for adgangen. Forbind igen.', 'pause': 'Strava beder om en pause. Prøver igen om et kvarter.', 'offline': 'Ingen forbindelse til Strava. Prøver igen.', 'gone': 'Turen findes ikke mere på Strava.' };
const EN = { 'text added, link refused': 'text added without the link, because Strava refused it', 'text added, link removed': 'text added, but Strava removed the link', 'already there': 'the text is there already', 'no GPS track': 'no GPS track, so no text', 'below the chosen limit': 'less than 50% round, so no text', 'automatic text was off': 'no text, because automatic text was off', 'waiting': 'waiting its turn', 'waiting for GPS': 'no GPS track yet, trying again', 'unknown': '',
  'access': 'Strava has closed the access. Connect again.', 'pause': 'Strava asks for a break. Trying again in 15 minutes.', 'offline': 'No connection to Strava. Trying again.', 'gone': 'The activity is no longer on Strava.' };
const W = {
  da: { mine: 'Mine cirkler', connected: 'Du er forbundet. Tag ud og kør i ring. Teksten kommer af sig selv på nye ture, som regel efter få minutter.',
    ready: 'Klar til et billede', readyInfo: 'De her ture har fået teksten. Strava lader ikke apps lægge billeder op, så billedet sætter du selv på: gem det, åbn turen, tryk Rediger, og vælg billedet.',
    none: 'Ingen ture har fået teksten de sidste 7 dage. Tag ud og kør i ring, eller vælg en tidligere tur herunder.', save: 'Gem billedet', saved: 'Billedet er gemt',
    all: 'Seneste ture', allInfo: 'Sæt flueben ved tidligere ture, der også skal have teksten.', write: 'Skriv teksten på de valgte', show: 'Se tekst og billede', noRides: 'Strava viste ingen ture.',
    set: 'Indstillinger', which: 'Nye ture, der får teksten', w0: 'Alle med GPS', w50: 'Kun dem, der er mindst 50 % runde', off: 'Ingen lige nu', language: 'Sprog i teksten', keep: 'Gem',
    stop: 'Afbryd forbindelsen', stopInfo: 'Så sletter vi alt om dig hos os. Tekster, der allerede står på Strava, bliver stående.', bye: 'Forbindelsen er afbrudt, og alt om dig er slettet her.',
    add: 'Skriv teksten på Strava', copy: 'Kopiér teksten', copied: 'Kopieret', back: 'Tilbage til Mine cirkler', home: 'Til Cirkelator', again: 'Prøv igen', other: 'English', privacy: 'Privatliv',
    scopes: 'Vi mangler lov til at læse dine aktiviteter og skrive i beskrivelsen. Prøv igen, og lad felterne være afkrydset.', failed: 'Det lykkedes ikke at forbinde. Måske er der ikke plads til flere lige nu. Prøv igen senere.', signin: 'Forbind med Strava for at se dine cirkler.', wrong: 'Noget gik galt', notfound: 'Siden findes ikke' },
  en: { mine: 'My circles', connected: 'You are connected. Go and ride in circles. New activities get the text by themselves, usually within a few minutes.',
    ready: 'Ready for a picture', readyInfo: 'These activities got the text. Strava does not let apps add pictures, so you add it yourself: save it, open the activity, choose Edit and pick the picture.',
    none: 'No activities got the text in the last 7 days. Go and ride in circles, or choose an earlier activity below.', save: 'Save the picture', saved: 'Picture saved',
    all: 'Latest activities', allInfo: 'Tick earlier activities that should get the text too.', write: 'Write the text on the ticked ones', show: 'See text and picture', noRides: 'Strava showed no activities.',
    set: 'Settings', which: 'New activities that get the text', w0: 'All with GPS', w50: 'Only those at least 50% round', off: 'None for now', language: 'Language of the text', keep: 'Save',
    stop: 'Disconnect', stopInfo: 'Then we delete everything about you here. Text that is already on Strava stays there.', bye: 'You are disconnected, and everything about you here is deleted.',
    add: 'Write the text on Strava', copy: 'Copy the text', copied: 'Copied', back: 'Back to My circles', home: 'To Cirkelator', again: 'Try again', other: 'Dansk', privacy: 'Privacy',
    scopes: 'We need permission to read your activities and to write in the description. Try again and leave the boxes ticked.', failed: 'Could not connect. There may be no room for more people right now. Try again later.', signin: 'Connect with Strava to see your circles.', wrong: 'Something went wrong', notfound: 'No such page' }
};
const PRIVACY = {
  da: c => ['Privatliv', `Cirkelator er lavet af arrangørerne af Danmarks største cirkel. Spørgsmål eller ønske om sletning: ${c}.`,
    'Når du forbinder med Strava, får Cirkelator lov til at læse dine aktiviteter og skrive i deres beskrivelse. Vi bruger det kun til at regne ud, hvor rund din tur er, tilføje teksten nederst i beskrivelsen og vise dig dine egne cirkler og billeder.',
    'Vi gemmer dit Strava-nummer, adgangsnøglen (krypteret) og dine valg, indtil du afbryder forbindelsen. For ture, vi har behandlet, gemmer vi navn, dato, længde, stigning, enhed, score og resultat i højst 7 dage. GPS-sporet læses, når det skal bruges, og gemmes ikke.',
    'Kun du kan se dine ture her. Vi sælger ikke data, deler dem ikke med andre, viser ikke reklamer og bruger dem ikke til kunstig intelligens. Siden ligger hos Netlify, som behandler data på vores vegne og kan gøre det uden for EU.',
    'Grundlaget er dit samtykke, og du kan trække det tilbage når som helst: tryk Afbryd forbindelsen på Mine cirkler, eller fjern Cirkelator på Strava under Indstillinger, Mine apps. Så sletter vi alt om dig med det samme. Du har også ret til indsigt og rettelse, og du kan klage til Datatilsynet.',
    'Vi bruger én cookie, som husker, at du er logget ind. Strava står ikke bag Cirkelator, men kan se og bruge oplysninger om, hvordan Cirkelator bruger Stravas system, også når det sker for dig.'],
  en: c => ['Privacy', `Cirkelator is made by the organisers of Danmarks største cirkel. Questions, or to have data deleted: ${c}.`,
    'When you connect with Strava, Cirkelator may read your activities and write in their descriptions. We use this only to work out how round your activity is, to add the text at the end of the description, and to show you your own circles and pictures.',
    'We keep your Strava number, the access key (encrypted) and your choices until you disconnect. For activities we have handled we keep the name, date, length, climb, device, score and outcome for at most 7 days. The GPS track is read when it is needed and is not kept.',
    'Only you can see your activities here. We do not sell data, share it with others, show ads or use it for artificial intelligence. The site is hosted by Netlify, which handles data on our behalf and may do so outside the EU.',
    'The legal basis is your consent, and you can withdraw it at any time: press Disconnect on My circles, or remove Cirkelator on Strava under Settings, My Apps. We then delete everything about you at once. You also have the right to see and correct your data, and you can complain to the Danish Data Protection Agency (Datatilsynet).',
    'We use one cookie, which remembers that you are signed in. Cirkelator is not made or endorsed by Strava, but Strava may collect and use information about how Cirkelator uses its system, also when it does so for you.']
};
const SEEN = /cirkulær aktivitet|circular activity/i, DAY = 86400000, KEEP = 6.9 * DAY; // under Strava's seven days
const hasText = w => /^(text added|already there)/.test(w || '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const SCRIPT = `document.addEventListener('click',async e=>{const b=e.target.closest('button[data-pic],button[data-copy]');if(!b)return;const was=b.textContent;
if(b.dataset.copy){await navigator.clipboard.writeText(document.getElementById('text').textContent);b.textContent=b.dataset.copy;setTimeout(()=>{b.textContent=was},1800);return}
b.disabled=true;try{const r=await fetch(b.dataset.pic);if(!r.ok)throw 0;const x=await r.blob(),f=new File([x],b.dataset.name,{type:'image/png'});
if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});else{const a=document.createElement('a');a.href=URL.createObjectURL(x);a.download=b.dataset.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}b.textContent='✓ '+b.dataset.saved}catch{}b.disabled=false});`;

class StravaError extends Error { constructor(status, text) { super(`Strava ${status}: ${text.slice(0, 200)}`); this.status = status; } }

// store: get, set, add (only if new, true when it was), del, list(prefix); all async, values are plain objects.
// wake(names): have these entries of the to-do list dealt with soon, by calling deal(names).
module.exports = function app({ ID, SECRET, PUBLIC, store, wake, Core, words, RACE, picture, LINK = () => '', SIGN, RACELINE = false, OPEN = false, CONTACT = '', HOOK = true, SOLO = false, HOME = '/cirkelator/', RETRY = 120000, BUTTON = HOME + 'strava-connect.svg',
  WEB = 'https://www.strava.com', API = 'https://www.strava.com/api/v3' }) { // Strava moves the API to https://www.api-v3.strava.com by 1 June 2027
  const { circleText, numText, kmsText } = words, secure = PUBLIC.startsWith('https');
  const said = (lang, w) => { const m = (lang === 'da' ? DA : EN)[w]; return m ?? w; };

  // ---- keys are stored encrypted, and the sign-in cookie is signed. Both with keys made from the Client Secret ----
  const keyFor = use => crypto.createHmac('sha256', SECRET).update(use).digest();
  function seal(o) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyFor('store'), iv), b = Buffer.concat([c.update(JSON.stringify(o)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); }
  function unseal(s) { try { const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', keyFor('store'), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])); } catch { return null; } }
  const sign = s => crypto.createHmac('sha256', keyFor('cookie')).update(s).digest('base64url');
  const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
  const verify = keyFor('webhook').toString('hex').slice(0, 32);

  // ---- Strava ----
  async function call(url, options = {}) {
    const r = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) }), text = await r.text();
    if (!r.ok) throw new StravaError(r.status, text);
    return text ? JSON.parse(text) : null;
  }
  const form = o => ({ method: 'POST', body: new URLSearchParams({ client_id: ID, client_secret: SECRET, ...o }) });
  async function person(id) { const p = id && await store.get('person/' + id), keys = p && unseal(p.keys); return keys ? { ...p, ...keys, id: String(id) } : null; }
  const savePerson = p => store.set('person/' + p.id, { lang: p.lang, min: p.min, on: p.on, keys: seal({ access: p.access, refresh: p.refresh, expires: p.expires }) });
  async function api(me, where, options = {}) {
    if (me.expires < Date.now() / 1000 + 300) {
      const now = await person(me.id); if (!now) throw new StravaError(401, 'not connected');
      if (now.expires < Date.now() / 1000 + 300) {
        try { const t = await call(WEB + '/oauth/token', form({ grant_type: 'refresh_token', refresh_token: now.refresh })); Object.assign(now, { access: t.access_token, refresh: t.refresh_token, expires: t.expires_at }); } catch (e) { if (e.status === 400) e.status = 401; throw e; }
        await savePerson(now); // the old refresh token is dead now
      }
      Object.assign(me, now);
    }
    return call(API + where, { ...options, headers: { ...options.headers, Authorization: 'Bearer ' + me.access } });
  }
  async function forget(id) { for (const k of [...await store.list(`ride/${id}/`), ...await store.list(`todo/${id}/`), ...await store.list(`lock/${id}/`), 'person/' + id]) await store.del(k); }

  // ---- one activity ----
  // LINK: the race site, last in the automatic text. An empty LINK leaves it out, if Strava sees it as advertising.
  // RACELINE: also the race's name and dates above the link. The text people copy themselves in Cirkelator doesn't have them either.
  const full = d => d.text + (d.link ? (RACELINE ? '\n' : '\n\n') + d.link : '');
  async function describe(me, id, times) {
    const s = await api(me, `/activities/${id}/streams?keys=latlng&key_by_type=true`).catch(e => { if (e.status === 404) return null; throw e; });
    const track = (s?.latlng?.data || []).map(p => [p[1], p[0]]);
    if (track.length < 20 || Core.length(track) < 300) return { why: 'no GPS track' };
    const m = Core.score(track);
    return { ...m, track, link: LINK(), text: [circleText(me.lang, m.score, 2 * m.radius, times), RACELINE && (SIGN ?? '🏁 ' + RACE[me.lang])].filter(Boolean).join('\n\n') };
  }
  async function write(me, x, d) { // x: the activity, just read, so that text added meanwhile by the person or another app is kept
    const now = x.description || '';
    if (SEEN.test(now)) return 'already there';
    const put = text => api(me, `/activities/${x.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description: now ? now + '\n\n' + text : text }) });
    // Read it back: what counts is what Strava kept.
    const kept = async () => (await api(me, `/activities/${x.id}`)).description || '';
    const plain = async done => { await put(d.text); return SEEN.test(await kept()) ? done : 'Strava did not keep the text'; };
    if (!d.link) return plain('text added');
    // Strava has refused descriptions with a web address in them. The text matters most, so then it goes in without the link.
    try { await put(full(d)); } catch (e) { if (e.status !== 400 && e.status !== 422) throw e; return plain('text added, link refused'); }
    const after = await kept();
    if (!SEEN.test(after)) return plain('text added, link refused');
    return after.includes(d.link.replace(/^https?:\/\//, '')) ? 'text added' : 'text added, link removed';
  }
  const facts = x => ({ name: x.name, date: (x.start_date_local || '').slice(0, 10), distance: x.distance || 0, climb: x.total_elevation_gain || 0, ...(x.device_name && { device_name: x.device_name }) }); // the device is shown next to the picture: Garmin asks for that
  const wrong = e => e.status === 401 ? 'access' : e.status === 429 ? 'pause' : e.status === 404 ? 'gone' : !e.status && /fetch failed|timeout|aborted/i.test(e.message) ? 'offline' : e.message;

  // ---- the to-do list: an activity stays on it until it is dealt with, so nothing is lost when something stops halfway ----
  // t: { write, asked (chosen by hand), fresh (new, so the GPS track may still be on its way), tries, after }
  async function todo(who, id, t) { const name = `todo/${who}/${id}`; if (t.asked) await store.set(name, t); else await store.add(name, t); return name; }
  async function deal(names) {
    for (const name of names) {
      const [, who, id] = name.split('/'), lock = `lock/${who}/${id}`;
      if (!await store.add(lock, { at: Date.now() })) { // someone else is on it, unless that was long ago
        const l = await store.get(lock); if (l && Date.now() - l.at < 300000) continue;
        await store.set(lock, { at: Date.now() });
      }
      try {
        const t = await store.get(name); if (!t || (t.after || 0) > Date.now()) continue;
        const me = await person(who); if (!me) { await store.del(name); continue; }
        let what, again = 0, x = null, d = null;
        try {
          d = await describe(me, id); x = await api(me, `/activities/${id}`);
          if (d.why) { again = t.fresh && (t.tries || 0) < 5 ? RETRY : 0; what = again ? 'waiting for GPS' : d.why; }
          else if (!t.write) what = 'automatic text was off';
          else if (!t.asked && d.score * 100 < me.min) what = 'below the chosen limit';
          else what = await write(me, x, d);
        } catch (e) {
          what = wrong(e); console.error(id, e.message);
          again = e.status === 429 ? 900000 : e.status === 401 || e.status === 404 || (t.tries || 0) > 8 ? 0 : RETRY * 2 ** Math.min(6, t.tries || 0);
        }
        if (!await store.get('person/' + who)) { await store.del(name); continue; } // disconnected meanwhile: leave nothing behind
        const before = await store.get(`ride/${who}/${id}`);
        await store.set(`ride/${who}/${id}`, { ...before, ...(x && facts(x)), ...(d?.score != null && { percent: Math.round(d.score * 100) }), what, at: Date.now() });
        if (again) await store.set(name, { ...t, tries: (t.tries || 0) + 1, after: Date.now() + again }); else await store.del(name);
        console.log(id, what);
      } finally { await store.del(lock); }
    }
  }
  // Now and then: what is still waiting, and what is too old to keep.
  async function tick() {
    if (HOOK && (await store.get('sub'))?.callback !== PUBLIC + '/strava/webhook') await subscribe().catch(e => console.error('subscribe:', e.message));
    for (const k of await store.list('ride/')) { const r = await store.get(k); if (r && Date.now() - r.at > KEEP) await store.del(k); }
    const due = []; for (const k of await store.list('todo/')) { const t = await store.get(k); if (t && (t.after || 0) <= Date.now()) due.push(k); }
    if (due.length) await wake(due);
  }
  // Strava tells us about new activities at one address, the same for everyone.
  async function subscribe() {
    const auth = new URLSearchParams({ client_id: ID, client_secret: SECRET }), callback = PUBLIC + '/strava/webhook'; let id = null;
    for (const s of await call(`${API}/push_subscriptions?${auth}`)) {
      if (s.callback_url === callback) id = s.id;
      else await call(`${API}/push_subscriptions/${s.id}?${auth}`, { method: 'DELETE' }); // left over from an earlier address
    }
    id ??= (await call(API + '/push_subscriptions', form({ callback_url: callback, verify_token: verify }))).id;
    await store.set('sub', { id, callback }); // the address too, so that tick() sees it when the site gets a new one
  }

  // ---- pages ----
  const page = (lang, title, body, { code = 200, again = 0, cookies = [] } = {}) => {
    const html = `<!DOCTYPE html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">${again ? `<meta http-equiv="refresh" content="${again}">` : ''}<title>${esc(title)}, Cirkelator</title><style>
@font-face{font-family:"Barlow Condensed";src:url(${HOME}barlow-700.woff2) format("woff2");font-weight:700}@font-face{font-family:"Public Sans";src:url(${HOME}public-sans.woff2) format("woff2");font-weight:100 900}
:root{color-scheme:light dark;--ink:light-dark(#13222e,#e4ebed);--line:light-dark(#c3cdd1,#2e4250);--red:light-dark(#c8102e,#ff4b5c);--on:light-dark(#fff,#1a0508);--soft:light-dark(#56666f,#93a3ab);--top:light-dark(#fff,#13222e);--strava:light-dark(#c74200,#ff7a33)}*{box-sizing:border-box}
body{margin:0;background:light-dark(#f1f4f4,#0d1820);color:var(--ink);font:17px/1.55 "Public Sans",system-ui,sans-serif}main{max-width:960px;margin:auto;padding:28px 20px 80px}
h1,h2{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-weight:700;line-height:.95;margin:0}h1{font-size:clamp(56px,13vw,104px);letter-spacing:-.015em;margin:18px 0 20px}h2{font-size:38px;margin-bottom:10px}section{border-top:2px solid;margin-top:40px;padding-top:18px}
a{color:inherit;text-underline-offset:3px}nav{display:flex;justify-content:space-between;gap:16px}p{max-width:62ch;margin:8px 0 16px}.soft{color:var(--soft);font-size:15px}
button,.go{display:inline-block;font:700 20px/1.1 "Barlow Condensed","Arial Narrow",sans-serif;background:none;color:var(--ink);border:1.5px solid;border-radius:6px;min-height:46px;padding:11px 18px;cursor:pointer;text-decoration:none}button:hover{background:var(--top)}.go,.go:hover{background:var(--red);color:var(--on);border-color:var(--red)}
.view{color:var(--strava);font-weight:700}.note{background:var(--top);border-left:5px solid var(--red);padding:12px 16px;border-radius:0 6px 6px 0;max-width:none}
.pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:26px}figure{margin:0}img{width:100%;height:auto;aspect-ratio:4/5;display:block;border-radius:6px;border:1px solid var(--line);background:var(--top)}figcaption{padding-top:8px;overflow-wrap:anywhere}.row{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin-top:10px}
ul{list-style:none;padding:0;margin:0 0 20px}li{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:4px 10px;border-top:1px solid var(--line);padding:12px 0;overflow-wrap:anywhere}li>div:last-child{text-align:right}li label{cursor:pointer}
input[type=checkbox],input[type=radio]{width:22px;height:22px;accent-color:var(--red);margin:2px 0;flex:none}fieldset{border:0;padding:0;margin:0 0 18px}legend{font-weight:600;padding:0}fieldset label{display:flex;gap:10px;align-items:center;min-height:40px}form{margin:0}
#text{white-space:pre-line;background:var(--top);border-radius:6px;padding:14px 16px;max-width:560px;overflow-wrap:anywhere}.one{max-width:380px}:focus-visible{outline:3px solid var(--red);outline-offset:2px}@media(max-width:560px){li{grid-template-columns:34px minmax(0,1fr)}li>div:last-child{grid-column:2;text-align:left}}</style><main>${body}</main><script>${SCRIPT}</script></html>`;
    const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': `default-src 'self'; img-src 'self' blob:; connect-src 'self' blob:; style-src 'unsafe-inline'; script-src 'sha256-${crypto.createHash('sha256').update(SCRIPT).digest('base64')}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'` });
    cookies.forEach(c => h.append('Set-Cookie', c));
    return new Response(html, { status: code, headers: h });
  };
  const go = (to, ...cookies) => { const h = new Headers({ Location: to, 'Cache-Control': 'no-store' }); cookies.forEach(c => h.append('Set-Cookie', c)); return new Response(null, { status: 303, headers: h }); };
  const cookie = (name, value, seconds) => `${name}=${value}; Path=/strava; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? '; Secure' : ''}`;
  const nav = (lang, at) => `<nav><a href="${HOME}">← ${W[lang].home}</a><a href="${at}lang=${lang === 'da' ? 'en' : 'da'}">${W[lang].other}</a></nav>`;
  const connect = lang => `<a class="connect" href="/strava/connect?lang=${lang}">${BUTTON ? `<img src="${BUTTON}" alt="Connect with Strava" style="width:auto;height:48px;aspect-ratio:auto;border:0;background:none">` : '<span class="go" style="background:#fc5200;border-color:#fc5200;color:#fff">Connect with Strava</span>'}</a>`;
  const foot = lang => `<p class="soft" style="margin-top:40px"><a href="/strava/privacy?lang=${lang}">${W[lang].privacy}</a></p>`;
  const outside = (lang, text, code) => page(lang, text, `${nav(lang, '/strava/mine?')}<h1>${W[lang].mine}</h1><p>${text}</p>${connect(lang)}${foot(lang)}`, { code });
  const km = (lang, m) => kmsText(lang, m) + ' km', view = id => `<a class="view" href="https://www.strava.com/activities/${id}" target="_blank" rel="noopener">View on Strava</a>`;
  const saver = (lang, id, date) => `<button type="button" class="go" data-pic="/strava/picture/${id}.png" data-name="cirkel-${esc(date)}-${id}.png" data-saved="${W[lang].saved}">${W[lang].save}</button>`;
  const about = (lang, x) => `<strong>${esc(x.name)}</strong><br><span class="soft">${km(lang, x.distance || 0)}, ${esc((x.date ?? x.start_date_local ?? '').slice(0, 10))}${x.device_name ? ', ' + esc(x.device_name) : ''}</span>`;

  async function mine(me, lang, p) {
    const w = W[lang], rides = {}, waiting = new Set((await store.list(`todo/${me.id}/`)).map(k => k.split('/')[2]));
    await Promise.all((await store.list(`ride/${me.id}/`)).map(async k => { const r = await store.get(k); if (r && Date.now() - r.at < KEEP) rides[k.split('/')[2]] = r; }));
    let list = [], problem = '';
    try { list = await api(me, '/athlete/activities?per_page=30'); } catch (e) { problem = wrong(e); if (problem === 'access') { await forget(me.id); return outside(lang, said(lang, 'access'), 401); } }
    const cards = Object.entries(rides).filter(([, r]) => hasText(r.what)).sort((a, b) => b[1].date.localeCompare(a[1].date) || b[0] - a[0]).slice(0, 9);
    const status = id => { const s = waiting.has(id) ? (/again|GPS|pause|offline/.test(rides[id]?.what) ? rides[id].what : 'waiting') : rides[id]?.what || 'unknown'; return [s, `<span class="${hasText(s) ? '' : 'soft'}">${hasText(s) ? '✓ ' : ''}${esc(said(lang, s))}</span>`]; };
    const mode = !me.on ? 'off' : me.min ? '50' : '0', radio = (name, v, text, now) => `<label><input type="radio" name="${name}" value="${v}"${v === now ? ' checked' : ''}>${text}</label>`;
    return page(lang, w.mine, `${nav(lang, '/strava/mine?')}<h1>${w.mine}</h1>${p.has('new') ? `<p class="note">${w.connected}</p>` : ''}${problem ? `<p class="note">${esc(said(lang, problem))}</p>` : ''}
<section><h2>${w.ready}</h2>${cards.length ? `<p>${w.readyInfo}</p><div class="pics">${cards.map(([id, r]) => `<figure><a href="/strava/ride/${id}"><img loading="lazy" src="/strava/picture/${id}.png" alt="${esc(r.name)}, ${r.percent}%" width="1080" height="1350"></a><figcaption>${about(lang, r)}<div class="row">${saver(lang, id, r.date)}${view(id)}</div></figcaption></figure>`).join('')}</div>` : `<p>${w.none}</p>`}</section>
<section><h2>${w.all}</h2>${list.length ? `<p>${w.allInfo}</p><form method="post" action="/strava/add"><ul>${list.map(x => { const id = String(x.id), [s, shown] = status(id); return `<li><div>${hasText(s) || s === 'waiting' || s === 'no GPS track' ? '' : `<input type="checkbox" name="pick" value="${id}" id="a${id}">`}</div><label for="a${id}">${about(lang, x)}</label><div>${shown}${shown.includes('></span>') ? '' : '<br>'}<a class="soft" href="/strava/ride/${id}">${w.show}</a></div></li>`; }).join('')}</ul><button class="go">${w.write}</button></form>` : `<p>${w.noRides}</p>`}</section>
<section><h2>${w.set}</h2><form method="post" action="/strava/settings"><fieldset><legend>${w.which}</legend>${radio('mode', '0', w.w0, mode)}${radio('mode', '50', w.w50, mode)}${radio('mode', 'off', w.off, mode)}</fieldset><fieldset><legend>${w.language}</legend>${radio('lang', 'da', 'Dansk', me.lang)}${radio('lang', 'en', 'English', me.lang)}</fieldset><button>${w.keep}</button></form>
<form method="post" action="/strava/stop" style="margin-top:30px"><p class="soft">${w.stopInfo}</p><button>${w.stop}</button></form></section>${foot(lang)}`, { again: waiting.size && [...waiting].some(id => !rides[id] || status(id)[0] === 'waiting') ? 5 : 0 });
  }
  async function own(me, id) { const x = await api(me, `/activities/${id}`); if (String(x.athlete?.id) !== me.id) throw new StravaError(404, 'not theirs'); return x; }
  async function drawn(me, id) { // the picture is made each time it is asked for and never stored
    const kept = await store.get(`ride/${me.id}/${id}`), x = kept?.name != null ? kept : facts(await own(me, id)), d = await describe(me, id);
    if (d.why) return null;
    const da = me.lang === 'da', lines = [km(me.lang, x.distance), `Diameter ${km(me.lang, 2 * d.radius)}`];
    if (x.climb) lines.push(numText(me.lang, x.climb, 0) + (da ? ' m stigning' : ' m climb'));
    return picture(d.track, d, lines, numText(me.lang, d.score * 100, 0) + (da ? ' %' : '%'), RACE[me.lang]);
  }

  async function handle(q) {
    const u = new URL(q.url), p = u.searchParams, at = u.pathname.replace(/^\/strava\/?/, '').replace(/\/$/, ''), jar = Object.fromEntries((q.headers.get('cookie') || '').split('; ').map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
    const json = o => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }), text = (s, code = 200) => new Response(s, { status: code, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    const asked = p.get('lang') === 'en' ? 'en' : p.get('lang') === 'da' ? 'da' : null;
    if (at === 'webhook') return webhook(q, p, json, text);
    const [who, until, mark] = (jar.cirkel || '').split('.');
    let me = mark && same(mark, sign(who + '.' + until)) && +until > Date.now() ? await person(who) : null;
    if (!me && SOLO) me = await person((await store.list('person/'))[0]?.slice(7));
    const lang = asked || me?.lang || 'da', w = W[lang];
    try {
      if (q.method === 'GET') {
        if (at === 'status') return json({ open: OPEN, me: !!me, link: LINK() });
        if (at === 'privacy') { const [title, ...rest] = PRIVACY[lang](esc(CONTACT) || '–'); return page(lang, title, `${nav(lang, '/strava/privacy?')}<h1>${title}</h1>${rest.map(x => `<p>${x}</p>`).join('')}`); }
        if (at === 'connect') { // while OPEN is off nothing links here, but the organisers can use it to try things out
          const state = crypto.randomBytes(16).toString('hex') + '.' + lang;
          // On your own computer also activities only you can see. Online the service asks for no more than it needs.
          return go(WEB + '/oauth/authorize?' + new URLSearchParams({ client_id: ID, redirect_uri: PUBLIC + '/strava/callback', response_type: 'code', approval_prompt: 'auto', scope: `read,activity:read${SOLO ? '_all' : ''},activity:write`, state }), cookie('cirkelstate', state, 900));
        }
        if (at === 'callback') {
          const state = p.get('state') || '', l = state.endsWith('.en') ? 'en' : 'da';
          if (!state || !same(jar.cirkelstate || '', state)) return outside(l, W[l].failed, 400);
          const got = (p.get('scope') || '').split(',');
          if (p.get('error') || !got.includes('activity:write') || !got.some(s => s.startsWith('activity:read'))) return outside(l, W[l].scopes, 400);
          let t; try { t = await call(WEB + '/oauth/token', form({ grant_type: 'authorization_code', code: p.get('code') || '' })); } catch (e) { console.error('connect:', e.message); return outside(l, W[l].failed, 502); }
          const id = String(t.athlete.id), old = await store.get('person/' + id);
          await savePerson({ lang: l, min: 0, on: true, ...old, id, access: t.access_token, refresh: t.refresh_token, expires: t.expires_at });
          if (HOOK) await subscribe().catch(e => console.error('subscribe:', e.message)); // tried again later if it fails
          const end = Date.now() + 180 * DAY;
          return go(`/strava/mine?new=1&lang=${l}`, cookie('cirkel', `${id}.${end}.${sign(id + '.' + end)}`, 180 * 86400), cookie('cirkelstate', '', 0));
        }
        if (at === '' || at === 'mine') return me ? await mine(me, lang, p) : outside(lang, p.has('bye') ? w.bye : w.signin, 200);
        const one = /^(ride|picture)\/(\d{1,19})(\.png)?$/.exec(at);
        if (one && !me) return outside(lang, w.signin, 401);
        if (one && one[1] === 'picture') { const b = await drawn(me, one[2]); return b ? new Response(b, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=3600' } }) : text('', 404); }
        if (one) {
          const id = one[2], x = await own(me, id), d = await describe(me, id), there = SEEN.test(x.description || '');
          return page(lang, x.name, `${nav(lang, `/strava/ride/${id}?`)}<h1>${d.why ? w.mine : numText(lang, d.score * 100, 0) + (lang === 'da' ? ' %' : '%')}</h1><p>${about(lang, x)}</p><p>${view(id)}</p>${d.why ? `<p>${esc(said(lang, d.why))}</p>` : `<section><p id="text">${esc(full(d))}</p><div class="row">${there ? `<span>✓ ${esc(said(lang, 'already there'))}</span>` : `<form method="post" action="/strava/add"><input type="hidden" name="pick" value="${id}"><button class="go">${w.add}</button></form>`}<button type="button" data-copy="${w.copied}">${w.copy}</button></div></section>
<section><figure class="one"><img src="/strava/picture/${id}.png" alt="${esc(x.name)}" width="1080" height="1350"><div class="row">${saver(lang, id, facts(x).date)}</div></figure></section>`}<p style="margin-top:36px"><a href="/strava/mine">${w.back}</a></p>`);
        }
      } else if (q.method === 'POST') {
        if (q.headers.get('origin') !== PUBLIC) return text('Not allowed', 403); // other websites must not press the buttons here
        if (!me) return outside(lang, w.signin, 401);
        const f = new URLSearchParams(await q.text());
        if (at === 'add') { const names = []; for (const id of f.getAll('pick').filter(x => /^\d{1,19}$/.test(x)).slice(0, 30)) names.push(await todo(me.id, id, { write: true, asked: true })); if (names.length) await wake(names); return go('/strava/mine'); }
        if (at === 'settings') { const m = f.get('mode'); await savePerson({ ...me, on: m !== 'off', min: m === '50' ? 50 : 0, lang: f.get('lang') === 'en' ? 'en' : 'da' }); return go('/strava/mine'); }
        if (at === 'stop') { await call(WEB + '/oauth/deauthorize', { method: 'POST', headers: { Authorization: 'Bearer ' + me.access } }).catch(e => console.error('deauthorize:', e.message)); await forget(me.id); return go(`/strava/mine?bye=1&lang=${lang}`, cookie('cirkel', '', 0)); }
      }
      return page(lang, w.notfound, `${nav(lang, '/strava/mine?')}<h1>${w.notfound}</h1>`, { code: 404 });
    } catch (e) { console.error(at, e.message); return page(lang, w.wrong, `${nav(lang, '/strava/mine?')}<h1>${w.wrong}</h1><p>${esc(e.status ? said(lang, wrong(e)) : '')}</p><p><a href="/strava/mine">${w.back}</a></p>`, { code: e.status === 404 ? 404 : 502 }); }
  }
  async function webhook(q, p, json, text) {
    if (q.method === 'GET') return same(p.get('hub.verify_token') || '', verify) ? json({ 'hub.challenge': p.get('hub.challenge') }) : text('', 403);
    let e; try { e = JSON.parse(await q.text()); } catch { return text('', 400); }
    const sub = await store.get('sub'), who = String(e.owner_id);
    if (!sub || e.subscription_id !== sub.id || !/^\d+$/.test(who)) return text('');
    const p1 = await store.get('person/' + who); if (!p1) return text('');
    if (e.object_type === 'athlete' && String(e.updates?.authorized) === 'false') await forget(who);
    if (e.object_type === 'activity' && Number.isSafeInteger(e.object_id)) {
      if (e.aspect_type === 'create' && p1.on) await wake([await todo(who, e.object_id, { write: true, fresh: true })]);
      if (e.aspect_type === 'delete') { await store.del(`ride/${who}/${e.object_id}`); await store.del(`todo/${who}/${e.object_id}`); }
    }
    return text(''); // Strava wants its answer within two seconds
  }
  return { handle, deal, tick, todo, person, savePerson, api, forget, wrong, said };
};
