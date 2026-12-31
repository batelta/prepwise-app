// Serves the packed app (app-bundle/) to Expo Go on port 8081.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
const client = path.join(root, 'prepWiseClient');
const out = path.join(root, 'app-bundle');

const send = (res, code, type, body, extra = {}) => {
  res.writeHead(code, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), ...extra });
  res.end(body);
};

http
  .createServer((req, res) => {
    const host = req.headers.host || '10.0.2.2:8081';
    const url = new URL(req.url, 'http://' + host);
    try {
      if (url.pathname === '/') {
        const code = fs.readFileSync(path.join(out, 'app.bundle'));
        const id = crypto.createHash('md5').update(code).digest('hex');
        const text = fs
          .readFileSync(path.join(out, 'manifest.json'), 'utf8')
          .replace(/(localhost|\d+\.\d+\.\d+\.\d+):8082/g, host);
        const manifest = JSON.parse(text);
        manifest.launchAsset = { ...manifest.launchAsset, key: 'bundle-' + id, url: `http://${host}/app.bundle?v=${id}` };
        return send(res, 200, 'application/expo+json', JSON.stringify(manifest), {
          'expo-protocol-version': '0',
          'expo-sfv-version': '0',
          'cache-control': 'private, max-age=0',
        });
      }
      if (url.pathname === '/status') return send(res, 200, 'text/plain', 'packager-status:running');
      if (url.pathname === '/app.bundle') {
        const code = fs.readFileSync(path.join(out, 'app.bundle'));
        // compressed (about a fifth of the size), so that the download to the phone does not get cut
        if (/gzip/.test(req.headers['accept-encoding'] || ''))
          return send(res, 200, 'application/javascript', zlib.gzipSync(code), { 'Content-Encoding': 'gzip' });
        return send(res, 200, 'application/javascript', code);
      }
      if (url.pathname.startsWith('/assets')) {
        // only images and fonts inside the client project
        const rel = url.searchParams.get('unstable_path') || decodeURIComponent(url.pathname.replace(/^\/assets\/?/, ''));
        const file = path.resolve(client, rel.split('?')[0]);
        const allowed = file.startsWith(client + path.sep) && /\.(png|jpe?g|gif|webp|svg|ttf|otf)$/i.test(file);
        if (allowed && fs.existsSync(file)) return send(res, 200, 'application/octet-stream', fs.readFileSync(file));
      }
      console.log('404', req.url);
      send(res, 404, 'text/plain', 'not found');
    } catch (e) {
      console.error(e.message);
      send(res, 500, 'text/plain', e.message);
    }
  })
  .listen(8081, () => console.log('App is served on port 8081'));
