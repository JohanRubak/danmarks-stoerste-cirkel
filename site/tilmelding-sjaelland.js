const $ = id => document.getElementById(id);
const danish = {
  'zealand.back': '← Tilbage til Danmarks største cirkel',
  'zealand.h': 'Tilmeld dig til Sjællands største cirkel',
  'zealand.lead': 'Lørdag den 24. april 2027 kl. 09:00 · Vi mødes på havnen i Holbæk · 214 km',
  'zealand.p': 'Tilmeld dig selv eller dit hold til forsmagsløbet på Sjælland. Det er gratis at deltage.',
  'zealand.done': 'Vi har modtaget din tilmelding til Sjællands største cirkel. Du får en bekræftelse på mail. Kig i spam, hvis den ikke kommer. Be there or be square.',
  'su.h': 'Tilmeld dig',
  'su.preview': 'Det her er en forhåndsvisning. Formularen virker, når siden er online.',
  'su.mode': 'Hvordan vil du køre?',
  'su.mode.together': 'Hold',
  'su.mode.individual': 'Alene',
  'su.mode.together.help': 'I kører hele cirklen sammen.',
  'su.mode.individual.help': 'Du kører hele cirklen på egen hånd.',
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
  'su.sos.name': 'Nødkontaktens navn',
  'su.sos.phone': 'Nødkontaktens telefon',
  'su.exp': 'Erfaring på cykel',
  'su.longest': 'Længste tur (km)',
  'su.speed': 'Forventet gennemsnitsfart (km/t)',
  'su.speed.team': 'Holdets forventede gennemsnitsfart (km/t)',
  'su.ultra': 'Ultraløb, du har kørt (valgfrit)',
  'su.ultra.ph': 'f.eks. en brevet på 1000 km eller et 24-timers løb',
  'su.add': 'Tilføj en holdkammerat',
  'su.add.hint': 'Dine holdkammerater kan også tilmelde sig selv senere med samme holdnavn.',
  'su.msg': 'Noget, vi skal vide? (valgfrit)',
  'su.consent.mates': "Mine holdkammerater har sagt ja til, at jeg tilmelder dem og giver jer deres oplysninger, og de har selv valgt, om de vil vises på startlisten.",
  'su.privacy': "Kun arrangørerne ser din e-mail, telefon og nødkontakt. Sig til nødkontakterne og dine holdkammerater, at vi har deres oplysninger.",
  'su.list.h': "Startliste",
  'su.list': "Vis navn, hold, land og klub på den offentlige startliste (valgfrit)",
  'su.list.hint': "Uden flueben står der \"Anonym\". Du kan altid skifte mening.",
  'su.msg.hint': "Skriv ikke om dit helbred her.",
  'su.privacy.link': "Læs, hvordan vi passer på dine oplysninger, og hvornår vi sletter dem.",
  'su.send': 'Send tilmelding',
  'su.done.h': 'Du er tilmeldt',
  'su.done.team': 'I er tilmeldt',
  'su.closed': 'Tilmeldingen er lukket',
  'su.ask': 'Er du nysgerrig, eller har du spørgsmål? Skriv til os:',
  'su.store': 'Oplysningerne gemmes hos Netlify, som driver hjemmesiden for os.',
  'su.mode.error': 'Vælg, hvordan du vil køre.',
  'su.mate': 'Holdkammerat',
  'su.remove': 'Fjern',
};
const english = {
  'zealand.back': '← Back to the largest circle on Zealand',
  'zealand.h': 'Sign up for Denmark’s largest circle on Zealand',
  'zealand.lead': 'Saturday 24 April 2027, 9:00 · We meet at the harbour in Holbæk · 214 km',
  'zealand.p': 'Sign yourself or your team up for the Zealand preview ride. Taking part is free.',
  'zealand.done': 'We have received your sign-up for the largest circle on Zealand. You\'ll get a confirmation by email. Check your spam folder if it doesn\'t arrive. Be there or be square.',
  'su.h': 'Sign up',
  'su.preview': 'This is a preview. The form starts working when the site is online.',
  'su.mode': 'How will you ride?',
  'su.mode.together': 'Team',
  'su.mode.individual': 'Alone',
  'su.mode.together.help': 'You ride the full circle together.',
  'su.mode.individual.help': 'You ride the full circle by yourself.',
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
  'su.sos.name': 'Emergency contact’s name',
  'su.sos.phone': 'Emergency contact’s phone',
  'su.exp': 'Riding experience',
  'su.longest': 'Longest ride (km)',
  'su.speed': 'Expected average speed (km/h)',
  'su.speed.team': 'Your team’s expected average speed (km/h)',
  'su.ultra': 'Ultra events you have ridden (optional)',
  'su.ultra.ph': 'e.g. a 1000 km brevet, a 24-hour race',
  'su.add': 'Add a teammate',
  'su.add.hint': 'Your teammates can also sign themselves up later with the same team name.',
  'su.msg': 'Anything we should know? (optional)',
  'su.consent.mates': "My teammates have agreed that I sign them up and give you their details, and they have chosen for themselves whether to appear on the start list.",
  'su.privacy': "Only the organizers see your email, phone and emergency contact. Let the emergency contacts and your teammates know that we have their details.",
  'su.list.h': "Start list",
  'su.list': "Show name, team, country and club on the public start list (optional)",
  'su.list.hint': "If you leave this empty, the list says \"Anonymous\". You can always change your mind.",
  'su.msg.hint': "Please don't write about your health here.",
  'su.privacy.link': "Read how we look after your details and when we delete them.",
  'su.send': 'Send sign-up',
  'su.done.h': 'You are signed up',
  'su.done.team': 'Your team is signed up',
  'su.closed': 'Sign-up is closed',
  'su.ask': 'Curious, or got a question? Write to us:',
  'su.store': 'The details are stored by Netlify, which runs the website for us.',
  'su.mode.error': 'Choose how you will ride.',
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
  const key = { 'Team':'su.mode.together.help', 'Alone':'su.mode.individual.help', 'Relay':'su.mode.relay.help', 'Not sure':'su.mode.unsure.help' }[chosen];
  $('mode-help').textContent = key ? words[key] : '';
};
const show = () => {
  document.documentElement.lang = lang;
  const words = lang === 'da' ? danish : english;
  document.querySelectorAll('[data-t]').forEach(e => { if (words[e.dataset.t]) e.textContent = words[e.dataset.t]; });
  document.querySelectorAll('[data-ph]').forEach(e => e.placeholder = words[e.dataset.ph]);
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

// ---- Settings from config.js ----
if (CONFIG.contactEmail) document.querySelectorAll('.mail').forEach(e => {
  const a = document.createElement('a');
  a.href = `mailto:${CONFIG.contactEmail}`; a.textContent = CONFIG.contactEmail; e.append(a);
});
$('ask').hidden = !CONFIG.contactEmail;
if (CONFIG.tasteSignup !== 'netlify') { $('open').hidden = $('form').hidden = true; $('closed').hidden = false; }

SIGNUP({ lang: () => lang, word: k => (lang === 'da' ? danish : english)[k], preview });
show();
