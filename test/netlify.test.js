// The Strava part must be off on dev and in previews, and on on the real site.
const test = require('node:test'), A = require('node:assert'), { execFileSync } = require('node:child_process'), path = require('node:path'), fs = require('node:fs');
const root = path.join(__dirname, '..'), out = path.join(root, 'netlify/functions');
const ask = (context, url) => {
  const { NETLIFY, CONTEXT, ...rest } = process.env;
  execFileSync(process.execPath, ['netlify/build.mjs'], { cwd: root, env: { ...rest, NETLIFY: 'true', CONTEXT: context } });
  const code = `const m = await import(${JSON.stringify('file://' + path.join(out, 'strava.mjs'))}); const r = await m.default(new Request(${JSON.stringify(url)})); console.log(JSON.stringify([r.status, r.headers.get('location'), r.status === 200 ? await r.text() : '']))`;
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...rest, URL: 'https://site.example', STRAVA_CLIENT_ID: '9', STRAVA_CLIENT_SECRET: 'x', STRAVA_OPEN: 'yes', NETLIFY_BLOBS_CONTEXT: Buffer.from('{"siteID":"x","token":"x","apiURL":"http://127.0.0.1:9"}').toString('base64') } }));
};
test('Strava is off on dev and in previews, on on the real site', () => {
  try {
    for (const c of ['branch-deploy', 'deploy-preview', 'dev']) {
      A.deepEqual(ask(c, 'https://dev--site.example/strava/status'), [200, null, '{"open":false,"me":false}'], c);
      A.deepEqual(ask(c, 'https://dev--site.example/strava/connect'), [200, null, 'Not set up yet'], c);
    }
    A.match(ask('production', 'https://site.example/strava/status')[2], /"open":true/);
    A.equal(ask('production', 'https://old.example/strava/connect')[0], 302);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});
