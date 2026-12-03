const $ = (s, el = document) => el.querySelector(s);
const app = $('#app'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

async function api(path, { body, token, admin } = {}) {
  const r = await fetch('/api/draws' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...(token && { 'x-token': token }), ...(admin && { 'x-admin': admin }) },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error('Sem conexão. Tente de novo.'); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Algo deu errado. Tente de novo.');
  return j;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

function ask(html, ok) {
  return new Promise(res => {
    dlg.innerHTML = `<form method="dialog">${html}<menu><button value="no" class="btn ghost">Cancelar</button><button value="yes" class="btn">${ok}</button></menu></form>`;
    dlg.returnValue = '';
    dlg.onclose = () => res(dlg.returnValue === 'yes');
    dlg.showModal();
  });
}

/* ---------- desenhos ---------- */

const SANTA = `<svg class="santa" viewBox="0 0 240 320" role="img" aria-label="Papai Noel de óculos escuros">
<defs>
  <pattern id="scarf" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(25)"><rect width="14" height="14" fill="#1f9d55"/><rect width="5" height="14" fill="#e11d2e"/><rect x="9" width="2" height="14" fill="#fff7e3"/></pattern>
  <linearGradient id="coat" x1="0" x2="1"><stop offset="0" stop-color="#f23a45"/><stop offset="1" stop-color="#b3121f"/></linearGradient>
</defs>
<ellipse cx="120" cy="306" rx="74" ry="8" opacity=".22"/>
<rect x="86" y="226" width="30" height="50" rx="8" fill="#b3121f"/><rect x="124" y="226" width="30" height="50" rx="8" fill="#b3121f"/>
<path d="M84 274h34v20q0 8-8 8H74q-8 0-8-7q0-9 18-11z" fill="#1c1c1c"/><path d="M156 274h-34v20q0 8 8 8h36q8 0 8-7q0-9-18-11z" fill="#1c1c1c"/>
<rect x="80" y="266" width="40" height="13" rx="6.5" fill="#fff"/><rect x="120" y="266" width="40" height="13" rx="6.5" fill="#fff"/>
<g fill="none" stroke="#ffc93c" stroke-width="3"><rect x="94" y="283" width="12" height="9" rx="2"/><rect x="134" y="283" width="12" height="9" rx="2"/></g>
<path d="M160 152Q190 172 178 214" stroke="#c4151f" stroke-width="28" stroke-linecap="round" fill="none"/>
<ellipse cx="178" cy="216" rx="17" ry="9" fill="#fff" transform="rotate(10 178 216)"/><circle cx="179" cy="231" r="11" fill="#1c1c1c"/>
<g class="arm">
  <path d="M82 152Q50 150 34 122" stroke="#e11d2e" stroke-width="28" stroke-linecap="round" fill="none"/>
  <ellipse cx="33" cy="120" rx="17" ry="9" fill="#fff" transform="rotate(-35 33 120)"/>
  <path d="M26 114q-16-4-22-18q9-2 14 4q-3-12 3-19q8 6 8 16q6-7 13-5q1 13-7 22z" fill="#1c1c1c"/>
</g>
<path d="M74 150Q72 122 120 122Q168 122 166 150L176 230Q120 250 64 230Z" fill="url(#coat)"/>
<rect x="111" y="128" width="18" height="112" fill="#fff"/>
<path d="M65 230Q120 250 175 230" stroke="#fff" stroke-width="16" stroke-linecap="round" fill="none"/>
<path d="M68 194Q120 208 172 194l2 17Q120 225 66 211z" fill="#1c1c1c"/>
<rect x="107" y="196" width="26" height="24" rx="4" fill="#1c1c1c" stroke="#ffc93c" stroke-width="5"/>
<path d="M96 140l-10 52 20 4 8-50z" fill="url(#scarf)"/>
<path d="M76 126Q120 152 164 126l4 18Q120 172 72 144z" fill="url(#scarf)"/>
<ellipse cx="120" cy="84" rx="42" ry="36" fill="#f6c9a0"/>
<path d="M76 84Q70 146 120 150Q170 146 164 84Q150 108 120 104Q90 108 76 84Z" fill="#fff"/>
<path d="M111 111Q120 122 129 111Z" fill="#8c1c22"/>
<path d="M120 99Q104 94 92 106Q108 118 120 107Q132 118 148 106Q136 94 120 99Z" fill="#fff" stroke="#e6e1d6" stroke-width="1.5"/>
<ellipse cx="120" cy="96" rx="7.5" ry="6.5" fill="#eba27e"/>
<g stroke="#e11d2e" stroke-width="4" fill="#3a0d10"><rect x="86" y="72" width="28" height="19" rx="8"/><rect x="126" y="72" width="28" height="19" rx="8"/><path d="M114 79h12" fill="none"/></g>
<path d="M92 79l8-3M132 79l8-3" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>
<path d="M88 66q12-7 24-1M128 65q12-6 24 1" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M82 58Q84 16 122 14Q158 14 160 58Z" fill="url(#coat)"/>
<path d="M100 26Q70 14 56 48Q76 40 98 50Z" fill="#c4151f"/>
<circle cx="54" cy="54" r="12" fill="#fff"/>
<rect x="72" y="48" width="96" height="20" rx="10" fill="#fff"/>
</svg>`;

// pele, cabelo, roupa, fundo, extras — índices pares = homem, ímpares = mulher
const AV = [
  ['#f2c29b', '#2b1d16', '#e11d2e', '#ffe2b0', 'curly'],
  ['#e8a97c', '#6b3a22', '#fff7e3', '#9c2430', ''],
  ['#d99a6c', '#1b1b1b', '#15803d', '#ffffff', 'beard'],
  ['#8d5a3c', '#1b1b1b', '#ffc93c', '#f3d9b1', 'afro glasses'],
  ['#7a4a30', '#111111', '#ffc93c', '#cfe8d5', ''],
  ['#f6cfae', '#c4532d', '#15803d', '#ffe2b0', ''],
  ['#f6cfae', '#a8692a', '#ffffff', '#b3121f', 'glasses'],
  ['#f2c29b', '#e2b24a', '#e11d2e', '#1f6b45', 'bun'],
  ['#f2c29b', '#b9b9b9', '#15803d', '#ffe2b0', 'bald mustache glasses'], // vovô
  ['#e8a97c', '#d4d4d4', '#e11d2e', '#cfe8d5', 'bun glasses'], // vovó
  ['#8d5a3c', '#1b1b1b', '#e11d2e', '#cfe8d5', 'santa'],
  ['#f6cfae', '#b8461f', '#ffc93c', '#1f6b45', 'pony freckles'],
  ['#f6cfae', '#6b3a22', '#ffffff', '#9c2430', 'beanie freckles'],
  ['#7a4a30', '#111111', '#15803d', '#ffe2b0', 'santa'],
  ['#d99a6c', '#3b2418', '#ffc93c', '#b3121f', 'mustache'],
  ['#5c3a26', '#111111', '#e11d2e', '#f3d9b1', 'braids'],
];
function avatar(i) {
  const [skin, hair, shirt, bg, x] = AV[i] ?? AV[0], fem = i % 2, has = k => x.includes(k);
  const longBack = fem && !has('afro') && !has('pony') && !has('braids');
  return `<svg class="av" viewBox="0 0 100 100" aria-hidden="true">
<rect width="100" height="100" fill="${bg}"/>
${has('afro') ? `<circle cx="50" cy="40" r="34" fill="${hair}"/>` : longBack ? `<path d="M20 100Q12 28 50 18Q88 28 80 100Z" fill="${hair}"/>` : ''}
${has('bun') ? `<circle cx="50" cy="14" r="11" fill="${hair}"/>` : ''}
${has('pony') ? `<path d="M66 24Q92 26 86 70Q80 48 64 36Z" fill="${hair}"/>` : ''}
<path d="M12 100Q14 76 50 76Q86 76 88 100Z" fill="${shirt}"/>
${has('braids') ? `<g fill="${hair}">${[0, 1, 2, 3].map(k => `<circle cx="25" cy="${54 + k * 9}" r="5.5"/><circle cx="75" cy="${54 + k * 9}" r="5.5"/>`).join('')}</g><g fill="#e11d2e"><circle cx="25" cy="87" r="3"/><circle cx="75" cy="87" r="3"/></g>` : ''}
<rect x="42" y="62" width="16" height="20" rx="7" fill="${skin}"/>
<circle cx="28" cy="50" r="5" fill="${skin}"/><circle cx="72" cy="50" r="5" fill="${skin}"/>
<ellipse cx="50" cy="47" rx="22" ry="25" fill="${skin}"/>
${has('beard') ? `<path d="M28 48Q27 76 50 76Q73 76 72 48Q68 60 50 59Q32 60 28 48Z" fill="${hair}"/>` : ''}
${has('bald') ? `<path d="M27 46q-2-11 5-15M73 46q2-11-5-15" stroke="${hair}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : `<path d="${fem ? 'M27 50Q22 20 50 20Q78 20 73 50Q68 33 45 31Q33 35 27 50Z' : 'M27 45Q22 19 50 19Q78 19 73 45Q69 31 50 31Q31 31 27 45Z'}" fill="${hair}"/>`}
${has('curly') ? `<g fill="${hair}"><circle cx="32" cy="27" r="9"/><circle cx="44" cy="20" r="10"/><circle cx="58" cy="20" r="10"/><circle cx="69" cy="28" r="9"/></g>` : ''}
<path d="M36 47q5-6 10 0M54 47q5-6 10 0" stroke="#2b1d16" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<circle cx="34" cy="55" r="4.5" fill="#f25f5c" opacity=".35"/><circle cx="66" cy="55" r="4.5" fill="#f25f5c" opacity=".35"/>
${has('freckles') ? '<g fill="#a0522d" opacity=".55"><circle cx="31" cy="53" r="1.1"/><circle cx="35" cy="51" r="1.1"/><circle cx="36" cy="55" r="1.1"/><circle cx="69" cy="53" r="1.1"/><circle cx="65" cy="51" r="1.1"/><circle cx="64" cy="55" r="1.1"/></g>' : ''}
<path d="M41 57Q50 70 59 57Z" fill="#8c1c22"/><path d="M41 57h18l-2 2.6Q50 61 43 59.6Z" fill="#fff"/>
${has('mustache') ? `<path d="M35 56Q41 48 50 52.5Q59 48 65 56Q58 57.5 50 55.5Q42 57.5 35 56Z" fill="${hair}"/>` : ''}
${fem ? '<g fill="none" stroke="#ffc93c" stroke-width="2"><circle cx="27" cy="59" r="3"/><circle cx="73" cy="59" r="3"/></g>' : ''}
${has('glasses') ? '<g fill="none" stroke="#1b1b1b" stroke-width="2.2"><circle cx="41" cy="47" r="8"/><circle cx="59" cy="47" r="8"/><path d="M49 47h2"/></g>' : ''}
${has('santa') ? '<path d="M27 34Q30 6 58 8Q78 12 86 36L77 34Q70 20 58 22Q42 24 36 36Z" fill="#e11d2e"/><rect x="24" y="28" width="52" height="11" rx="5.5" fill="#fff"/><circle cx="85" cy="38" r="6" fill="#fff"/>' : ''}
${has('beanie') ? '<path d="M26 38Q26 12 50 12Q74 12 74 38Z" fill="#15803d"/><path d="M34 16v20M42 13v23M50 12v24M58 13v23M66 16v20" stroke="#0e6b31" stroke-width="2"/><rect x="24" y="32" width="52" height="10" rx="5" fill="#e11d2e"/><circle cx="50" cy="10" r="6" fill="#fff"/>' : ''}
</svg>`;
}

const FAM = ['#e11d2e', '#15803d', '#e69b00', '#2563eb', '#9333ea', '#0891b2', '#db2777', '#65a30d'];
const famColor = k => FAM[k % FAM.length];
const famName = k => k < 26 ? String.fromCharCode(65 + k) : k + 1;
const money = v => 'R$ ' + v.toLocaleString('pt-BR');

function eventHeader(d, sub = '') {
  const c = [];
  if (d.min != null && d.max != null) c.push(`${money(d.min)} a ${money(d.max)}`);
  else if (d.max != null) c.push(`até ${money(d.max)}`);
  else if (d.min != null) c.push(`a partir de ${money(d.min)}`);
  if (d.date) c.push(d.date.split('-').reverse().join('/'));
  c.push(`${d.people.length} participantes`);
  return `<header class="event"><h1>${esc(d.title || 'Amigo Oculto')}</h1><div class="chips">${c.map(x => `<span>${x}</span>`).join('')}</div>${sub}</header>`;
}

/* ---------- páginas ---------- */

let poll, off = () => {};

function pageError(msg) {
  app.innerHTML = `<section class="page oops">${SANTA}<h1>Ops!</h1><p>${esc(msg)}</p><a class="btn" href="#/">Criar um sorteio</a></section>`;
}

function pageHome() {
  const newRow = i => ({ name: '', avatar: (i * 2) % AV.length, family: null, child: false, touched: false });
  const rows = [0, 1, 2].map(newRow);
  const mine = store.get('ao:admins') || [];
  app.innerHTML = `<section class="page home">
  <header class="hero">${SANTA}
    <div><h1>Amigo <span>Oculto</span></h1>
    <p>Crie o sorteio, mande o link no grupo e deixe a magia acontecer. Nem você fica sabendo quem tirou quem.</p></div>
  </header>
  <div class="col">
  <form class="card" id="f">
    <label>Nome do evento <input name="title" maxlength="80" placeholder="Natal da Família" autocomplete="off"></label>
    <div class="grid3">
      <label>Valor de <input name="min" type="number" min="0" step="any" inputmode="decimal" placeholder="R$ 50"></label>
      <label>até <input name="max" type="number" min="0" step="any" inputmode="decimal" placeholder="R$ 100"></label>
      <div class="date"><label for="date-btn">Data</label>
        <button type="button" id="date-btn" class="date-btn" aria-haspopup="dialog" aria-expanded="false"><span>dd/mm/aaaa</span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></button>
        <input type="hidden" name="date"><div class="cal" role="dialog" aria-label="Escolher data" hidden></div></div>
    </div>
    <div class="ph"><h2>Participantes</h2><label class="qty">Quantidade <input id="qty" type="number" min="3" max="100" inputmode="numeric" value="3"></label></div>
    <p class="hint">Toque no rosto para escolher o personagem. Quem é da mesma família não tira um ao outro.</p>
    <ol id="people"></ol>
    <button type="button" class="btn ghost" id="add">+ adicionar pessoa</button>
    <button class="btn big" id="create">Criar sorteio</button>
  </form>
  ${mine.length ? `<section class="card mine"><h2>Seus sorteios</h2>${mine.map(m => `<a href="#/a/${esc(m.id)}/${esc(m.admin)}">${esc(m.title)} <span>abrir painel ›</span></a>`).join('')}</section>` : ''}
  </div>
</section>`;

  const list = $('#people');
  const add = () => {
    rows.push(newRow(rows.length));
    draw();
    list.lastChild.classList.add('new');
    $('.name', list.lastChild).focus();
  };
  const rowEl = (r, i) => {
    const li = document.createElement('li');
    li.className = 'person';
    if (r.family != null) li.style.setProperty('--fam', famColor(r.family));
    const fams = Math.max(-1, ...rows.map(x => x.family ?? -1)) + 2; // as já usadas + uma nova
    li.innerHTML = `<span class="num" aria-hidden="true">${i + 1}</span><button type="button" class="av-btn" title="Escolher personagem" aria-label="Escolher personagem" aria-haspopup="listbox" aria-expanded="false">${avatar(r.avatar)}</button>
<input class="name" placeholder="Nome" maxlength="40" value="${esc(r.name)}" aria-label="Nome do participante ${i + 1}" enterkeyhint="next" autocomplete="off">
<button type="button" class="rm" aria-label="Remover participante">×</button>
<div class="fam"></div>
${r.family == null ? '' : `<label class="child"><input type="checkbox" ${r.child ? 'checked' : ''}> alguém da família sorteia por ele(a)</label>`}`;
    const av = $('.av-btn', li), name = $('.name', li);
    av.onclick = () => avatarPicker(li, av, r.avatar, k => { r.avatar = k; r.touched = true; av.innerHTML = avatar(k); });
    name.oninput = () => {
      r.name = name.value;
      // ponytail: palpite ingênuo de gênero (primeiro nome terminado em "a"); o toque no avatar corrige
      const fem = +/a$/i.test(r.name.trim().split(/\s+/)[0]);
      if (!r.touched && r.avatar % 2 !== fem) { r.avatar = (r.avatar & ~1) | fem; av.innerHTML = avatar(r.avatar); }
    };
    name.onkeydown = e => {
      if (e.key === 'Tab') { // Tab pula direto para o nome de baixo (Shift+Tab, o de cima)
        const sib = e.shiftKey ? li.previousElementSibling : li.nextElementSibling;
        if (sib) { e.preventDefault(); $('.name', sib).focus(); }
        return;
      }
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const next = li.nextElementSibling;
      next ? $('.name', next).focus() : add();
    };
    $('.rm', li).onclick = () => { rows.splice(rows.indexOf(r), 1); draw(); };
    $('.fam', li).replaceWith(dropdown({
      label: 'Família', value: r.family, className: 'fam',
      options: [{ value: null, text: 'Sem família' }, ...Array.from({ length: fams }, (_, k) => ({
        value: k, text: `Família ${famName(k)}`, color: famColor(k), tag: k === fams - 1 ? 'nova' : '',
      }))],
      onChange: v => { r.family = v; if (v == null) r.child = false; draw(); },
    }));
    if (r.family != null) $('.child input', li).onchange = e => { r.child = e.target.checked; };
    return li;
  };
  const qty = $('#qty');
  const draw = () => {
    list.replaceChildren(...rows.map(rowEl));
    if (document.activeElement !== qty) qty.value = rows.length; // não briga com quem está digitando
  };
  // Quantidade: cria as linhas de uma vez; ao diminuir, só remove linhas vazias do fim (nome digitado nunca some).
  qty.oninput = () => {
    const n = Math.min(100, Math.max(1, +qty.value || 0));
    if (!qty.value) return;
    while (rows.length < n) rows.push(newRow(rows.length));
    while (rows.length > n && !rows.at(-1).name.trim()) rows.pop();
    draw();
  };
  qty.onblur = () => { qty.value = rows.length; };
  draw();
  $('#add').onclick = add;

  datePicker($('.date'));

  $('#f').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = $('#create');
    const people = rows.filter(r => r.name.trim()).map(({ name, avatar, family, child }) => ({ name, avatar, family, child }));
    btn.disabled = true;
    try {
      const { id, admin } = await api('', { body: { title: f.get('title'), min: f.get('min'), max: f.get('max'), date: f.get('date'), people } });
      store.set('ao:admins', [{ id, admin, title: f.get('title').trim() || 'Amigo Oculto' }, ...mine]);
      location.hash = `#/a/${id}/${admin}`;
    } catch (err) {
      toast(err.message);
      btn.disabled = false;
    }
  };
}

