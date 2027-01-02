// Netlify only stores fields that stand in the HTML, and the browser only checks what is marked as required there.
const test = require('node:test'), A = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const site = path.join(__dirname, '../site');
const needed = ['mode', 'team', 'name', 'email', 'phone', 'country', 'emergency_name', 'emergency_phone', 'longest_ride_km', 'average_speed_kmh'];
const stored = [...needed, 'website', 'language', 'signed_up_by', 'club', 'ultra_events', 'message', 'start_list_consent'];
for (const [file, name] of [['index.html', 'team'], ['tilmelding-sjaelland.html', 'zealand-team']]) test(`${file}: the sign-up form can be stored and is checked`, () => {
  const html = fs.readFileSync(path.join(site, file), 'utf8'), form = html.match(/<form[^>]*id="form"[\s\S]*?<\/form>/)[0], tag = form.match(/<form[^>]*>/)[0];
  A.ok(tag.includes(`name="${name}"`) && tag.includes('data-netlify="true"') && !tag.includes('novalidate'));
  A.ok(form.includes(`name="form-name" value="${name}"`));
  for (const f of stored) A.match(form, new RegExp(`<(input|textarea)[^>]* name="${f}"`), f);
  for (const f of needed) A.match(form, new RegExp(`<input[^>]* name="${f}"[^>]* required`), f);
  A.doesNotMatch(form, /name="start_list_consent"[^>]* (required|checked)/);   // being on the public list is a free choice
  A.match(form, /href="privatliv.html"/);
  // Netlify's mails name each field by its label, so two labels alike would hide one of the answers.
  const labels = [...form.matchAll(/<label for="([^"]+)"[^>]*>(.*?)<\/label>/g)].map(m => m[2].replace(/<[^>]*>/g, '').trim());
  A.ok(labels.length > 10); A.equal(new Set(labels).size, labels.length);
  A.match(form, /id="consent-mates"[^>]* required/);
  A.ok(html.indexOf('"signup.js"') > html.indexOf('"config.js"'));
});
const rider = more => ({ name: 'Anna Hemmelig', email: 'Anna@example.com', phone: '12345678', emergency_name: 'Bo Hemmelig', message: 'http://spam.example', signed_up_by: '', language: 'da', ...more });
const mailer = async () => {
  const { signupMails } = await import('../netlify/src/signup-mail.js'), sent = [], logs = [], marks = new Set(['2027-01-01/old']);
  const store = { add: async k => !marks.has(k) && !!marks.add(k), del: async k => { marks.delete(k); }, list: async () => [...marks] };
  const o = { sent, logs, marks, fail: false, run: (data, more) => signupMails({ data, store, us: 'os@example.com', site: 'https://site.example', today: '2027-01-02', log: (...a) => logs.push(a.join(' ')), send: async m => { if (o.fail) throw Object.assign(new Error('no: ' + m.to), { code: 'EAUTH', responseCode: 535 }); sent.push(m); }, ...more }) };
  return o;
};
test('a saved sign-up gives a confirmation, and a note to us without details', async () => {
  const o = await mailer(); await o.run(rider());
  A.deepEqual(o.sent.map(m => m.to), ['os@example.com', 'anna@example.com']);
  A.match(o.sent[0].text, /ny tilmelding til Danmarks største cirkel/); A.match(o.sent[1].text, /25\. og søndag den 26\. september 2027/);
  for (const m of o.sent) A.doesNotMatch(m.subject + m.text, /Hemmelig|12345678|spam|Anna/i);   // nothing a visitor wrote
  A.doesNotMatch(o.sent[0].text, /@/); A.ok(![...o.marks].some(k => /old|anna/i.test(k)));
  await o.run(rider({ email: 'bo@example.com', signed_up_by: 'Anna Hemmelig', event: 'Sjællands største cirkel', language: 'en' }));
  A.equal(o.sent.length, 3); A.match(o.sent[2].text, /A teammate has signed you up[^]*24 April 2027 at 9:00[^]*harbour in Holbæk/);
});
test('the form cannot be used to flood people with mail', async () => {
  const o = await mailer(), to = () => o.sent.filter(m => m.to !== 'os@example.com').length;
  await o.run(rider()); await o.run(rider()); A.equal(to(), 1);
  await o.run(rider({ email: 'a@example.com' }), { most: 1 }); A.equal(to(), 1); A.match(o.logs[0], /limit/);
  for (const email of ['a@b.dk,c@d.dk', 'a@b.dk\nBcc: c@d.dk', 'x', '', '<a@b.dk>']) await o.run(rider({ email })); A.equal(to(), 1);
  await o.run({ email: 'c@example.com' }); A.equal(to(), 1);
  o.fail = true; await o.run(rider({ email: 'd@example.com' })); A.ok(!o.logs.some(l => /@/.test(l)));   // no addresses in the log
  o.fail = false; await o.run(rider({ email: 'd@example.com' })); A.equal(to(), 2);
});
