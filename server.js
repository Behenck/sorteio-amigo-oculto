import { createServer } from 'node:http';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('.', import.meta.url));
const DATA = process.env.DATA_DIR || join(DIR, 'data');
mkdirSync(DATA, { recursive: true });

const rid = n => randomBytes(n).toString('base64url');
const hash = s => createHash('sha256').update(String(s)).digest('hex');
const fail = (status, error) => { throw { status, error }; };

// ponytail: um JSON por sorteio com IO síncrono (sem corrida no Node). Trocar por SQLite se virar serviço grande.
const file = id => join(DATA, id + '.json');
const load = id => /^[\w-]{12}$/.test(id ?? '') && existsSync(file(id)) ? JSON.parse(readFileSync(file(id), 'utf8')) : null;
const save = d => { writeFileSync(file(d.id) + '.tmp', JSON.stringify(d)); renameSync(file(d.id) + '.tmp', file(d.id)); };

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

function create(b) {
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
      token: null, drawnAt: null, delegate: null,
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
  save(d);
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

function body(req) {
  return new Promise((res, rej) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 1e5) { rej({ status: 413, error: 'Dados demais.' }); req.destroy(); } });
    req.on('end', () => { try { res(JSON.parse(s || '{}')); } catch { rej({ status: 400, error: 'JSON inválido.' }); } });
    req.on('error', rej);
  });
}

async function api(req, url) {
  const [id, action] = url.pathname.split('/').slice(3); // /api/draws/:id/:action
  if (req.method === 'POST' && !id) return create(await body(req));
  const d = load(id) ?? fail(404, 'Sorteio não encontrado.');
  const tok = req.headers['x-token'], adm = req.headers['x-admin'];
  const me = tok ? d.people.findIndex(p => p.token === hash(tok)) : -1;
  const admin = !!adm && d.admin === hash(adm);
  if (req.method === 'GET' && !action) return view(d, me, admin);
  if (req.method !== 'POST') fail(405, 'Método não permitido.');

  const b = await body(req);
  const p = (Number.isInteger(b.person) && d.people[b.person]) || fail(400, 'Participante inválido.');

  if (action === 'claim') {
    if (me >= 0) fail(409, 'Este aparelho já escolheu um nome.');
    if (p.token) fail(409, 'Esse nome já foi escolhido. Fale com o organizador.');
    const token = rid(16);
    p.token = hash(token);
    save(d);
    return { token };
  }
  if (action === 'reveal') {
    if (!can(d, me, b.person)) fail(403, 'Você não pode sortear por essa pessoa.');
    if (!p.drawnAt) { p.drawnAt = Date.now(); save(d); }
    return { to: p.to };
  }
  if (!admin) fail(403, 'Só o organizador pode fazer isso.');
  if (action === 'unlink') p.token = null; // quem já sorteou continua sorteado: o alvo nunca muda
  else if (action === 'delegate') {
    const ok = b.to === null || (Number.isInteger(b.to) && d.people[b.to] && b.to !== b.person);
    if (!ok) fail(400, 'Participante inválido.');
    p.delegate = b.to;
  } else fail(404, 'Ação desconhecida.');
  save(d);
  return view(d, me, admin);
}

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

export const server = createServer(async (req, res) => {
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
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`🎅 Amigo Oculto em http://localhost:${port}`));
}
