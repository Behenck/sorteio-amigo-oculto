import { createServer } from 'node:http';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('.', import.meta.url));
const rid = n => randomBytes(n).toString('base64url');
// Link legível: nome do evento sem acentos + 6 caracteres aleatórios (36^6 ≈ 2 bilhões por nome).
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const slugId = title => {
  const slug = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  return `${slug || 'amigo-oculto'}-${Array.from({ length: 6 }, () => ABC[randomInt(ABC.length)]).join('')}`;
};
const hash = s => createHash('sha256').update(String(s)).digest('hex');
const fail = (status, error) => { throw { status, error }; };

// Turso (libSQL). Sem TURSO_DATABASE_URL usa um arquivo SQLite local, para rodar no PC (na Vercel o disco é só leitura).
const DB_URL = process.env.TURSO_DATABASE_URL || (process.env.VERCEL ? null : 'file:amigo.db');
let db;
// O cliente completo traz o SQLite nativo, que só serve para arquivo local e quebra nas funções da Vercel;
// para o Turso basta o cliente HTTP. Carregado só na primeira consulta, para um erro virar resposta e não derrubar a função.
const client = () => db ??= (async () => {
  if (!DB_URL) fail(500, 'Banco não configurado: defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN na Vercel.');
  const local = /^(file:|:memory:)/.test(DB_URL);
  const { createClient } = await (local ? import('@libsql/client') : import('@libsql/client/web'));
  return createClient({ url: DB_URL, authToken: process.env.TURSO_AUTH_TOKEN });
})().catch(e => { db = null; throw e; });
// O sorteio (nomes, famílias, quem tirou quem) é gravado uma vez em draws e nunca muda.
// O que muda fica em state, uma linha por pessoa, alterada com UPDATE condicional:
// assim dois celulares ao mesmo tempo não se atropelam.
let ready;
const init = () => ready ??= client().then(db => db.batch([
    'CREATE TABLE IF NOT EXISTS draws (id TEXT PRIMARY KEY, doc TEXT NOT NULL, created_at INTEGER NOT NULL)',
    `CREATE TABLE IF NOT EXISTS state (
      draw TEXT NOT NULL REFERENCES draws(id), person INTEGER NOT NULL,
      token TEXT, drawn_at INTEGER, delegate INTEGER,
      PRIMARY KEY (draw, person))`,
  ], 'write').then(() => db.execute('ALTER TABLE state ADD COLUMN drawn_by INTEGER').catch(() => {}))) // bancos antigos; erro = coluna já existe
  .catch(e => { ready = null; throw e; });
const sql = async (sql, ...args) => { await init(); return (await client()).execute({ sql, args }); };
// Atualiza a linha da pessoa; devolve false se a condição extra (ex.: "ainda livre") não bateu.
const update = async (id, person, set, args, cond = '') =>
  (await sql(`UPDATE state SET ${set} WHERE draw = ? AND person = ? ${cond}`, ...args, id, person)).rowsAffected > 0;

async function load(id) {
  if (!/^[\w-]{1,60}$/.test(id ?? '')) return null; // aceita também os ids antigos (12 caracteres aleatórios)
  const [doc, st] = await Promise.all([
    sql('SELECT doc FROM draws WHERE id = ?', id),
    sql('SELECT person, token, drawn_at, drawn_by, delegate FROM state WHERE draw = ?', id),
  ]);
  if (!doc.rows.length) return null;
  const d = JSON.parse(doc.rows[0].doc);
  for (const r of st.rows) Object.assign(d.people[r.person], { token: r.token, drawnAt: r.drawn_at, drawnBy: r.drawn_by, delegate: r.delegate });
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
      avatar: Number.isInteger(p.avatar) ? ((p.avatar % 16) + 16) % 16 : 0, // 16 personagens (ver AV em main.js)
    };
  });
  const to = sortear(people.map(p => p.family))
    ?? fail(400, 'Não dá para sortear: uma família tem mais da metade dos participantes.');
  people.forEach((p, i) => p.to = to[i]);
  const admin = rid(16);
  let min = money(b.min), max = money(b.max);
  if (min != null && max != null && min > max) [min, max] = [max, min];
  const title = text(b.title, 80);
  const d = {
    id: slugId(title), admin: hash(admin), title, min, max,
    date: /^\d{4}-\d\d-\d\d$/.test(b.date) ? b.date : null, createdAt: Date.now(), people,
  };
  await init();
  await (await client()).batch([
    { sql: 'INSERT INTO draws (id, doc, created_at) VALUES (?, ?, ?)', args: [d.id, JSON.stringify(d), d.createdAt] },
    ...people.map((_, i) => ({ sql: 'INSERT INTO state (draw, person) VALUES (?, ?)', args: [d.id, i] })),
  ], 'write');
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
  // byOther: sorteado e não foi a própria pessoa (sem drawn_by, dos sorteios antigos, conta como outro)
  people: d.people.map((p, i) => ({
    name: p.name, avatar: p.avatar, family: p.family, child: p.child,
    claimed: !!p.token, drawn: !!p.drawnAt, byOther: !!p.drawnAt && p.drawnBy !== i, ...(admin && { delegate: p.delegate }),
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

  const b = await body(req), i = b.person;
  if (!Number.isInteger(i) || !d.people[i]) fail(400, 'Participante inválido.');

  if (action === 'claim') {
    if (me >= 0) fail(409, 'Este aparelho já escolheu um nome.');
    const token = rid(16);
    // quem já teve o sorteio feito por outra pessoa (ex.: a mãe pelo filho) não entra mais
    if (!await update(id, i, 'token = ?', [hash(token)], 'AND token IS NULL AND (drawn_at IS NULL OR drawn_by = person)')) fail(409, 'Esse nome já foi escolhido. Fale com o organizador.');
    return { token };
  }
  if (action === 'reveal') {
    if (!can(d, me, i)) fail(403, 'Você não pode sortear por essa pessoa.');
    await update(id, i, 'drawn_at = ?, drawn_by = ?', [Date.now(), me], 'AND drawn_at IS NULL');
    return { to: d.people[i].to };
  }
  if (!admin) fail(403, 'Só o organizador pode fazer isso.');
  if (action === 'unlink') await update(id, i, 'token = NULL', []); // quem já sorteou continua sorteado: o alvo nunca muda
  else if (action === 'delegate') {
    if (b.to !== null && !(Number.isInteger(b.to) && d.people[b.to] && b.to !== i)) fail(400, 'Participante inválido.');
    await update(id, i, 'delegate = ?', [b.to]);
  } else fail(404, 'Ação desconhecida.');
  return view(await load(id), me, admin);
}

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/main.js': ['main.js', 'text/javascript; charset=utf-8'],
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

export default handler; // caso a Vercel use este arquivo como ponto de entrada
export const server = createServer(handler);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`Amigo Oculto em http://localhost:${port}`));
}
