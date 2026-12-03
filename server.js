import { createServer } from 'node:http';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('.', import.meta.url));
const rid = n => randomBytes(n).toString('base64url');
const hash = s => createHash('sha256').update(String(s)).digest('hex');
const fail = (status, error) => { throw { status, error }; };

// Redis via REST (Upstash, criado pelo Marketplace da Vercel). Aceita os nomes de variável das duas integrações.
const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const mem = new Map();
// ponytail: sem Redis configurado usa memória (dev local e testes), que some ao reiniciar.
async function redis(...cmd) {
  if (R_URL) {
    const r = await fetch(R_URL, { method: 'POST', headers: { authorization: `Bearer ${R_TOKEN}` }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (j.error) throw new Error('Redis: ' + j.error);
    return j.result;
  }
  const [op, k, f, v] = cmd, h = mem.get(k) ?? new Map();
  if (op === 'GET') return mem.get(k) ?? null;
  if (op === 'SET') return mem.set(k, f), 'OK';
  if (op === 'HGETALL') return [...h].flat();
  if (op === 'HDEL') return +h.delete(f);
  if (op === 'HSETNX' && h.has(f)) return 0;
  mem.set(k, h.set(f, v)); // HSET / HSETNX
  return 1;
}

// O sorteio (nomes, famílias, quem tirou quem) é gravado uma vez em d:<id> e nunca muda.
// O que muda fica num hash s:<id>, um campo por pessoa, para dois celulares ao mesmo tempo não se atropelarem:
// c<i> = hash do token do aparelho, d<i> = quando sorteou, g<i> = quem o admin liberou para sortear por i.
async function load(id) {
  if (!/^[\w-]{12}$/.test(id ?? '')) return null;
  const [doc, flat] = await Promise.all([redis('GET', 'd:' + id), redis('HGETALL', 's:' + id)]);
  if (!doc) return null;
  const d = JSON.parse(doc), st = {};
  for (let k = 0; k < flat.length; k += 2) st[flat[k]] = flat[k + 1];
  d.people.forEach((p, i) => {
    p.token = st['c' + i] ?? null;
    p.drawnAt = st['d' + i] ?? null;
    p.delegate = st['g' + i] != null ? +st['g' + i] : null;
  });
  return d;
}

const shuffled = n => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Emparelhamento bipartido aleatório (Kuhn): ninguém tira a si mesmo nem alguém da própria família.
// fam[i] = id da família ou null. Devolve to[i] (quem i tirou) ou null se for impossível.
export function sortear(fam) {
  const n = fam.length, from = Array(n).fill(-1);
  const ok = (i, j) => i !== j && (fam[i] == null || fam[i] !== fam[j]);
  const give = (i, seen) => {
    for (const j of shuffled(n)) if (ok(i, j) && !seen[j]) {
      seen[j] = true;
      if (from[j] < 0 || give(from[j], seen)) { from[j] = i; return true; }
    }
    return false;
  };
  for (const i of shuffled(n)) if (!give(i, Array(n).fill(false))) return null;
  const to = Array(n);
  from.forEach((i, j) => to[i] = j);
  return to;
}

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const money = v => v !== '' && v != null && Number.isFinite(+v) && +v >= 0 ? +v : null;

async function create(b) {
  const list = Array.isArray(b.people) ? b.people : [];
  if (list.length < 3 || list.length > 100) fail(400, 'Informe de 3 a 100 participantes.');
  const seen = new Set();
  const people = list.map(p => {
    const name = text(p?.name, 40);
    if (!name) fail(400, 'Há um participante sem nome.');
    if (seen.has(name.toLowerCase())) fail(400, `Nome repetido: ${name}. Diferencie com um sobrenome.`);
    seen.add(name.toLowerCase());
    const family = Number.isInteger(p.family) && p.family >= 0 ? p.family : null;
    return {
      name, family, child: family != null && p.child === true,
      avatar: Number.isInteger(p.avatar) ? ((p.avatar % 8) + 8) % 8 : 0,
    };
  });
  const to = sortear(people.map(p => p.family))
    ?? fail(400, 'Não dá para sortear: uma família tem mais da metade dos participantes.');
  people.forEach((p, i) => p.to = to[i]);
  const admin = rid(16);
  let min = money(b.min), max = money(b.max);
  if (min != null && max != null && min > max) [min, max] = [max, min];
  const d = {
    id: rid(9), admin: hash(admin), title: text(b.title, 80), min, max,
    date: /^\d{4}-\d\d-\d\d$/.test(b.date) ? b.date : null, createdAt: Date.now(), people,
  };
  await redis('SET', 'd:' + d.id, JSON.stringify(d));
  return { id: d.id, admin };
}

// me pode sortear por i: é ele mesmo, o admin liberou, ou i é criança da mesma família de um adulto.
const can = (d, me, i) => {
  const a = d.people[me], p = d.people[i];
  return !!a && (i === me || p.delegate === me || (p.child && !a.child && p.family === a.family));
};

// O que cada um enxerga. O alvo (to) só sai para quem pode sortear por aquela pessoa e depois de sorteado.
const view = (d, me, admin) => ({
  title: d.title, min: d.min, max: d.max, date: d.date, admin,
  me: me < 0 ? null : me,
  people: d.people.map(p => ({
    name: p.name, avatar: p.avatar, family: p.family, child: p.child,
    claimed: !!p.token, drawn: !!p.drawnAt, ...(admin && { delegate: p.delegate }),
  })),
  mine: d.people.flatMap((p, i) => can(d, me, i) ? [{ person: i, to: p.drawnAt ? p.to : null }] : []),
});

async function body(req) {
  if ('body' in req) { // na Vercel o corpo já vem lido
    try { return req.body && typeof req.body === 'object' ? req.body : {}; } catch { fail(400, 'JSON inválido.'); }
  }
  let s = '';
  for await (const c of req) { s += c; if (s.length > 1e5) fail(413, 'Dados demais.'); }
  try { return JSON.parse(s || '{}'); } catch { fail(400, 'JSON inválido.'); }
}

async function api(req, url) {
  const [id, action] = url.pathname.split('/').slice(3); // /api/draws/:id/:action
  if (req.method === 'POST' && !id) return create(await body(req));
  const d = await load(id) ?? fail(404, 'Sorteio não encontrado.');
  const tok = req.headers['x-token'], adm = req.headers['x-admin'];
  const me = tok ? d.people.findIndex(p => p.token === hash(tok)) : -1;
  const admin = !!adm && d.admin === hash(adm);
  if (req.method === 'GET' && !action) return view(d, me, admin);
  if (req.method !== 'POST') fail(405, 'Método não permitido.');

  const b = await body(req), i = b.person, key = 's:' + id;
  if (!Number.isInteger(i) || !d.people[i]) fail(400, 'Participante inválido.');

  if (action === 'claim') {
    if (me >= 0) fail(409, 'Este aparelho já escolheu um nome.');
    const token = rid(16);
    if (!await redis('HSETNX', key, 'c' + i, hash(token))) fail(409, 'Esse nome já foi escolhido. Fale com o organizador.');
    return { token };
  }
  if (action === 'reveal') {
    if (!can(d, me, i)) fail(403, 'Você não pode sortear por essa pessoa.');
    await redis('HSETNX', key, 'd' + i, String(Date.now()));
    return { to: d.people[i].to };
  }
  if (!admin) fail(403, 'Só o organizador pode fazer isso.');
  if (action === 'unlink') await redis('HDEL', key, 'c' + i); // quem já sorteou continua sorteado: o alvo nunca muda
  else if (action === 'delegate') {
    if (b.to === null) await redis('HDEL', key, 'g' + i);
    else if (Number.isInteger(b.to) && d.people[b.to] && b.to !== i) await redis('HSET', key, 'g' + i, String(b.to));
    else fail(400, 'Participante inválido.');
  } else fail(404, 'Ação desconhecida.');
  return view(await load(id), me, admin);
}

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

// Na Vercel só /api chega aqui (ver vercel.json); os arquivos de public/ saem direto da CDN.
export async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  const send = (status, type, data) => {
    res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' });
    res.end(data);
  };
  if (url.pathname.startsWith('/api/draws')) {
    try { send(200, 'application/json', JSON.stringify(await api(req, url))); }
    catch (e) {
      if (!e.status) console.error(e);
      send(e.status || 500, 'application/json', JSON.stringify({ error: e.status ? e.error : 'Erro interno.' }));
    }
    return;
  }
  const f = STATIC[url.pathname];
  if (!f) return send(404, 'text/plain', 'Não encontrado');
  send(200, f[1], readFileSync(join(DIR, 'public', f[0])));
}

export const server = createServer(handler);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  if (!R_URL) console.warn('⚠️  Sem KV_REST_API_URL: sorteios ficam só na memória e somem ao reiniciar.');
  server.listen(port, () => console.log(`🎅 Amigo Oculto em http://localhost:${port}`));
}
