// Storage for web.js in a folder: one small file for each entry. For a server or your own computer.
const fs = require('node:fs'), path = require('node:path');
module.exports = dir => {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = k => path.join(dir, k.replaceAll('/', '~') + '.json');
  return {
    get: async k => { try { return JSON.parse(fs.readFileSync(file(k), 'utf8')); } catch { return null; } },
    set: async (k, v) => { fs.writeFileSync(file(k) + '.new', JSON.stringify(v), { mode: 0o600 }); fs.renameSync(file(k) + '.new', file(k)); },
    add: async (k, v) => { try { fs.writeFileSync(file(k), JSON.stringify(v), { flag: 'wx', mode: 0o600 }); return true; } catch (e) { if (e.code === 'EEXIST') return false; throw e; } },
    del: async k => fs.rmSync(file(k), { force: true }),
    list: async prefix => fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5).replaceAll('~', '/')).filter(k => k.startsWith(prefix))
  };
};
