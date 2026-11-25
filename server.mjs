// Server: serves site/ and runs api/*.js (Vercel-style handlers). Loads .env when present.
// Local: node server.mjs, then open http://localhost:3000. In production the platform sets PORT.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

for (const line of fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8').split('\n') : []) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain', '.sh': 'text/plain' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  res.status = (c) => { res.statusCode = c; return res; };
  // Same behaviour the old Cloudflare Worker had: www goes to the bare domain, login stays out of search.
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0];
  if (host === 'www.tokenotter.com') { res.writeHead(301, { Location: 'https://tokenotter.com' + req.url }); return res.end(); }
  if (url.pathname === '/login' || url.pathname === '/login.html') res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (url.pathname.startsWith('/api/')) {
    const name = path.basename(url.pathname);
    const file = path.resolve('api', name + '.js');
    if (name.startsWith('_') || !fs.existsSync(file)) return res.status(404).json({ error: 'not found' });
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { return res.status(400).json({ error: 'Invalid JSON' }); }
    return (await import(file)).default(req, res);
  }
  let p = path.resolve('site', '.' + (url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname));
  if (!p.startsWith(path.resolve('site')) || !fs.existsSync(p)) return res.status(404).end('not found');
  res.setHeader('Content-Type', types[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
}).listen(+process.env.PORT || 3000, '0.0.0.0', () => console.log('listening on ' + (process.env.PORT || 3000)));
