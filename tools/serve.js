// Kleiner Statikserver für die lokale Entwicklung (ohne Abhängigkeiten).
// Aufruf: node tools/serve.js   (Port über PORT änderbar, Standard 3000)
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
};

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let pfad = decodeURIComponent(url.pathname);
    if (pfad.endsWith('/')) pfad += 'index.html';
    const datei = normalize(join(ROOT, pfad));
    if (datei !== ROOT && !datei.startsWith(ROOT + sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Verboten');
      return;
    }
    if (!existsSync(datei) || !statSync(datei).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Nicht gefunden: ' + pfad);
      return;
    }
    const typ = MIME[extname(datei).toLowerCase()] || 'application/octet-stream';
    const kopf = {
      'Content-Type': typ,
      'Content-Length': statSync(datei).size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    };
    res.writeHead(200, kopf);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(datei).pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Serverfehler: ' + err.message);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Bitflitzer läuft auf http://localhost:${PORT} (und im Netz unter Port ${PORT})`);
});
