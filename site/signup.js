// The sign-up form, used by both the race (index.html) and Sjællands største cirkel (tilmelding-sjaelland.html). Stored by Netlify Forms.
// Netlify only saves fields that are written in the HTML, so a new field must be added there.
// lang() gives 'da' or 'en', word(key) gives the text for a data-t key, preview is true where nothing can be sent.
const SIGNUP = ({ lang, word, preview }) => {
  const $ = id => document.getElementById(id), form = $('form');
  const text = {
    en: { fail: "That didn't go through, and nothing was saved. Check your connection and try again.",
          some: (done, left) => `${done} went through, but not ${left}. Press send again, and we'll only send what is missing.`, sending: 'Sending…' },
    da: { fail: 'Det gik ikke igennem, og intet blev gemt. Tjek forbindelsen, og prøv igen.',
          some: (done, left) => `${done} er sendt, men ikke ${left}. Tryk send igen, så sender vi kun det, der mangler.`, sending: 'Sender…' },
  };
  const modes = [...form.querySelectorAll('[name=mode]')];
  const modeError = msg => { $('mode-error').textContent = msg; $('mode-error').hidden = !msg; };
  modes[0].addEventListener('invalid', () => modeError(word('su.mode.error')));
  const alone = () => form.elements.mode.value === 'Alone';

  // One person can sign up the whole team. Each rider is sent as an entry of their own, so the list has one row per rider.
  const mates = () => alone() ? [] : [...$('mates').children];
  const field = (rider, name) => rider.querySelector(`[name=${name}]`);
  let made = 0;
  const count = () => {
    mates().forEach((m, i) => m.querySelector('.nr').textContent = i + 2);
    const any = mates().length > 0;
    $('mates-ok').hidden = !any; $('consent-mates').disabled = !any;
    if (!any) $('consent-mates').checked = false;
  };
  // Someone riding alone has no team: the team name and teammates are put away, and come back if another way is chosen.
  const fit = () => {
    const solo = alone();
    modeError('');
    for (const id of ['team-row', 'mates', 'adding']) $(id).hidden = solo;
    $('team').disabled = solo;
    // A team gives one speed for all of them, and it is saved with every rider.
    const speed = form.querySelector('[for=speed] [data-t]');
    speed.dataset.t = solo ? 'su.speed' : 'su.speed.team'; speed.textContent = word(speed.dataset.t);
    $('mates').querySelectorAll('input,textarea').forEach(e => e.disabled = solo);
    count();
  };
  modes.forEach(m => m.addEventListener('change', fit));
  $('add').addEventListener('click', () => {
    const m = document.createElement('div'), id = `mate${++made}`;
    m.className = 'mate'; m.role = 'group'; m.innerHTML = $('me').innerHTML;
    m.querySelectorAll('[id]').forEach(e => e.id = `${id}-${e.id}`);
    m.querySelectorAll('[for]').forEach(e => e.htmlFor = `${id}-${e.htmlFor}`);
    m.querySelectorAll('input,textarea').forEach(e => { e.autocomplete = 'off'; e.disabled = false; });
    const h = m.querySelector('h3');
    h.id = `${id}-h`; h.removeAttribute('data-t'); m.setAttribute('aria-labelledby', h.id);
    h.innerHTML = `<span data-t="su.mate">${word('su.mate')}</span> <span class="nr"></span>`;
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'remove'; x.id = `${id}-x`; x.dataset.t = 'su.remove'; x.textContent = word('su.remove');
    x.setAttribute('aria-labelledby', `${x.id} ${h.id}`);
    x.addEventListener('click', () => { m.remove(); count(); $('add').focus(); });
    h.after(x); $('mates').append(m); count();
    field(m, 'country').value = field($('me'), 'country').value;
    field(m, 'name').focus();
  });

  const sent = new Set();
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const error = msg => { $('error').textContent = msg; $('error').hidden = !msg; };
    error('');
    // The browser has checked the fields already, but it accepts a name made of spaces.
    form.querySelectorAll('input:not([type=radio],[type=checkbox],[type=hidden]),textarea').forEach(e => { if (e.value !== e.value.trim()) e.value = e.value.trim(); });
    if (!form.reportValidity()) return;
    if (preview) return error(word('su.preview'));
    const riders = [$('me'), ...mates()], b = $('send'), name = r => field(r, 'name').value, by = name(riders[0]);
    const list = rs => new Intl.ListFormat(lang() === 'da' ? 'da' : 'en-GB').format(rs.map(name));
    const shared = ['form-name', 'event', 'website', 'mode', 'team', 'average_speed_kmh'].filter(k => form.elements[k]).map(k => [k, k === 'team' && alone() ? '' : form.elements[k].value]);
    // The start list is each rider's own choice: no tick means that the list says "Anonym".
    const own = r => [...r.querySelectorAll('[name]')].map(e => [e.name, e.type !== 'checkbox' ? e.value : e.checked ? 'Yes' : 'No, show as Anonym']);
    const entries = new Map(riders.map(r => [r, new URLSearchParams([...shared, ...own(r), ...(r === riders[0]
      ? [['signed_up_by', ''], ['message', $('message').value]]
      : [['signed_up_by', by]])]).toString()]));
    const held = [...form.elements].filter(e => !e.disabled);
    held.forEach(e => e.disabled = true); b.textContent = text[lang()].sending;   // nothing may change while it is being sent
    try {
      for (const [r, body] of entries) {
        if (sent.has(r)) continue;
        const a = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
        if (!a.ok) throw a.status;
        sent.add(r);
      }
      // The organizers' mail says only that someone signed up, never who. The sign-up is saved whether or not this goes through.
      const event = form.elements.event?.value || 'Danmarks største cirkel', n = riders.length;
      const note = { 'form-name': 'ny-tilmelding', subject: `Ny tilmelding til ${event}`, besked: `Der er kommet en ny tilmelding til ${event} med ${n} ${n === 1 ? 'rytter' : 'ryttere'}. Se den i Netlify under Forms.` };
      fetch('/', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(note).toString() }).catch(() => {});
      const team = riders.length > 1;
      $('done-h').dataset.t = team ? 'su.done.team' : 'su.done.h';
      $('done-h').textContent = word($('done-h').dataset.t);
      $('done-names').textContent = list(riders); $('done-names').hidden = !team;
      form.hidden = true; $('done').hidden = false; $('done').focus();
    } catch {
      const done = riders.filter(r => sent.has(r)), fixed = e => done.some(r => r.contains(e)) || (done.length && e.closest('fieldset,[for=team],[for=speed]'));
      held.forEach(e => e.disabled = !!fixed(e));                               // what was sent can't be changed here any more
      if (done.length) $('message').disabled = true;
      error(done.length ? text[lang()].some(list(done), list(riders.filter(r => !sent.has(r)))) : text[lang()].fail);
    }
    b.textContent = word('su.send');
  });
};
