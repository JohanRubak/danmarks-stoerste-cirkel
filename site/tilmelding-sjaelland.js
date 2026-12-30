const $ = id => document.getElementById(id);
const danish = {
  'zealand.back': '← Tilbage til Danmarks største cirkel',
  'zealand.h': 'Tilmeld dig til Sjællands største cirkel',
  'zealand.lead': 'Holbæk – Holbæk · Forår 2027 · 214 km',
  'zealand.p': 'Tilmeld dig selv eller dit hold til forsmagsløbet på Sjælland.',
  'zealand.done': 'Vi har modtaget din tilmelding til Sjællands største cirkel.',
  'su.h': 'Tilmeld dig',
  'su.preview': 'Det her er en forhåndsvisning. Formularen virker, når siden er online.',
  'su.mode': 'Hvordan kører dit hold?',
  'su.mode.together': 'Samlet',
  'su.mode.individual': 'Hver for sig',
  'su.mode.together.help': 'Alle kører hele cirklen sammen.',
  'su.mode.individual.help': 'Alle kører hele cirklen i eget tempo.',
  'su.mode.relay.help': 'I deler cirklen mellem jer.',
  'su.mode.unsure.help': 'Tilmeld dig nu og hold mulighederne åbne – vi kontakter dig, hvis valget ikke er klart en måned før løbet.',
  'su.unsure': 'Ved ikke endnu',
  'relay.h': 'Stafet',
  'su.team': 'Holdnavn',
  'su.team.hint': 'Tilmelder I jer hver for sig, så skriv det præcis ens. Mangler du et hold, så skriv "mangler hold".',
  'su.you': 'Dig',
  'su.name': 'Navn',
  'su.email': 'E-mail',
  'su.phone': 'Telefon',
  'su.country': 'Land',
  'su.club': 'Klub (valgfrit)',
  'su.sos': 'Nødkontakt',
  'su.sos.name': 'Navn',
  'su.sos.phone': 'Telefon',
  'su.exp': 'Erfaring på cykel',
  'su.longest': 'Længste tur (km)',
  'su.speed': 'Forventet gennemsnitsfart (km/t)',
  'su.ultra': 'Ultraløb, du har kørt (valgfrit)',
  'su.add': 'Tilføj en holdkammerat',
  'su.add.hint': 'Dine holdkammerater kan også tilmelde sig selv senere med samme holdnavn.',
  'su.msg': 'Noget, vi skal vide? (valgfrit)',
  'su.consent': 'Jeg er indforstået med, at mit navn, hold, land og klub vises på den offentlige startliste. Kun arrangørerne ser min e-mail, telefon og nødkontakt.',
  'su.consent.mates': 'Mine holdkammerater har sagt ja til, at jeg tilmelder dem og giver jer deres oplysninger, og at deres navn, hold, land og klub vises på den offentlige startliste.',
  'su.privacy': 'Vi bruger kun oplysningerne til løbet og sletter dem, hvis du beder om det. Sig til nødkontakterne, at I har givet os deres nummer.',
  'su.send': 'Send tilmelding',
  'su.done.h': 'Du er tilmeldt',
  'su.mate': 'Holdkammerat',
  'su.remove': 'Fjern',
};
const english = {
  'zealand.back': '← Back to the largest circle on Zealand',
  'zealand.h': 'Sign up for Denmark’s largest circle on Zealand',
  'zealand.lead': 'Holbæk – Holbæk · Spring 2027 · 214 km',
  'zealand.p': 'Sign yourself or your team up for the Zealand preview ride.',
  'zealand.done': 'We have received your sign-up for the largest circle on Zealand.',
  'su.h': 'Sign up',
  'su.preview': 'This is a preview. The form starts working when the site is online.',
  'su.mode': 'How will your team ride?',
  'su.mode.together': 'Together',
  'su.mode.individual': 'On your own',
  'su.mode.together.help': 'Everyone rides the full circle together.',
  'su.mode.individual.help': 'Everyone rides the full circle at their own pace.',
  'su.mode.relay.help': 'You split the circle between you.',
  'su.mode.unsure.help': 'Sign up now and keep your options open — we will contact you if you have not decided one month before the race.',
  'su.unsure': 'Not sure yet',
  'relay.h': 'Relay',
  'su.team': 'Team name',
  'su.team.hint': 'If you sign up separately, spell it exactly the same. If you need a team, write "need a team".',
  'su.you': 'You',
  'su.name': 'Name',
  'su.email': 'Email',
  'su.phone': 'Phone',
  'su.country': 'Country',
  'su.club': 'Club (optional)',
  'su.sos': 'Emergency contact',
  'su.sos.name': 'Name',
  'su.sos.phone': 'Phone',
  'su.exp': 'Riding experience',
  'su.longest': 'Longest ride (km)',
  'su.speed': 'Expected average speed (km/h)',
  'su.ultra': 'Ultra events you have ridden (optional)',
  'su.add': 'Add a teammate',
  'su.add.hint': 'Your teammates can also sign themselves up later with the same team name.',
  'su.msg': 'Anything we should know? (optional)',
  'su.consent': 'I understand that my name, team, country and club will appear on the public start list. Only the organizers see my email, phone and emergency contact.',
  'su.consent.mates': 'My teammates have agreed that I sign them up and give you their details, and that their name, team, country and club will appear on the public start list.',
  'su.privacy': 'We only use your details for the race and delete them if you ask. Let the emergency contacts know that you gave us their number.',
  'su.send': 'Send sign-up',
  'su.done.h': 'You are signed up',
  'su.mate': 'Teammate',
  'su.remove': 'Remove',
};
let lang = 'da';
try { lang = localStorage.getItem('lang') === 'en' ? 'en' : 'da'; } catch {}

