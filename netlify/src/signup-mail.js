// The mails sent when a sign-up has been saved: a confirmation to the rider, and a short note to ourselves that says nothing about who it was.
// Anyone can type any address into the form, so the texts are fixed: nothing a visitor wrote is ever put into a mail.
import { createHash } from 'node:crypto';

const RACE = {
  da: { name: 'Danmarks største cirkel', when: 'lørdag den 25. og søndag den 26. september 2027', where: 'Start og mål er i Aarhus. Vi melder det præcise sted og starttidspunkt ud senere.' },
  en: { name: 'Danmarks største cirkel', when: 'Saturday 25 and Sunday 26 September 2027', where: "The race starts and finishes in Aarhus. We'll announce the exact spot and start time later." }
};
const ZEALAND = {
  da: { name: 'Sjællands største cirkel', when: 'lørdag den 24. april 2027 kl. 09:00', where: 'Vi mødes på havnen i Holbæk.' },
  en: { name: 'Sjællands største cirkel', when: 'Saturday 24 April 2027 at 9:00', where: 'We meet at the harbour in Holbæk.' }
};
const TEXT = {
  da: (e, mate, site, us) => [`Du er tilmeldt ${e.name}`, `Hej

${mate ? `En holdkammerat har tilmeldt dig ${e.name}.` : `Tak for din tilmelding til ${e.name}. Den er gået igennem.`}

Dato: ${e.when}
${e.where}
Det er gratis at deltage.

Vil du rette noget eller melde fra, eller kender du ikke noget til tilmeldingen, så svar på denne mail eller skriv til ${us}.

Sådan passer vi på dine oplysninger: ${site}/privatliv

Indtil da, kør i ring.
Johan, Andreas og Kristian
${site}`],
  en: (e, mate, site, us) => [`You're signed up for ${e.name}`, `Hi

${mate ? `A teammate has signed you up for ${e.name}.` : `Thanks for signing up for ${e.name}. It went through.`}

Date: ${e.when}
${e.where}
Taking part is free.

If you want to change something or withdraw, or if you know nothing about this, reply to this email or write to ${us}.

How we look after your details: ${site}/privatliv

Until then, go ride in circles.
Johan, Andreas and Kristian
${site}`]
};

// data: the saved sign-up. send({ to, subject, text }): sends one mail. store: get-only-if-new, list and delete, for the limits.
// us: our own address. Each address gets at most one confirmation a day per event, and at most `most` go out in a day, so the form can't be used to flood people.
export async function signupMails({ data, send, store, us, site, most = 150, today = new Date().toISOString().slice(0, 10), log = console.error }) {
  const to = String(data.email || '').trim().toLowerCase();
  if (!data.emergency_name) return;   // not one of the two sign-up forms
  const zealand = data.event === ZEALAND.da.name, mate = !!String(data.signed_up_by || '').trim();
  const e = (zealand ? ZEALAND : RACE)[data.language === 'en' ? 'en' : 'da'];
  const tries = [];
  if (!mate) tries.push(send({ to: us, subject: `Ny tilmelding til ${e.name}`, text: `Der er kommet en ny tilmelding til ${e.name}.\n\nSe den i Netlify under Forms.` }));
  if (/^[^\s@,;:<>()"\\]+@[^\s@,;:<>()"\\]+\.[^\s@,;:<>()"\\]+$/.test(to) && to.length <= 200) tries.push((async () => {
    for (const k of await store.list()) if (!k.startsWith(today + '/')) await store.del(k);   // the marks are only kept for the day
    if ((await store.list()).length >= most) return log('signup mail: the limit for today is reached');
    const mark = `${today}/${createHash('sha256').update(`${e.name} ${to}`).digest('hex')}`;
    if (!await store.add(mark)) return;
    const [subject, text] = TEXT[data.language === 'en' ? 'en' : 'da'](e, mate, site, us);
    try { await send({ to, subject, text }); } catch (x) { await store.del(mark); throw x; }
  })());
  for (const r of await Promise.allSettled(tries)) if (r.status === 'rejected') log('signup mail:', r.reason?.code || 'failed', r.reason?.responseCode || '');  // never the address
}
