// Valtek kontrol paneli sunucu tarafı (Netlify Function)
// Panel kullanıcı adı/şifre ile giriş yapar; GitHub anahtarı yalnızca burada, Netlify ortam değişkeninde durur.
// Gerekli ortam değişkenleri (Netlify > Site configuration > Environment variables):
//   ADMIN_USER    panel kullanıcı adı
//   ADMIN_PASS    panel şifresi
//   GITHUB_TOKEN  valtek-site deposunda "Contents: Read and write" izni olan token
const crypto = require('crypto');
const R = require('../../admin/render.js');

const OWNER = 'ezggggii', REPO = 'valtek-site', BRANCH = 'main';
const API = 'https://api.github.com/repos/' + OWNER + '/' + REPO;
const SESSION_HOURS = 12;

function json(status, body) {
  return { statusCode: status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) };
}
function env() {
  return { user: process.env.ADMIN_USER || '', pass: process.env.ADMIN_PASS || '', token: process.env.GITHUB_TOKEN || '' };
}
function secret(e) { return crypto.createHash('sha256').update('valtek-panel|' + e.user + '|' + e.pass + '|' + e.token).digest(); }
function same(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}
function sign(e) {
  const exp = Date.now() + SESSION_HOURS * 3600e3;
  const mac = crypto.createHmac('sha256', secret(e)).update(String(exp)).digest('hex');
  return exp + '.' + mac;
}
function verify(e, s) {
  if (typeof s !== 'string') return false;
  const [exp, mac] = s.split('.');
  if (!exp || !mac || Number(exp) < Date.now()) return false;
  const good = crypto.createHmac('sha256', secret(e)).update(exp).digest('hex');
  return mac.length === good.length && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good));
}

async function gh(e, path, opts) {
  opts = opts || {};
  const r = await fetch(API + path, {
    method: opts.method || 'GET',
    headers: { Authorization: 'Bearer ' + e.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json', 'User-Agent': 'valtek-panel' },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const t = await r.text();
  let j = null; try { j = t ? JSON.parse(t) : null; } catch (x) {}
  if (!r.ok) { const err = new Error((j && j.message) || ('GitHub ' + r.status)); err.status = r.status; throw err; }
  return j;
}

function checkHtml(html, c) {
  ['id="anasayfa"', 'id="hakkimizda"', 'id="onculuklerimiz"', 'id="hizmetlerimiz"', 'id="faaliyetler"', 'id="rdn"', 'id="medtronic"', 'id="iletisim"', 'id="mainNav"', 'id="menuBtn"']
    .forEach(function (id) { if (html.indexOf(id) < 0) throw new Error('bölüm eksik: ' + id); });
  const lis = (html.match(/<li>/g) || []).length;
  const want = 5 + R.CARD_SECTIONS.reduce(function (n, k) { return n + c[k].cards.length; }, 0);
  if (lis !== want) throw new Error('kutucuk sayısı tutmuyor');
  if (!/<\/html>\s*$/.test(html)) throw new Error('sayfa sonu eksik');
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Yalnızca POST' });
  const e = env();
  if (!e.user || !e.pass || !e.token) return json(500, { error: 'setup', message: 'Panel kurulumu tamamlanmamış (Netlify ortam değişkenleri eksik).' });

  let req;
  try { req = JSON.parse(event.body || '{}'); } catch (x) { return json(400, { error: 'Geçersiz istek' }); }

  if (req.action === 'login') {
    if (same(req.user || '', e.user) && same(req.pass || '', e.pass)) return json(200, { session: sign(e) });
    await new Promise(function (r) { setTimeout(r, 1000); }); // tahmin denemelerini yavaşlat
    return json(401, { error: 'login', message: 'Kullanıcı adı veya şifre hatalı.' });
  }

  if (!verify(e, req.session)) return json(401, { error: 'session', message: 'Oturum süresi doldu, lütfen tekrar giriş yapın.' });

  try {
    if (req.action === 'load') {
      const ref = await gh(e, '/git/ref/heads/' + BRANCH);
      const f = await gh(e, '/contents/content.json?ref=' + ref.object.sha);
      const content = JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
      return json(200, { content: content, base: ref.object.sha });
    }

    if (req.action === 'save') {
      const c = req.content;
      const errs = R.validate(c);
      if (errs.length) return json(400, { error: 'invalid', errors: errs });
      const html = R.render(c);
      checkHtml(html, c);
      const base = String(req.base || '');
      if (!/^[0-9a-f]{40}$/.test(base)) return json(400, { error: 'Geçersiz istek' });

      const commit = await gh(e, '/git/commits/' + base);
      const blobs = await Promise.all([
        gh(e, '/git/blobs', { method: 'POST', body: { content: html, encoding: 'utf-8' } }),
        gh(e, '/git/blobs', { method: 'POST', body: { content: JSON.stringify(c, null, 2) + '\n', encoding: 'utf-8' } })
      ]);
      const tree = await gh(e, '/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: [
        { path: 'index.html', mode: '100644', type: 'blob', sha: blobs[0].sha },
        { path: 'content.json', mode: '100644', type: 'blob', sha: blobs[1].sha }] } });
      const nc = await gh(e, '/git/commits', { method: 'POST', body: { message: 'Kontrol paneli: içerik güncellendi', tree: tree.sha, parents: [base] } });
      try {
        await gh(e, '/git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: nc.sha, force: false } });
      } catch (x) {
        if (x.status === 422 || x.status === 409) return json(409, { error: 'conflict' });
        throw x;
      }
      return json(200, { base: nc.sha });
    }
    return json(400, { error: 'Geçersiz istek' });
  } catch (x) {
    console.error('panel error', x.status, x.message);
    return json(502, { error: 'github', status: x.status || 0, message: x.message });
  }
};
