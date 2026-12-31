// Packs the app code into app-bundle/. Run it again after changing the code.
// Close the virtual phone first: both need a lot of memory.
// Usage: node scripts/build-app.js
const { spawn, execSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const client = path.join(root, 'prepWiseClient');
const out = path.join(root, 'app-bundle');
const PORT = 8082;
const base = `http://127.0.0.1:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const metro = spawn(
    process.execPath,
    [path.join(client, 'node_modules/expo/bin/cli'), 'start', '--go', '--no-dev', '--minify', '--offline', '--port', String(PORT)],
    { cwd: client, env: { ...process.env, EXPO_NO_TELEMETRY: '1' }, stdio: ['ignore', 'inherit', 'inherit'] }
  );
  try {
    for (let i = 0; ; i++) {
      try {
        if ((await (await fetch(base + '/status')).text()).includes('running')) break;
      } catch {}
      if (i > 300) throw new Error('Metro did not start');
      await wait(1000);
    }
    const res = await fetch(base + '/', {
      headers: { 'expo-platform': 'android', accept: 'application/expo+json,application/json' },
    });
    const manifest = await res.json();
    const url = new URL(manifest.launchAsset.url);
    console.log('Packing the code...');
    // http.get and not fetch: fetch gives up after 5 minutes, and the first packing can take longer
    const code = await new Promise((resolve, reject) => {
      http.get(base + url.pathname + url.search, (r) => {
        const parts = [];
        r.on('data', (d) => parts.push(d));
        r.on('error', reject);
        r.on('end', () => {
          const text = Buffer.concat(parts).toString('utf8');
          r.statusCode === 200 ? resolve(text) : reject(new Error(text.slice(0, 2000)));
        });
      }).on('error', reject);
    });
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
    fs.writeFileSync(path.join(out, 'app.bundle'), code);
    console.log(`Done: ${(code.length / 1e6).toFixed(1)} MB`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    // stops only the Metro process started above
    try {
      execSync(`taskkill /PID ${metro.pid} /T /F`, { stdio: 'ignore' });
    } catch {}
  }
})();