const path = pts => 'M' + pts.map(p => p.join(' ')).join('L');
const names = TASTE.places.map(([name,x,y]) => {
  const r = Math.hypot(x,y), k = (r - 26) / r, middle = Math.abs(x) < 110;
  return `<circle class="town" cx="${x}" cy="${y}" r="7"/><text x="${x*k}" y="${y*k+8}" text-anchor="${middle?'middle':x>0?'end':'start'}"${middle?` dy="${y<0?14:-8}"`:''}>${name}</text>`;
}).join('');
$('zealand-map').innerHTML = `<path class="land" d="${TASTE.land}"/><path class="line" d="${path(TASTE.pts)}Z"/><circle class="perfect" r="400"/>${names}<circle class="dot" r="13" cx="${TASTE.start[0]}" cy="${TASTE.start[1]}"/>`;

const modeHelp = () => {
  const chosen = $('form').elements.mode.value;
  const words = lang === 'da' ? danish : english;
  const key = { 'Full circle':'su.mode.together.help', 'Full circle individually':'su.mode.individual.help', 'Relay':'su.mode.relay.help', 'Not sure':'su.mode.unsure.help' }[chosen];
  $('mode-help').textContent = key ? words[key] : '';
};
const show = () => {
  document.documentElement.lang = lang;
  const words = lang === 'da' ? danish : english;
  document.querySelectorAll('[data-t]').forEach(e => { if (words[e.dataset.t]) e.textContent = words[e.dataset.t]; });
  $('zealand-map').setAttribute('aria-label', lang === 'da' ? 'Kort over Sjællands største cirkel fra Holbæk' : 'Map of the largest circle on Zealand, from Holbæk');
  $('lang').textContent = lang === 'da' ? 'English' : 'Dansk';
  modeHelp();
};
$('lang').addEventListener('click', () => {
  lang = lang === 'da' ? 'en' : 'da';
  try { localStorage.setItem('lang', lang); } catch {}
  show();
});
$('form').querySelectorAll('[name=mode]').forEach(input => input.addEventListener('change', modeHelp));

const preview = location.protocol === 'file:' || /localhost|127\.0\.0\.1/.test(location.hostname);
if (preview) $('zealand-preview').hidden = false;

let made = 0;
const countMates = () => {
  [...$('mates').children].forEach((m,i) => m.querySelector('.nr').textContent = i + 2);
  const any = $('mates').children.length > 0;
  $('mates-ok').hidden = !any;
  $('consent-mates').disabled = !any;
  if (!any) $('consent-mates').checked = false;
};
$('add').addEventListener('click', () => {
  const m = document.createElement('div'), id = `mate${++made}`;
  m.className = 'mate';
  m.innerHTML = $('me').innerHTML;
  m.querySelectorAll('[id]').forEach(e => e.id = `${id}-${e.id}`);
  m.querySelectorAll('[for]').forEach(e => e.htmlFor = `${id}-${e.htmlFor}`);
  m.querySelectorAll('[for]').forEach(e => e.htmlFor = `${id}-${e.htmlFor}`);
  m.querySelectorAll('input,textarea').forEach(e => { e.autocomplete = 'off'; });
  const h = m.querySelector('h3');
  h.id = `${id}-h`;
  h.innerHTML = `<span>${lang === 'da' ? danish['su.mate'] : english['su.mate']}</span> <span class="nr"></span>`;
  m.setAttribute('aria-labelledby', h.id);
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'remove';
  x.textContent = lang === 'da' ? danish['su.remove'] : english['su.remove'];
  x.addEventListener('click', () => { m.remove(); countMates(); $('add').focus(); });
  h.after(x);
  $('mates').append(m);
  countMates();
  m.querySelector('[name=name]').focus();
});

$('form').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (preview) {
    $('error').textContent = lang === 'da' ? danish['su.preview'] : english['su.preview'];
    $('error').hidden = false;
    return;
  }
  const body = new URLSearchParams(new FormData($('form'))).toString();
  try {
    const response = await fetch('/', { method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'}, body });
    if (!response.ok) throw new Error(String(response.status));
    $('form').hidden = true;
    $('done').hidden = false;
    $('done').focus();
  } catch {
    $('error').textContent = lang === 'da' ? 'Det gik ikke igennem. Tjek forbindelsen, og prøv igen.' : 'That did not go through. Check your connection and try again.';
    $('error').hidden = false;
  }
});
show();