/* Calendário próprio: o nativo segue a língua do navegador (12/25/2026, "December"). Guarda AAAA-MM-DD no input escondido. */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function datePicker(root) {
  const btn = $('.date-btn', root), text = $('span', btn), input = $('input', root), cal = $('.cal', root);
  let view;
  const set = v => {
    input.value = v;
    text.textContent = v ? v.split('-').reverse().join('/') : 'dd/mm/aaaa';
    btn.classList.toggle('filled', !!v);
  };
  const toggle = open => {
    cal.hidden = !open;
    btn.setAttribute('aria-expanded', open);
    if (!open) return;
    const v = input.value;
    view = v ? new Date(v + 'T12:00') : new Date();
    view.setDate(1);
    draw();
    $('.sel, .today', cal)?.focus();
  };
  const draw = () => {
    const y = view.getFullYear(), m = view.getMonth(), today = isoDate(new Date());
    const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
      const v = isoDate(new Date(y, m, i + 1));
      return `<button type="button" data-day="${v}" class="${v === input.value ? 'sel' : ''} ${v === today ? 'today' : ''}" aria-label="${i + 1} de ${MESES[m]} de ${y}">${i + 1}</button>`;
    });
    cal.innerHTML = `<header><button type="button" data-nav="-1" aria-label="Mês anterior">‹</button><b>${MESES[m]} ${y}</b><button type="button" data-nav="1" aria-label="Próximo mês">›</button></header>
<div class="wk" aria-hidden="true">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(c => `<span>${c}</span>`).join('')}</div>
<div class="days">${'<span></span>'.repeat(new Date(y, m, 1).getDay())}${days.join('')}</div>
<footer><button type="button" data-clear>Limpar</button><button type="button" data-today>Hoje</button></footer>`;
  };
  btn.onclick = () => toggle(cal.hidden);
  cal.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.nav) { view.setMonth(view.getMonth() + +b.dataset.nav); return draw(); }
    set(b.dataset.day ?? (b.hasAttribute('data-today') ? isoDate(new Date()) : ''));
    toggle(false);
    btn.focus();
  };
  dismiss(root, () => !cal.hidden && toggle(false), btn);
}

