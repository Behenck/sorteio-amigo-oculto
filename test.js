import test from 'node:test';
import assert from 'node:assert/strict';

process.env.TURSO_DATABASE_URL = ':memory:'; // testes usam um SQLite em memória
const { sortear, server, slugId } = await import('./server.js');

test('sortear: ninguém tira a si mesmo nem a própria família', () => {
  const fam = [0, 0, 0, 1, 1, null, null, 2, 2, null]; // família 0 com 3 de 10
  for (let k = 0; k < 2000; k++) {
    const to = sortear(fam);
    assert.deepEqual([...to].sort((a, b) => a - b), fam.map((_, i) => i), 'todo mundo é tirado uma vez');
    to.forEach((j, i) => {
      assert.notEqual(i, j);
      if (fam[i] != null) assert.notEqual(fam[i], fam[j]);
    });
  }
  assert.ok(sortear([0, 0, 1, 1]), 'caso apertado: metade/metade');
  assert.equal(sortear([0, 0, 0, null, null]), null, 'família com mais da metade é impossível');
});

test('link com o nome do evento', () => {
  assert.match(slugId('Natal da Família São João!'), /^natal-da-familia-sao-joao-[a-z0-9]{6}$/);
  assert.match(slugId(''), /^amigo-oculto-[a-z0-9]{6}$/);
  assert.match(slugId('🎄🎅'), /^amigo-oculto-[a-z0-9]{6}$/);
  assert.notEqual(slugId('Natal'), slugId('Natal'));
});

test('fluxo: criar, escolher nome, sortear, admin sem ver resultado', async () => {
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/api/draws`;
  const call = async (path, { body, ...headers } = {}) => {
    const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
    return { status: r.status, ...(await r.json()) };
  };
  try {
    const people = [
      { name: 'Pai', family: 0 }, { name: 'Mãe', family: 0 }, { name: 'Filho', family: 0, child: true },
      { name: 'Tio' }, { name: 'Tia' }, { name: 'Avó' },
    ];
    const { id, admin } = await call('', { body: { title: 'Natal', min: 50, max: 100, date: '2026-12-24', people } });
    assert.match(id, /^natal-[a-z0-9]{6}$/);

    const race = await Promise.all([1, 1, 1].map(person => call(`/${id}/claim`, { body: { person } })));
    assert.deepEqual(race.map(r => r.status).sort(), [200, 409, 409], 'mesmo nome ao mesmo tempo: só um ganha');
    await call(`/${id}/unlink`, { body: { person: 1 }, 'x-admin': admin });

    const pai = (await call(`/${id}/claim`, { body: { person: 0 } })).token;
    const tio = (await call(`/${id}/claim`, { body: { person: 3 } })).token;
    assert.equal((await call(`/${id}/claim`, { body: { person: 0 } })).status, 409, 'nome já escolhido');
    assert.equal((await call(`/${id}/claim`, { body: { person: 4 }, 'x-token': pai })).status, 409, 'aparelho já tem nome');

    // pai sorteia por ele e pelo filho; o tio não pode sortear pelo filho nem pela tia
    const first = await call(`/${id}/reveal`, { body: { person: 0 }, 'x-token': pai });
    assert.ok([3, 4, 5].includes(first.to), 'pai tira alguém de fora da família');
    assert.equal((await call(`/${id}/reveal`, { body: { person: 0 }, 'x-token': pai })).to, first.to, 'sortear de novo não muda');
    assert.equal((await call(`/${id}/reveal`, { body: { person: 2 }, 'x-token': pai })).status, 200);
    assert.equal((await call(`/${id}`)).people[2].byOther, true, 'filho sorteado pelo pai');
    assert.equal((await call(`/${id}/claim`, { body: { person: 2 } })).status, 409, 'e não pode mais ser escolhido');
    assert.equal((await call(`/${id}/reveal`, { body: { person: 2 }, 'x-token': tio })).status, 403);
    assert.equal((await call(`/${id}/reveal`, { body: { person: 4 }, 'x-token': tio })).status, 403);
    assert.equal((await call(`/${id}/reveal`, { body: { person: 4 } })).status, 403, 'sem token');

    // admin vê status mas nunca o alvo
    const adm = await call(`/${id}`, { 'x-admin': admin });
    assert.equal(adm.admin, true);
    assert.deepEqual(adm.people.map(p => [p.claimed, p.drawn]), [[true, true], [false, false], [false, true], [true, false], [false, false], [false, false]]);
    assert.ok(!JSON.stringify(adm).includes('"to"'), 'nada de alvo para o admin');
    assert.ok(!JSON.stringify(await call(`/${id}`)).includes('"to"'), 'nem para visitante');

    // só o admin libera e desvincula
    assert.equal((await call(`/${id}/delegate`, { body: { person: 4, to: 3 }, 'x-token': tio })).status, 403);
    await call(`/${id}/delegate`, { body: { person: 4, to: 3 }, 'x-admin': admin });
    assert.equal((await call(`/${id}/reveal`, { body: { person: 4 }, 'x-token': tio })).status, 200, 'liberado pelo admin');

    await call(`/${id}/unlink`, { body: { person: 0 }, 'x-admin': admin });
    assert.equal((await call(`/${id}`, { 'x-token': pai })).me, null, 'token antigo deixa de valer');
    const pai2 = (await call(`/${id}/claim`, { body: { person: 0 } })).token;
    const again = await call(`/${id}`, { 'x-token': pai2 });
    assert.equal(again.mine.find(m => m.person === 0).to, first.to, 'desvincular não refaz o sorteio');
  } finally {
    server.close();
  }
});
