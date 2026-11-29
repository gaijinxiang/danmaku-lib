// 自建远程弹幕库 · 单文件服务（Node 18+，无依赖）
// 接口跟第三方库一模一样：/87654321/api/v2/search/episodes?anime=剧名
//                      /87654321/api/v2/comment/<episodeId>?withRelated=true&format=xml
// 上游按 config.json 顺序试，全部失败才报 502；结果落盘缓存 cache/，默认 6 小时。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CFG = JSON.parse(fs.readFileSync(path.join(DIR, 'config.json'), 'utf8'));
const PORT = Number(process.env.PORT || CFG.port || 8765);
const UP = (CFG.upstreams || []).map(s => String(s).replace(/\/+$/, ''));
const TTL = Number(CFG.cacheHours || 6) * 3600 * 1000;
const CACHE = path.join(DIR, 'cache');
fs.mkdirSync(CACHE, { recursive: true });

const UA = CFG.ua || 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';

function cachePath(u) {
  return path.join(CACHE, crypto.createHash('sha1').update(u).digest('hex') + '.bin');
}
function cacheGet(u) {
  try {
    const f = cachePath(u);
    const st = fs.statSync(f);
    if (Date.now() - st.mtimeMs > TTL) return null;
    return fs.readFileSync(f);
  } catch (e) { return null; }
}
function cachePut(u, buf) {
  try { fs.writeFileSync(cachePath(u), buf); } catch (e) {}
}

async function fetchUp(relPath) {
  let lastCode = 0, lastMsg = '';
  for (const b of UP) {
    const u = b + relPath;
    const hit = cacheGet(u);
    if (hit) return { code: 200, body: hit, from: 'cache' };
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), Number(CFG.timeout || 60) * 1000);
      let r;
      try {
        r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json,text/xml,*/*' }, signal: ac.signal });
      } finally { clearTimeout(t); }
      const buf = Buffer.from(await r.arrayBuffer());
      lastCode = r.status;
      if (r.status < 500 && buf.length > 0) {
        cachePut(u, buf);
        return { code: r.status, body: buf, from: b };
      }
      lastMsg = 'upstream ' + r.status;
    } catch (e) {
      lastMsg = String(e && e.message || e);
    }
  }
  return { code: lastCode >= 400 ? 502 : 502, body: Buffer.from('all upstreams failed: ' + lastMsg), from: '' };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = url.pathname;
  const cors = { 'Access-Control-Allow-Origin': '*' };
  if (p === '/health' || p === '/' || p === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', ...cors });
    res.end(JSON.stringify({ ok: true, name: CFG.name || 'dmk-server', upstreams: UP, cacheHours: CFG.cacheHours || 6 }));
    return;
  }
  if (p.indexOf('/87654321/') === 0) p = p.slice('/87654321'.length);
  if (p.indexOf('/api/v2/') !== 0) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...cors });
    res.end('not found');
    return;
  }
  const r = await fetchUp(p + (url.search || ''));
  const ct = p.indexOf('/comment') >= 0 ? 'application/xml; charset=utf-8' : 'application/json; charset=utf-8';
  res.writeHead(r.code, { 'Content-Type': ct, 'X-Dmk-From': r.from || 'none', ...cors });
  res.end(r.body);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('dmk-server on :' + PORT + '  upstreams=' + UP.join(','));
});