// Grade com todos os personagens; abre sobre a linha da pessoa.
function avatarPicker(row, btn, current, onPick) {
  if ($('.av-pick', row)) return;
  const box = document.createElement('div');
  box.className = 'av-pick';
  box.setAttribute('role', 'listbox');
  box.setAttribute('aria-label', 'Escolher personagem');
  box.innerHTML = AV.map((_, k) => `<button type="button" role="option" data-k="${k}" aria-selected="${k === current}" aria-label="Personagem ${k + 1}">${avatar(k)}</button>`).join('');
  const close = () => { box.remove(); btn.setAttribute('aria-expanded', false); };
  box.onclick = e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    onPick(+b.dataset.k);
    close();
    btn.focus();
  };
  row.append(box);
  btn.setAttribute('aria-expanded', true);
  $('[aria-selected=true]', box).focus();
  dismiss(row, () => box.isConnected && close(), btn);
}

// Fecha um popover ao tocar fora ou com Esc. O listener se remove sozinho quando o elemento sai da página.
function dismiss(root, close, btn) {
  const outside = e => {
    if (!root.isConnected) return document.removeEventListener('pointerdown', outside);
    if (!root.contains(e.target)) close();
  };
  document.addEventListener('pointerdown', outside);
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); btn.focus(); } });
}

