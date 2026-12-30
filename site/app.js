{
const $ = id => document.getElementById(id);
const all = s => [...document.querySelectorAll(s)];
const N = ROUTE.pts.length - 1;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const text = {
  en: { tba: 'To be announced', start: 'Start in Aarhus', finish: 'Finish in Aarhus', near: p => `, near ${p}`, at: h => `${h} into the race`,
        total: h => `All the way around in ${h}, without stops or ferry waits.`, hour: 'h', race: 'The race', round: s => `${s}% circular`, ferry: 'ferry',
        fail: "That didn't go through, and nothing was saved. Check your connection and try again.",
        some: (done, left) => `${done} went through, but not ${left}. Press send again, and we'll only send what is missing.`, sending: 'Sending…' },
  da: { tba: 'Kommer senere', start: 'Start i Aarhus', finish: 'Mål i Aarhus', near: p => `, nær ${p}`, at: h => `${h} inde i løbet`,
        total: h => `Hele vejen rundt på ${h}, uden pauser og ventetid ved færgerne.`, hour: 't', race: 'Løbet', round: s => `${s} % cirkulær`, ferry: 'færge',
        fail: 'Det gik ikke igennem, og intet blev gemt. Tjek forbindelsen, og prøv igen.',
        some: (done, left) => `${done} er sendt, men ikke ${left}. Tryk send igen, så sender vi kun det, der mangler.`, sending: 'Sender…' },
};
let lang = 'da';
try { lang = localStorage.getItem('lang') === 'en' ? 'en' : 'da'; localStorage.setItem('lang', lang); } catch {}   // Cirkelator reads the same choice
const danish = {};
all('[data-t]').forEach(e => danish[e.dataset.t] = e.innerHTML);
Object.assign(danish, {
  'hero.see': 'Se løbet',
  'su.mate': 'Holdkammerat',
  'su.remove': 'Fjern',
  'su.done.team': 'I er tilmeldt',
  'su.mode.together': 'Samlet',
  'su.mode.individual': 'Hver for sig',
  'su.mode.together.help': 'Alle kører hele cirklen sammen.',
  'su.mode.individual.help': 'Alle kører hele cirklen i eget tempo.',
  'su.mode.relay.help': 'I deler cirklen mellem jer.',
  'su.mode.unsure.help': 'Tilmeld dig nu og hold mulighederne åbne – vi kontakter dig, hvis valget ikke er klart en måned før løbet.',
  'su.mode.error': 'Vælg, hvordan holdet skal køre.',
});
all('[data-ph]').forEach(e => danish[e.dataset.ph] = e.placeholder);
all('[data-label]').forEach(e => danish[e.dataset.label] = e.ariaLabel);

// ---- Sign-up mode, from config.js ----
const mode = CONFIG.signup, link = /^https:/.test(mode);
if (mode === 'closed') $('closed').hidden = false;
else if (link || mode === 'netlify') $('open').hidden = false;
else $('soon').hidden = false;
if (link) { $('elsewhere').href = mode; $('elsewhere').hidden = false; }
if (mode === 'netlify') $('form').hidden = $('store').hidden = false;
else if (mode === 'soon') {   // the form can be read, but not filled in or sent
  $('form').hidden = false; $('form').classList.add('locked');
  for (const e of $('form').elements) e.disabled = true;
  $('send').hidden = true;
}
if (!link && mode !== 'netlify') { $('cta').href = '#race'; $('cta').dataset.t = 'hero.see'; }

// ---- Drawings ----
const path = pts => 'M' + pts.map(p => p.join(' ')).join('L');
const line = path(ROUTE.pts);
const start = ROUTE.pts[0];
// The perfect circle, with a mark on it for every 5 km of the route and a number for every 50.
// Each mark points at the place on the route where that many kilometres are done.
const kms = Array.from({ length: Math.ceil(ROUTE.km / 5) - 1 }, (_, k) => 5 * (k + 1));
const circle = '<circle class="perfect" r="400"/>' + kms.map(km => {
  const [x, y] = ROUTE.pts[Math.round(km / ROUTE.km * N)], r = Math.hypot(x, y), big = km % 50 === 0;
  const at = d => `${(x / r * d).toFixed(1)} ${(y / r * d).toFixed(1)}`, [tx, ty] = at(462).split(' ');
  return `<g class="mark${big ? ' big' : ''}"><path d="M${at(400)}L${at(big ? 442 : 426)}"/>${big ? `<text x="${tx}" y="${+ty + 8}" text-anchor="middle">${km}</text>` : ''}</g>`;
}).join('');
const land = `<path class="land" d="${ROUTE.land}"/>`;
$('hero-map').innerHTML = `${land}<path class="line" id="hero-line"/><g class="marks">${circle}</g>
  <circle class="dot" r="9" cx="${ROUTE.pts[0][0]}" cy="${ROUTE.pts[0][1]}"/>`;
// One line that grows from Aarhus and all the way round, point by point. (Dashed-line tricks draw it in several places at once on some phones.)
const heroMarks = [...$('hero-map').querySelectorAll('.mark')];
const drawHero = p => {
  $('hero-line').setAttribute('d', p < 1 ? path(ROUTE.pts.slice(0, Math.round(p * N) + 1)) : line);
  heroMarks.forEach((m, k) => m.classList.toggle('hit', kms[k] <= p * ROUTE.km));
};
if (calm.matches) drawHero(1);
else {
  let from;
  const step = now => {
    from ??= now;
    const t = Math.min(1, (now - from) / 2800);
    drawHero(t * t * (3 - 2 * t));          // starts and ends gently
    if (t < 1) requestAnimationFrame(step);
  };
  drawHero(0); requestAnimationFrame(step);
}

const spot = km => ROUTE.pts[Math.round(km / ROUTE.km * N) % N];
const ferries = ['Udbyhøj', 'Agger'];
const drawRing = () => {
  const names = ROUTE.places.filter(p => p[0] !== 'Thyborøn').map(([n, km]) => {
    const [x, y] = spot(km), r = Math.hypot(x, y), f = ferries.includes(n), k = (r - 24) / r;
    const label = n === 'Agger' ? 'Agger–Thyborøn' : n;
    return `<circle class="${f ? 'port' : 'town'}" cx="${x}" cy="${y}" r="${f ? 9 : 6}"/>
      <text x="${x * k}" y="${y * k + 8}" text-anchor="${Math.abs(x) < 110 ? 'middle' : x > 0 ? 'end' : 'start'}"${Math.abs(x) < 110 ? ` dy="${y < 0 ? 14 : -8}"` : ''}>${label}${f ? ` <tspan>${text[lang].ferry}</tspan>` : ''}</text>`;
  }).join('');
  $('ring').innerHTML = `${land}<path class="line" d="${line}"/>
    <path class="ridden" id="ridden"/><g class="marks" id="marks">${circle}</g>${names}<circle class="rider" id="rider" r="15"/>`;
};

const top_ = Math.max(...ROUTE.ele);
const ground = 'M0 120L' + ROUTE.ele.map((e, i) => `${i} ${(118 - e / top_ * 108).toFixed(1)}`).join('L') + `L${N} 120Z`;
$('profile').innerHTML = `<clipPath id="cut"><rect id="cut-r" height="120" width="0"/></clipPath><path d="${ground}"/><path class="past" d="${ground}" clip-path="url(#cut)"/>`;

// The two ways to race: a bunch riding together, and a relay of coloured stretches with a car.
const bike = (r, a, cls = '') => `<circle class="${cls}" r="8" cx="${r}" transform="rotate(${a})"/>`;
$('mode-full').innerHTML = `<circle class="track" r="95"/><g class="spin">${[0, -13, -26, -39].map(a => bike(95, a)).join('')}</g>`;
$('mode-relay').innerHTML = [0, 1, 2, 3].map(i =>
  `<circle class="leg l${i}" r="95" pathLength="100" stroke-dasharray="21 79" transform="rotate(${i * 90 - 86})"/>`).join('')
  + `<g class="spin">${bike(95, 0)}<g transform="translate(66 0) rotate(90)"><rect class="car" x="-15" y="-8" width="30" height="16" rx="5"/><rect class="glass" x="-6" y="-5.5" width="11" height="11" rx="2"/></g></g>`;

// Real routes drawn equally big: the same bends in the roads show less and less.
const drawSizes = () => {
  const race = { km: ROUTE.km, score: CONFIG.routeScore, pts: ROUTE.pts.map(([x, y]) => [x / 4, y / 4]), race: true };
  $('sizes').innerHTML = [...EXAMPLES, race].map((e, i) => `<g transform="translate(${140 + i % 2 * 290} ${135 + (i >> 1) * 300})">
      <path class="road" d="${path(e.pts)}Z"/><circle class="perfect" r="100"/>
      <text class="big" y="6">${e.km} km</text><text y="34">${e.score == null ? '' : text[lang].round(e.score)}</text>
      ${e.race ? `<text class="tag" y="-32">${text[lang].race}</text>` : ''}</g>`).join('');
};

// The ride on Zealand in the spring, drawn like the race route.
const drawTaste = () => {
  const names = TASTE.places.map(([n, x, y]) => {
    const r = Math.hypot(x, y), k = (r - 26) / r, mid = Math.abs(x) < 110;
    return `<circle class="town" cx="${x}" cy="${y}" r="7"/><text x="${x * k}" y="${y * k + 8}" text-anchor="${mid ? 'middle' : x > 0 ? 'end' : 'start'}"${mid ? ` dy="${y < 0 ? 14 : -8}"` : ''}>${n}</text>`;
  }).join('');
  $('taste-map').innerHTML = `<path class="land" d="${TASTE.land}"/><path class="line" d="${path(TASTE.pts)}Z"/><circle class="perfect" r="400"/>${names}
    <circle class="dot" r="13" cx="${TASTE.start[0]}" cy="${TASTE.start[1]}"/>`;
};
drawTaste();

// ---- Ride around ----
const num = (v, d = 0) => v.toLocaleString(lang === 'da' ? 'da-DK' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
const hours = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} ${text[lang].hour} ${m % 60} min`; };
const ride = () => {
  const i = +$('pos').value, v = +$('pace').value, km = i / N * ROUTE.km, t = text[lang];
  const [x, y] = ROUTE.pts[i];
  $('rider').setAttribute('cx', x); $('rider').setAttribute('cy', y);
  $('ridden').setAttribute('d', path(ROUTE.pts.slice(0, i + 1)));
  $('cut-r').setAttribute('width', i);
  $('marks').querySelectorAll('.mark').forEach((m, k) => m.classList.toggle('hit', kms[k] <= km));
  const near = [...ROUTE.places, ['Aarhus', ROUTE.km]].reduce((a, b) => Math.abs(b[1] - km) < Math.abs(a[1] - km) ? b : a);
  const where = i === 0 ? t.start : i === N ? t.finish : t.at(hours(km / v)) + (Math.abs(near[1] - km) < 13 ? t.near(near[0]) : '');
  $('now-km').textContent = `${Math.round(km)} km`;
  $('now-text').textContent = where;
  $('pos').setAttribute('aria-valuetext', `${Math.round(km)} km. ${where}`);
  $('pace-out').textContent = `${v} km/${lang === 'da' ? 't' : 'h'}`;
  $('total').textContent = t.total(hours(ROUTE.km / v));
};

let playing = 0;
const stop = () => { cancelAnimationFrame(playing); playing = 0; };
const play = () => {                       // one slow lap when the map first comes into view
  let t0;
  const step = now => {
    t0 ??= now;
    const p = Math.min(1, (now - t0) / 9000);
    $('pos').value = Math.round(p * N); ride();
    playing = p < 1 ? requestAnimationFrame(step) : 0;
  };
  playing = requestAnimationFrame(step);
};
$('pos').addEventListener('input', ride);
$('pace').addEventListener('input', ride);
for (const e of ['pointerdown', 'keydown']) $('pos').addEventListener(e, stop);
const seen = new IntersectionObserver(es => {
  if (es.some(e => e.isIntersecting)) { seen.disconnect(); if (!calm.matches && $('pos').value === '0') play(); }
}, { threshold: .6 });
seen.observe($('ring'));

// ---- Language ----
const modeHelp = () => {
  const chosen = $('form')?.elements.mode?.value;
  const words = lang === 'da' ? danish : ENGLISH;
  const keys = {
    'Full circle': 'su.mode.together.help',
    'Full circle individually': 'su.mode.individual.help',
    'Relay': 'su.mode.relay.help',
    'Not sure': 'su.mode.unsure.help',
  };
  if ($('mode-help')) $('mode-help').textContent = keys[chosen] ? words[keys[chosen]] : '';
  if (chosen && $('mode-error')) { $('mode-error').hidden = true; $('mode-error').textContent = ''; }
};
const show = () => {
  document.documentElement.lang = lang;
  all('[data-t]').forEach(e => e.innerHTML = (lang === 'da' ? danish : ENGLISH)[e.dataset.t]);
  all('[data-ph]').forEach(e => e.placeholder = (lang === 'da' ? danish : ENGLISH)[e.dataset.ph]);
  all('[data-label]').forEach(e => e.ariaLabel = (lang === 'da' ? danish : ENGLISH)[e.dataset.label]);
  all('.km').forEach(e => e.textContent = ROUTE.km);
  $('lang').textContent = lang === 'da' ? 'English' : 'Dansk';
  $('s-circ').textContent = `${CONFIG.routeScore}${lang === 'da' ? ' ' : ''}%`;
  $('t-km').textContent = `${TASTE.km} km`;
  $('t-circ').textContent = `${TASTE.score}${lang === 'da' ? ' ' : ''}%`;
  $('s-diam').textContent = `${num(ROUTE.radiusKm * 2)} km`;
  $('s-climb').textContent = `${num(ROUTE.climb)} m`;
  $('start-time').textContent = CONFIG.startTime || text[lang].tba;
  drawRing(); drawSizes(); ride();
  modeHelp();
};
$('lang').addEventListener('click', () => {
  lang = lang === 'da' ? 'en' : 'da';
  try { localStorage.setItem('lang', lang); } catch {}
  show();
});
show();

// ---- Settings from config.js ----
$('ask').hidden = !CONFIG.contactEmail;
if (CONFIG.contactEmail) all('.mail').forEach(e => {
  const a = document.createElement('a');
  a.href = `mailto:${CONFIG.contactEmail}`; a.textContent = CONFIG.contactEmail; e.append(a);
});
if (CONFIG.gpx) $('gpx-file').href = CONFIG.gpx;
if (CONFIG.tasteGpx) $('taste-file').href = CONFIG.tasteGpx;
$('taste-gpx').hidden = !CONFIG.tasteGpx;
$('gpx').hidden = !CONFIG.gpx; $('gpx-off').hidden = !!CONFIG.gpx;
if (CONFIG.cirkelatorUrl) for (const e of [$('maker'), ...all('.maker-link')]) e.href = CONFIG.cirkelatorUrl;
$('maker').hidden = !CONFIG.cirkelatorUrl; $('maker-off').hidden = !!CONFIG.cirkelatorUrl;

// ---- Sign-up (stored by Netlify Forms) ----
const preview = location.protocol === 'file:' || /claude|localhost|127\.0\.0\.1/.test(location.hostname);
if (preview && mode === 'netlify') $('preview').hidden = false;
$('form').querySelectorAll('[name=mode]').forEach(input => input.addEventListener('change', modeHelp));
// One person can sign up the whole team. Each rider is sent as an entry of their own, so the list has one row per rider.
const mates = () => [...$('mates').children];
const field = (rider, name) => rider.querySelector(`[name=${name}]`);
let made = 0;
const count = () => {
  mates().forEach((m, i) => m.querySelector('.nr').textContent = i + 2);
  const any = mates().length > 0;
  $('mates-ok').hidden = !any; $('consent-mates').disabled = !any;
  if (!any) $('consent-mates').checked = false;
};
$('add').addEventListener('click', () => {
  const m = document.createElement('div'), id = `mate${++made}`;
  m.className = 'mate'; m.role = 'group'; m.innerHTML = $('me').innerHTML;
  m.querySelectorAll('[id]').forEach(e => e.id = `${id}-${e.id}`);
  m.querySelectorAll('[for]').forEach(e => e.htmlFor = `${id}-${e.htmlFor}`);
  m.querySelectorAll('input,textarea').forEach(e => { e.autocomplete = 'off'; e.disabled = false; });
  const h = m.querySelector('h3'), words = lang === 'da' ? danish : ENGLISH;
  h.id = `${id}-h`; h.removeAttribute('data-t'); m.setAttribute('aria-labelledby', h.id);
  h.innerHTML = `<span data-t="su.mate">${words['su.mate']}</span> <span class="nr"></span>`;
  const x = document.createElement('button');
  x.type = 'button'; x.className = 'remove'; x.id = `${id}-x`; x.dataset.t = 'su.remove'; x.textContent = words['su.remove'];
  x.setAttribute('aria-labelledby', `${x.id} ${h.id}`);
  x.addEventListener('click', () => { m.remove(); count(); $('add').focus(); });
  h.after(x); $('mates').append(m); count();
  field(m, 'country').value = field($('me'), 'country').value;
  field(m, 'name').focus();
});

const sent = new Set();
$('form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const form = ev.target, error = msg => { $('error').textContent = msg; $('error').hidden = !msg; };
  error('');
  if (!$('form').elements.mode.value) {
    const words = lang === 'da' ? danish : ENGLISH;
    $('mode-error').textContent = words['su.mode.error'];
    $('mode-error').hidden = false;
    $('form').querySelector('[name=mode]').focus();
    return;
  }
  if (preview) return error((lang === 'da' ? danish : ENGLISH)['su.preview']);
  const riders = [$('me'), ...mates()], b = $('send'), name = r => field(r, 'name').value.trim(), by = name(riders[0]);
  const list = rs => new Intl.ListFormat(lang === 'da' ? 'da' : 'en-GB').format(rs.map(name));
  const shared = ['form-name', 'website', 'mode', 'team'].map(k => [k, form.elements[k].value]);
  const own = r => [...r.querySelectorAll('[name]')].map(e => [e.name, e.value]);
  const entries = new Map(riders.map(r => [r, new URLSearchParams([...shared, ...own(r), ...(r === riders[0]
    ? [['signed_up_by', ''], ['message', $('message').value], ['start_list_consent', 'Yes']]
    : [['signed_up_by', by], ['start_list_consent', `Confirmed by ${by}`]])]).toString()]));
  const held = [...form.elements].filter(e => !e.disabled);
  held.forEach(e => e.disabled = true); b.textContent = text[lang].sending;   // nothing may change while it is being sent
  try {
    for (const [r, body] of entries) {
      if (sent.has(r)) continue;
      const a = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      if (!a.ok) throw a.status;
      sent.add(r);
    }
    const team = riders.length > 1;
    $('done-h').dataset.t = team ? 'su.done.team' : 'su.done.h';
    $('done-h').textContent = (lang === 'da' ? danish : ENGLISH)[$('done-h').dataset.t];
    $('done-names').textContent = list(riders); $('done-names').hidden = !team;
    form.hidden = true; $('done').hidden = false; $('done').focus();
  } catch {
    const done = riders.filter(r => sent.has(r)), fixed = e => done.some(r => r.contains(e)) || (done.length && e.closest('fieldset,[for=team]'));
    held.forEach(e => e.disabled = !!fixed(e));                               // what was sent can't be changed here any more
    if (done.length) $('message').disabled = true;
    error(done.length ? text[lang].some(list(done), list(riders.filter(r => !sent.has(r)))) : text[lang].fail);
  }
  b.textContent = (lang === 'da' ? danish : ENGLISH)['su.send'];
});
}
