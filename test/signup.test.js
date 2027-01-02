// Netlify only stores fields that stand in the HTML, and the browser only checks what is marked as required there.
const test = require('node:test'), A = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const site = path.join(__dirname, '../site');
const needed = ['mode', 'team', 'name', 'email', 'phone', 'country', 'emergency_name', 'emergency_phone', 'longest_ride_km', 'average_speed_kmh'];
const stored = [...needed, 'website', 'signed_up_by', 'club', 'ultra_events', 'message', 'start_list_consent'];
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
test("the organizers' mail holds no details about the riders", () => {
  const form = fs.readFileSync(path.join(site, 'index.html'), 'utf8').match(/<form name="ny-tilmelding"[\s\S]*?<\/form>/)[0];
  A.ok(form.includes('data-netlify="true"'));
  A.deepEqual([...form.matchAll(/ name="([^"]+)"/g)].map(m => m[1]), ['ny-tilmelding', 'form-name', 'subject', 'besked']);
});