// Lista suspensa no visual do app (o <select> nativo muda de cara em cada celular).
function dropdown({ label, value, options, onChange, className = '' }) {
  const root = document.createElement('div');
  root.className = 'dd ' + className;
  const cur = options.find(o => o.value === value) ?? options[0];
  const dot = o => `<i style="--c:${o.color || 'var(--line)'}"></i>`;
  root.innerHTML = `<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="${label}: ${esc(cur.text)}">${dot(cur)}<span>${esc(cur.text)}</span><b aria-hidden="true">▾</b></button>
<div class="dd-list" role="listbox" aria-label="${label}" hidden>${options.map((o, k) => `<button type="button" role="option" data-k="${k}" aria-selected="${o === cur}">${dot(o)}<span>${esc(o.text)}</span>${o.tag ? `<small>${o.tag}</small>` : ''}</button>`).join('')}</div>`;
  const btn = $('.dd-btn', root), list = $('.dd-list', root);
  const toggle = open => {
    list.hidden = !open;
    btn.setAttribute('aria-expanded', open);
    if (open) $('[aria-selected=true]', list).focus();
  };
  btn.onclick = () => toggle(list.hidden);
  list.onclick = e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    toggle(false);
    const o = options[b.dataset.k];
    if (o !== cur) onChange(o.value); else btn.focus();
  };
  list.onkeydown = e => { // setas navegam entre as opções
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const all = [...list.children], k = all.indexOf(document.activeElement);
    all[(k + d + all.length) % all.length].focus();
  };
  dismiss(root, () => !list.hidden && toggle(false), btn);
  return root;
}

async function pageAdmin(id, key) {
  const link = `${location.origin}/#/s/${id}`;
  let last = '', d;
  const render = data => {
    d = data;
    if (!d.admin) return pageError('Link de organizador inválido.');
    const json = JSON.stringify(d);
    if (json === last) return;
    if (!last) {
      const msg = `Amigo Oculto${d.title ? ' — ' + d.title : ''}! Entre, escolha seu nome e faça seu sorteio: ${link}`;
      app.innerHTML = `<section class="page admin">
  ${eventHeader(d, '<p class="sub">Painel do organizador</p>')}
  <div class="card">
    <h2>Link dos participantes</h2>
    <div class="share"><input readonly value="${esc(link)}" aria-label="Link do sorteio"><button class="btn" id="copy">Copiar</button><a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">WhatsApp</a><a class="btn ghost" target="_blank" rel="noopener" href="${esc(link)}">Abrir</a></div>
    <p class="hint">Mande no grupo: cada um escolhe o próprio nome e sorteia no seu aparelho. Salve <b>esta página</b> nos favoritos, ela é o seu painel.</p>
  </div>
  <div class="card" id="status"></div>
</section>`;
      $('#copy').onclick = async () => {
        try { await navigator.clipboard.writeText(link); } catch { $('.share input').select(); document.execCommand('copy'); }
        toast('Link copiado!');
      };
      $('#status').onchange = e => {
        const i = e.target.dataset.deleg;
        if (i != null) act('delegate', { person: +i, to: e.target.value === '' ? null : +e.target.value });
      };
      $('#status').onclick = async e => {
        const i = e.target.dataset.unlink;
        if (i == null) return;
        const name = esc(d.people[i].name);
        if (await ask(`<h3>Desvincular ${name}?</h3><p>O aparelho que escolheu esse nome perde o acesso e ${name} poderá escolher de novo. Se já sorteou, o resultado continua o mesmo.</p>`, 'Desvincular')) act('unlink', { person: +i });
      };
    }
    last = json;
    const n = d.people.length, done = d.people.filter(p => p.drawn).length;
    $('#status').innerHTML = `<h2>Participantes <small>${done} de ${n} já sortearam</small></h2>
<div class="bar"><i style="width:${done / n * 100}%"></i></div>
<ul class="status">${d.people.map((p, i) => `<li>
  ${avatar(p.avatar)}
  <div class="who"><b>${esc(p.name)}</b>${p.family != null ? `<i style="--fam:${famColor(p.family)}">Família ${famName(p.family)}${p.child ? ' · família sorteia' : ''}</i>` : ''}</div>
  <div class="badges"><span class="${p.claimed ? 'ok' : ''}">${p.claimed ? '✓ entrou' : 'não entrou'}</span><span class="${p.drawn ? 'ok' : ''}">${p.drawn ? '✓ sorteou' : 'não sorteou'}</span></div>
  <label class="deleg">Liberar para sortear por ${esc(p.name)}
    <select data-deleg="${i}"><option value="">ninguém</option>${d.people.map((q, j) => j === i ? '' : `<option value="${j}" ${p.delegate === j ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>
  <button class="btn sm danger" data-unlink="${i}" ${p.claimed ? '' : 'disabled'}>Desvincular</button>
</li>`).join('')}</ul>
<p class="hint">Você vê quem já entrou e quem já sorteou, mas nunca quem tirou quem.</p>`;
  };
  const act = (action, body) => api(`/${id}/${action}`, { body, admin: key }).then(render, e => toast(e.message));
  try { render(await api('/' + id, { admin: key })); } catch (e) { return pageError(e.message); }
  poll = setInterval(() => document.hidden || api('/' + id, { admin: key }).then(render, () => {}), 5000);
}

async function pagePlay(id, notice) {
  const key = 'ao:t:' + id, token = store.get(key);
  let d;
  try { d = await api('/' + id, { token }); } catch (e) { return pageError(e.message); }
  if (token && d.me == null) {
    localStorage.removeItem(key);
    return pagePlay(id, 'O organizador desvinculou seu nome.');
  }

  if (d.me == null) {
    app.innerHTML = `<section class="page pick">
  ${eventHeader(d)}
  <div class="hello">${SANTA}<p class="bubble">${notice ? esc(notice) + ' ' : 'Ho ho ho! '}<b>Quem é você?</b><small>Escolha com atenção: depois não dá para trocar.</small></p></div>
  <ul class="names">${d.people.map((p, i) => ({ p, i })).filter(({ p }) => !p.byOther || p.claimed) // sorteado por outro da família: some da lista
    // quem ainda não escolheu o nome vem primeiro, cada grupo em ordem alfabética
    .sort((a, b) => a.p.claimed - b.p.claimed || a.p.name.localeCompare(b.p.name, 'pt-BR', { sensitivity: 'base' }))
    .map(({ p, i }, k) => `<li style="--i:${k}"><button data-i="${i}" ${p.claimed ? 'disabled' : ''}>${avatar(p.avatar)}<b>${esc(p.name)}</b><span>${p.claimed ? 'já escolhido' : 'sou eu ›'}</span></button></li>`).join('')}</ul>
  <p class="hint">Alguém escolheu seu nome por engano? Peça ao organizador para desvincular.</p>
</section>`;
    $('.names').onclick = async e => {
      const b = e.target.closest('button:not(:disabled)');
      if (!b) return;
      const i = +b.dataset.i, p = d.people[i];
      if (!await ask(`<div class="ask-av">${avatar(p.avatar)}</div><h3>Você é ${esc(p.name)}?</h3><p>Este aparelho fica vinculado a esse nome e não dá para trocar depois.</p>`, 'Sim, sou eu!')) return;
      try { store.set(key, (await api(`/${id}/claim`, { body: { person: i } })).token); } catch (err) { toast(err.message); }
      pagePlay(id);
    };
    return;
  }

  // sorteador: who = por quem estou sorteando (eu, alguém marcado na minha família ou alguém que o admin liberou)
  const stage = who => {
    off();
    const mine = d.mine.find(m => m.person === who), you = who === d.me, p = d.people[who];
    const subject = you ? 'Você' : esc(p.name);
    app.innerHTML = `<section class="page play">
  ${eventHeader(d, `<p class="sub">Olá, <b>${esc(d.people[d.me].name)}</b>!${you ? '' : ` Sorteando por <b>${esc(p.name)}</b>.`}</p>`)}
  ${d.mine.length > 1 ? `<nav class="tabs" aria-label="Sortear por">${d.mine.map(m => `<button data-who="${m.person}" class="${m.person === who ? 'on' : ''}">${m.person === d.me ? 'Você' : esc(d.people[m.person].name)}${m.to != null ? ' ✓' : ''}</button>`).join('')}</nav>` : ''}
  <div class="stage">
    ${d.people.map((q, i) => `<div class="pcard${i === who ? ' self' : ''}" style="--k:${i}"><div>${avatar(q.avatar)}<b>${i === who && you ? 'Você' : esc(q.name)}</b></div></div>`).join('')}
    <div class="gift"><div class="note"><small>${subject} tirou…</small><b></b></div><div class="lid"></div><div class="box"></div></div>
  </div>
  <div class="cta"></div>
</section>`;
    const el = $('.stage'), cards = [...el.querySelectorAll('.pcard')], cta = $('.cta'), n = cards.length;

    // ponytail: um anel só; com 30+ pessoas os cartões se sobrepõem. Segundo anel se precisar.
    const place = (turn = 0) => {
      const W = el.clientWidth, H = el.clientHeight;
      const cw = Math.max(50, Math.min(W * .24, 118, 1.05 * Math.PI * W / (n + Math.PI))); // n cartões lado a lado na volta
      el.style.setProperty('--cw', cw + 'px');
      const rx = W / 2 - cw / 2 - 2, ry = H / 2 - cw * .68 - 2;
      cards.forEach((c, k) => {
        const a = -Math.PI / 2 + (k / n + turn) * 2 * Math.PI;
        c.style.transform = `translate(calc(-50% + ${rx * Math.cos(a)}px), calc(-50% + ${ry * Math.sin(a)}px)) rotate(${(k * 37) % 13 - 6}deg)`;
      });
    };
    const open = to => {
      const name = d.people[to].name, b = $('.note b', el);
      b.textContent = name;
      b.style.setProperty('--fit', Math.min(1, 7 / name.length));
      cards.forEach((c, k) => c.classList.toggle('chosen', k === to));
      el.classList.add('open');
      cta.innerHTML = `<p class="done">${subject} tirou <b>${esc(name)}</b>! Guarde segredo.</p>`;
    };
    const spin = to => new Promise(done => {
      const others = cards.map((_, k) => k).filter(k => k !== who), m = others.length;
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const dur = calm ? 800 : 5200, laps = calm ? 0 : 2, steps = m * (calm ? 1 : 4), end = others.indexOf(to);
      const t0 = performance.now();
      const tick = now => {
        const t = Math.min(1, (now - t0) / dur), e = 1 - (1 - t) ** 3;
        place(e * laps);
        const hot = others[(((end - steps + Math.floor(e * steps)) % m) + m) % m];
        cards.forEach((c, k) => c.classList.toggle('hot', k === hot));
        t < 1 ? requestAnimationFrame(tick) : done();
      };
      requestAnimationFrame(tick);
    });

    place();
    const ro = new ResizeObserver(() => place());
    ro.observe(el);
    off = () => ro.disconnect();
    const tabs = $('.tabs');
    if (tabs) tabs.onclick = e => { const w = e.target.dataset.who; if (w != null) stage(+w); };

    if (mine.to != null) return open(mine.to);
    cta.innerHTML = `<button class="btn big" id="go">Sortear</button><p class="hint">Só dá para sortear uma vez!</p>`;
    $('#go').onclick = async e => {
      const go = e.target;
      go.disabled = true;
      go.textContent = 'Sorteando…';
      let to;
      try { ({ to } = await api(`/${id}/reveal`, { body: { person: who }, token })); }
      catch (err) { toast(err.message); go.disabled = false; go.textContent = 'Sortear'; return; }
      mine.to = to;
      if (tabs) tabs.inert = true;
      await spin(to);
      if (!el.isConnected) return;
      cards.forEach(c => c.classList.remove('hot'));
      open(to);
      confetti(el);
      if (tabs) { tabs.inert = false; $('.on', tabs).textContent += ' ✓'; }
    };
  };
  stage(d.me);
}

function confetti(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ffc93c', '#e11d2e', '#fff7e3', '#1faa59', '#6ee7ff'];
  for (let i = 0; i < 70; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.background = colors[i % colors.length];
    el.append(c);
    const a = Math.random() * 2 * Math.PI, r = 120 + Math.random() * 320;
    c.animate([
      { transform: 'translate(-50%, -50%) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r - 80}px)) rotate(${Math.random() * 900}deg)`, opacity: 1, offset: .7 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * r * 1.1}px), calc(-50% + ${Math.sin(a) * r + 120}px)) rotate(${Math.random() * 1200}deg)`, opacity: 0 },
    ], { duration: 1600 + Math.random() * 1200, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => c.remove();
  }
}

function route() {
  clearInterval(poll);
  off();
  off = () => {};
  if (dlg.open) dlg.close();
  scrollTo(0, 0);
  const [, kind, id, key] = location.hash.split('/');
  if (kind === 's' && id) pagePlay(id);
  else if (kind === 'a' && id && key) pageAdmin(id, key);
  else pageHome();
}
addEventListener('hashchange', route);
route();
