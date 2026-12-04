// Aba Geral reformulada: os mesmos campos da ficha atual, em cards arrastáveis.
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ───────── estado (localStorage; no site de verdade viria do Firestore) ─────────
const K = { estado: 'odisseia.geral.estado', layout: 'odisseia.geral.layout', fundo: 'odisseia.geral.fundo', compacta: 'odisseia.geral.compacta', auto: 'odisseia.geral.auto' };
const PADRAO = {
  nome: 'Dalius wa Zakari', titulo: 'Rei de Solabranco', nivel: 17, retrato: '',
  classe: 'Terrível', ramo: 'Poderoso', heranca: 'Sangue Real', hier: 'duque', dinheiro: 300,
  individualidade: 'Dança do Sol', alinhamento: 'Nenhum', vinculo: 'Nenhum', tamanho: 'tam-medio', inertidao: 24,
  hop: { fortuna: false, aprendizado: false, habilidade: false }, aprendizadoAttr: 'FOR',
  pv: { a: 126, t: 126, ta: 0, tt: 0 }, pm: { a: 73, t: 73, ta: 0, tt: 0 }, fe: { a: 0, t: 0, ta: 0, tt: 0 },
  monstro: false, defesa: 16, rd: 0, desl: 9,
  casos: { defesa: [{ t: '', v: '' }], rd: [{ t: '', v: '' }], desl: [{ t: 'Nado', v: '' }, { t: 'Voo', v: '' }] },
  attr: { FOR: 8, CON: 6, DES: 6, INT: 5, SAB: 0, CAR: 3 }, fechados: {},
};
const fundir = (base, extra) => {
  if (!extra || typeof extra !== 'object') return base;
  const out = Array.isArray(base) ? [...(Array.isArray(extra) ? extra : base)] : { ...base };
  if (Array.isArray(base)) return out;
  for (const k of Object.keys(extra)) out[k] = base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? fundir(base[k], extra[k]) : extra[k];
  return out;
};
let S;
try { S = fundir(structuredClone(PADRAO), JSON.parse(localStorage.getItem(K.estado) || 'null')); } catch { S = structuredClone(PADRAO); }
const get = (p) => p.split('.').reduce((o, k) => o?.[k], S);
const set = (p, v) => { const ks = p.split('.'), u = ks.pop(); ks.reduce((o, k) => o[k], S)[u] = v; };

const ATTR = [['FOR', 'for'], ['CON', 'con'], ['DES', 'des'], ['INT', 'int'], ['SAB', 'sab'], ['CAR', 'car']];
const CLASSES = ['Arcanista', 'Certeiro', 'Engenhoso', 'Feromântico', 'Terrível', 'Teurgista', 'Treinador'];
const HIER = [['pobre', 'Pobre'], ['trabalhador', 'Trabalhador'], ['vendedor', 'Vendedor'], ['burgues', 'Burguês'], ['barao', 'Barão'], ['duque', 'Duque'], ['herdeiro', 'Herdeiro'], ['imperador', 'Imperador']];
const TAM = [['tam-minusculo', 'Minúsculo'], ['tam-pequeno', 'Pequeno'], ['tam-medio', 'Médio'], ['tam-grande', 'Grande'], ['tam-enorme', 'Enorme'], ['tam-colossal', 'Colossal']];
const CALC = new Set(['pv.t', 'pm.t', 'fe.t', 'defesa', 'desl', 'inertidao']); // derivados: travados no modo Regras
const slug = (c) => String(c).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const rotuloHier = () => HIER.find(([v]) => v === S.hier)?.[1] ?? '';
const rotuloTam = () => TAM.find(([v]) => v === S.tamanho)?.[1] ?? '';

// ───────── peças de formulário ─────────
const inp = (k, { tipo = 'text', cls = '', ph = '', list = '', re = '', min = '' } = {}) =>
  `<input data-k="${k}" ${CALC.has(k) ? 'data-calc' : ''} ${re ? `data-re="${re}"` : ''} type="${tipo}" class="${cls}" value="${esc(get(k))}" ${ph ? `placeholder="${esc(ph)}"` : ''} ${list ? `list="${list}"` : ''} ${min !== '' ? `min="${min}"` : ''} autocomplete="off">`;
const sel = (k, ops, cls = '') => `<select data-k="${k}" class="${cls}">${ops.map(([v, n]) => `<option value="${v}" ${get(k) === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
const campo = (rot, html, cls = '') => `<label class="f ${cls}"><span>${rot}</span>${html}</label>`;
const ic = (n) => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;

// ───────── rolagem automática ─────────
const hist = [];
function rolar(label, dados, bonus) {
  const rs = dados.map((s) => 1 + Math.floor(Math.random() * s));
  const total = rs.reduce((a, b) => a + b, 0) + bonus;
  hist.unshift({ label, txt: dados.map((s, i) => `D${s} ${rs[i]}`).join(' + ') + (bonus ? ` + ${bonus}` : '') + ` = ${total}` });
  hist.length = Math.min(hist.length, 4);
  $('#historico').innerHTML = hist.map((h) => `<div><b>${esc(h.label)}</b> · ${esc(h.txt)}</div>`).join('');
}

// ───────── cards ─────────
const card = (id, titulo, corpo, { cor, sub, cls = '' } = {}) => `
<article class="card ${cls} ${S.fechados[id] ? 'fechado' : ''}" data-id="${id}" style="${cor ? `--cor:${cor}` : ''}">
  <div class="card-h">
    <button class="grip" aria-label="Mover o bloco ${esc(titulo)} (setas movem com o teclado)" title="Arraste para reorganizar"><span class="material-symbols-outlined">drag_indicator</span></button>
    <div class="card-t">${esc(titulo)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    <button class="fold" aria-label="Recolher ou abrir ${esc(titulo)}" title="Recolher"><span class="material-symbols-outlined">expand_more</span></button>
  </div>
  <div class="card-b">${corpo}</div>
</article>`;

const retrato = () => card('retrato', 'Retrato do herói', S.retrato
  ? `<div class="retrato"><img src="${esc(S.retrato)}" alt="Retrato de ${esc(S.nome)}"><button class="mini" data-limpar title="Remover retrato" aria-label="Remover retrato">${ic('close')}</button></div>`
  : `<div class="retrato vazio-r"><div>${ic('add_photo_alternate')}<p>Dê um rosto ao personagem</p><input data-k="retrato" data-re="retrato" type="url" placeholder="Cole a URL da imagem" aria-label="URL do retrato" autocomplete="off"></div></div>`, { cls: 'c-retrato' });

const identidade = () => card('identidade', 'Identidade', `
  <input data-k="nome" class="nome" value="${esc(S.nome)}" placeholder="Nome do personagem" aria-label="Nome do personagem" autocomplete="off">
  <input data-k="titulo" class="titulo" value="${esc(S.titulo)}" placeholder="Título" aria-label="Título" autocomplete="off">
  <div class="chips">
    ${campo('Classe', inp('classe', { list: 'l-classes' }), 'chip')}
    ${campo('Ramo', inp('ramo'), 'chip')}
  </div>
  <details class="mais"><summary>Mais detalhes</summary>
    <div class="grade">
      ${campo('Individualidade', inp('individualidade'))}
      ${campo('Alinhamento', inp('alinhamento'))}
      ${campo('Vínculo', inp('vinculo'))}
      ${campo('Tamanho', sel('tamanho', TAM))}
      ${campo('Inertidão-base', inp('inertidao', { tipo: 'number' }))}
    </div>
  </details>
  <datalist id="l-classes">${CLASSES.map((c) => `<option value="${c}">`).join('')}</datalist>`);

const SW = [['fortuna', 'Aumento de Fortuna'], ['aprendizado', 'Aprendizado de Vida'], ['habilidade', 'Habilidade Adquirida']];
const heranca = () => card('heranca', 'Herança e fortuna', `
  ${campo('Herança', inp('heranca', { ph: 'Nome da herança' }), 'wide')}
  <div class="sws" role="group" aria-label="Opções da herança">${SW.map(([k, n]) =>
    `<button class="sw" data-tog="hop.${k}" aria-pressed="${S.hop[k]}"><i></i>${n}</button>`).join('')}</div>
  ${S.hop.aprendizado ? `<div class="aprende">${campo('Atributo do Aprendizado de Vida', sel('aprendizadoAttr', ATTR.map(([k]) => [k, k])))}</div>` : ''}
  <div class="fortuna">
    ${campo('Fortuna', sel('hier', HIER), 'grow')}
    ${campo('Dinheiro', `<span class="moeda"><b>A$</b>${inp('dinheiro', { tipo: 'number' })}</span>`)}
  </div>`);

const VITAIS = [['pv', 'Pontos de Vida', '♥', 'pv'], ['pm', 'Pontos de Mana', '✦', 'pm'], ['fe', 'Pontos de Fé', '✝', 'fe']];
const step = (k, d) => `<button class="st" data-step="${k}" data-d="${d}" aria-label="${d < 0 ? 'Diminuir' : 'Aumentar'} 1">${ic(d < 0 ? 'remove' : 'add')}</button>`;
const vital = ([k, nome, icone, cls]) => {
  const temp = S[k].ta > 0 || S[k].tt > 0;
  return `<div class="vital ${cls} ${S.monstro && k === 'pv' ? 'inativo' : ''}">
    <div class="vital-h"><span><i>${icone}</i>${nome}</span><button class="tempbtn" data-temp="${k}" aria-expanded="${temp}">temp. ${ic(temp ? 'expand_more' : 'chevron_right')}</button></div>
    <div class="vbar">${step(k + '.a', -1)}<div class="vbar-t"><u data-fill="${k}"></u><div class="vbar-n">${inp(k + '.a', { tipo: 'number' })}<i>/</i>${inp(k + '.t', { tipo: 'number', min: 0 })}</div></div>${step(k + '.a', 1)}</div>
    <div class="vtemp" ${temp ? '' : 'hidden'}><span>Temporários</span><div class="vbar-n sm">${inp(k + '.ta', { tipo: 'number' })}<i>/</i>${inp(k + '.tt', { tipo: 'number', min: 0 })}</div></div>
  </div>`;
};
const vitalidade = () => card('vitalidade', 'Vitalidade', `${VITAIS.map(vital).join('')}
  <button class="sw monstro" data-tog="monstro" aria-pressed="${S.monstro}"><i></i><span><b>Monstro</b><small>PM substitui PV, acumulando vida e mana</small></span></button>`, { cor: 'var(--blood2)' });

const casos = (k, nome, un = '') => `<div class="caso"><h4>${nome}</h4>${S.casos[k].map((c, i) => `
  <div class="caso-l"><input data-k="casos.${k}.${i}.t" value="${esc(c.t)}" placeholder="${k === 'desl' ? 'Modo' : 'ex: esquivando'}" aria-label="${nome}: situação"><input data-k="casos.${k}.${i}.v" type="number" value="${esc(c.v)}" placeholder="—" aria-label="${nome}: valor">${un ? `<em>${un}</em>` : ''}<button class="x" data-del="casos.${k}.${i}" aria-label="Remover caso especial">${ic('close')}</button></div>`).join('')}
  <button class="add" data-add="casos.${k}">${ic('add')} Adicionar</button></div>`;
const defesa = () => card('defesa', 'Defesa e movimento', `
  <div class="trio">
    <label class="num"><b>Defesa</b>${inp('defesa', { tipo: 'number' })}</label>
    <label class="num"><b>Red. de dano</b>${inp('rd', { tipo: 'number' })}</label>
    <label class="num"><b>Deslocamento</b><span class="num-u">${inp('desl', { tipo: 'number' })}<small>m</small></span></label>
  </div>
  <details class="mais"><summary>Casos especiais</summary>${casos('defesa', 'Defesa')}${casos('rd', 'Red. de dano')}${casos('desl', 'Deslocamento', 'm')}</details>`);

const radar = () => {
  const cx = 180, cy = 170, R = 120, pts = (f) => ATTR.map(([k], i) => { const a = (-90 + 60 * i) * Math.PI / 180, r = f(S.attr[k]); return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  const ring = (f) => pts(() => R * f);
  const med = ATTR.map(([k, c], i) => { const v = S.attr[k], a = (-90 + 60 * i) * Math.PI / 180, x = cx + 142 * Math.cos(a), y = cy + 142 * Math.sin(a);
    return `<g class="med" data-roll="Atributo ${k}|20|${v}" tabindex="0" role="button" aria-label="Rolar ${k}: D20 mais ${v}"><circle cx="${x}" cy="${y}" r="29" fill="#1a0d02" stroke="var(--attr-${c})" stroke-width="3"/><text x="${x}" y="${y - 7}" text-anchor="middle" font-size="12" fill="var(--attr-${c})" font-family="Cinzel" font-weight="700">${k}</text><text x="${x}" y="${y + 17}" text-anchor="middle" font-size="23" fill="#f7ecd4" font-family="Cinzel" font-weight="600">${v}</text></g>`; }).join('');
  return `<svg class="radar" viewBox="0 0 360 345" role="group" aria-label="Radar de atributos">
  <defs><filter id="brilho"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <g fill="none" stroke="var(--p4)" stroke-width="1.2" opacity=".75"><polygon points="${ring(1)}"/><polygon points="${ring(.75)}"/><polygon points="${ring(.5)}"/><polygon points="${ring(.25)}"/></g>
  <polygon points="${pts((v) => R * Math.max(v, 0) / 10)}" fill="rgba(196,137,42,.28)" stroke="var(--gold1)" stroke-width="2.5"/>
  <polygon points="${pts(() => 24)}" fill="#1a0d02" stroke="var(--gold2)" stroke-width="2" filter="url(#brilho)"/>
  <text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="9" fill="var(--gold1)" font-family="Cinzel" letter-spacing="2">NÍVEL</text>
  <text x="${cx}" y="${cy + 20}" text-anchor="middle" font-size="20" fill="var(--gold3)" font-family="Cinzel" font-weight="700">${S.nivel}</text>${med}</svg>`;
};
const atributos = () => card('atributos', 'Atributos', radar(), { sub: 'Clique num atributo para rolar' });

const CARDS = { retrato, identidade, heranca, vitalidade, defesa, atributos };
const PADRAO_LAYOUT = [['retrato', 'identidade', 'heranca'], ['vitalidade', 'defesa', 'atributos']];

// ───────── abas e quadro ─────────
const ABAS = [['geral', 'Geral', 'person'], ['pericias', 'Perícias', 'psychology'], ['combate', 'Combate', 'swords'], ['habilidades', 'Habilidades', 'bolt'],
  ['magias', 'Magias', 'auto_fix_high'], ['inventario', 'Inventário', 'backpack'], ['besta', 'Besta', 'pets'], ['anotacoes', 'Anotações', 'edit_note']];
let aba = 'geral';
const abas = () => { $('#abas').innerHTML = ABAS.map(([k, n, i]) => `<button data-aba="${k}" class="${k === aba ? 'on' : ''}" title="${n}" ${k === aba ? 'aria-current="page"' : ''}>${ic(i)}<span class="rot">${n}</span></button>`).join(''); };

function layoutAtual() {
  let ordem;
  try { ordem = JSON.parse(localStorage.getItem(K.layout) || 'null'); } catch { ordem = null; }
  const todos = Object.keys(CARDS);
  if (!Array.isArray(ordem) || ordem.length !== 2) return PADRAO_LAYOUT;
  const vistos = new Set(), lim = ordem.map((c) => (Array.isArray(c) ? c : []).filter((id) => CARDS[id] && !vistos.has(id) && vistos.add(id)));
  todos.filter((id) => !vistos.has(id)).forEach((id) => lim[0].push(id)); // card novo nunca some
  return lim;
}
function montar() {
  const q = $('#quadro');
  if (aba !== 'geral') { q.style.setProperty('--cols', 1); q.innerHTML = `<div class="em-breve">${ic('lock_open')}<p>A aba <b>${ABAS.find(([k]) => k === aba)[1]}</b> entra na próxima etapa.</p></div>`; return; }
  q.style.setProperty('--cols', 2);
  q.innerHTML = layoutAtual().map((ids) => `<div class="col">${ids.map((id) => CARDS[id]()).join('')}</div>`).join('');
  sync(); travar();
}
const rerender = (id) => { const el = $(`.card[data-id="${id}"]`); if (!el) return; el.outerHTML = CARDS[id](); sync(); travar(); };
const salvarLayout = () => localStorage.setItem(K.layout, JSON.stringify([...$('#quadro').children].map((c) => [...c.querySelectorAll(':scope > .card')].map((k) => k.dataset.id))));

// ───────── sincronização: barras, topo, travas ─────────
const pct = (a, t) => (t > 0 ? Math.max(0, Math.min(100, (a / t) * 100)) : 0);
function sync() {
  for (const k of ['pv', 'pm', 'fe']) {
    const v = S[k], p = pct(v.a, v.t);
    $(`#s-${k}`).style.width = p + '%'; $(`#s-${k}-n`).textContent = `${v.a ?? 0}/${v.t ?? 0}`;
    const f = $(`[data-fill="${k}"]`); if (f) f.style.width = p + '%';
    const vb = $(`.vital.${k} .vbar-t`); if (vb) vb.classList.toggle('critico', k === 'pv' && v.t > 0 && v.a / v.t <= 0.25);
  }
  $('#t-nome').textContent = S.nome || 'Nome';
  $('#t-sub').textContent = [S.titulo, `Nível ${S.nivel}`, [S.classe, S.ramo].filter(Boolean).join(' · ')].filter(Boolean).join('  ·  ');
  const b = $('#brasao'); const novo = `../image/${slug(S.classe)}.svg`;
  if (CLASSES.some((c) => slug(c) === slug(S.classe))) { if (!b.src.endsWith(novo.slice(2))) b.src = novo; } else b.src = '../image/odisseia-logo.ico';
  document.title = `${(S.nome || '').split(' ')[0] || 'Ficha'} — Odisseia`;
}
const travar = () => document.querySelectorAll('[data-calc]').forEach((el) => {
  const on = document.body.dataset.modo === 'regras';
  el.readOnly = on; el.title = on ? 'Calculado pela ficha. Troque para o modo Livre para editar.' : '';
});

let tSalva = 0;
function mudou() {
  sync();
  const s = $('#salvo');
  if (localStorage.getItem(K.auto) === 'off') { s.className = 'salvo pendente'; s.innerHTML = `${ic('save')}<em>Não salvo</em>`; return; }
  s.className = 'salvo gravando'; s.innerHTML = `${ic('progress_activity')}<em>Salvando</em>`;
  clearTimeout(tSalva);
  tSalva = setTimeout(() => { gravar(); }, 500);
}
function gravar() {
  localStorage.setItem(K.estado, JSON.stringify(S));
  const s = $('#salvo'); s.className = 'salvo'; s.innerHTML = `${ic('check')}<em>Salvo</em>`;
}

// ───────── eventos do quadro ─────────
const quadro = $('#quadro');
quadro.addEventListener('input', (e) => {
  const el = e.target.closest('[data-k]'); if (!el || el.readOnly) return;
  set(el.dataset.k, el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value);
  if (el.dataset.k.startsWith('pv.') || el.dataset.k.startsWith('pm.') || el.dataset.k.startsWith('fe.')) { /* barras seguem o número */ }
  mudou();
});
quadro.addEventListener('change', (e) => {
  const el = e.target.closest('[data-re]'); if (el) rerender(el.closest('.card').dataset.id);
});
quadro.addEventListener('click', (e) => {
  const t = e.target;
  let b;
  if ((b = t.closest('.fold'))) { const c = b.closest('.card'); c.classList.toggle('fechado'); S.fechados[c.dataset.id] = c.classList.contains('fechado'); mudou(); return; }
  if ((b = t.closest('[data-roll]'))) { const [l, d, bn] = b.dataset.roll.split('|'); rolar(l, d.split(',').map(Number), Number(bn)); return; }
  if ((b = t.closest('[data-step]'))) {
    const k = b.dataset.step, input = quadro.querySelector(`[data-k="${k}"]`);
    set(k, (Number(get(k)) || 0) + Number(b.dataset.d)); input.value = get(k); mudou(); return;
  }
  if ((b = t.closest('[data-tog]'))) { set(b.dataset.tog, !get(b.dataset.tog)); mudou(); rerender(b.closest('.card').dataset.id); return; }
  if ((b = t.closest('[data-temp]'))) {
    const v = b.closest('.vital').querySelector('.vtemp'); v.hidden = !v.hidden;
    b.setAttribute('aria-expanded', !v.hidden); b.querySelector('.material-symbols-outlined').textContent = v.hidden ? 'chevron_right' : 'expand_more'; return;
  }
  if ((b = t.closest('[data-add]'))) { get(b.dataset.add).push({ t: '', v: '' }); mudou(); abrirMais(b); return; }
  if ((b = t.closest('[data-del]'))) { const ks = b.dataset.del.split('.'), i = Number(ks.pop()); get(ks.join('.')).splice(i, 1); mudou(); abrirMais(b); return; }
  if (t.closest('[data-limpar]')) { S.retrato = ''; mudou(); rerender('retrato'); }
});
// os campos de "mais detalhes" continuam abertos depois de re-renderizar
function abrirMais(b) { const id = b.closest('.card').dataset.id; rerender(id); const d = $(`.card[data-id="${id}"] details.mais`); if (d) d.open = true; }
quadro.addEventListener('keydown', (e) => {
  const m = e.target.closest('.med'); if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); m.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
  const g = e.target.closest('.grip'); if (!g || !e.key.startsWith('Arrow')) return;
  e.preventDefault();
  const el = g.closest('.card'), col = el.parentNode, cols = [...quadro.children], i = cols.indexOf(col);
  if (e.key === 'ArrowUp' && el.previousElementSibling) col.insertBefore(el, el.previousElementSibling);
  else if (e.key === 'ArrowDown' && el.nextElementSibling) el.nextElementSibling.after(el);
  else if (e.key === 'ArrowLeft' && cols[i - 1]) cols[i - 1].append(el);
  else if (e.key === 'ArrowRight' && cols[i + 1]) cols[i + 1].append(el);
  else return;
  salvarLayout(); el.querySelector('.grip').focus();
});

// ───────── arrastar blocos ─────────
quadro.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest('.grip'); if (!grip || e.button > 0) return;
  e.preventDefault();
  const el = grip.closest('.card'), r = el.getBoundingClientRect(), cols = [...quadro.children];
  const dx = e.clientX - r.left, dy = e.clientY - r.top;
  const ghost = el.cloneNode(true); ghost.classList.add('ghost'); ghost.style.cssText = `width:${r.width}px;left:${r.left}px;top:${r.top}px`; document.body.append(ghost);
  const ph = document.createElement('div'); ph.className = 'ph'; ph.style.height = r.height + 'px'; el.after(ph); el.hidden = true;
  let y = e.clientY, raf = 0;
  const rolarTela = () => { const h = innerHeight; if (y < 90) scrollBy(0, -14); else if (y > h - 90) scrollBy(0, 14); raf = requestAnimationFrame(rolarTela); };
  raf = requestAnimationFrame(rolarTela);
  const mover = (ev) => {
    y = ev.clientY; ghost.style.left = ev.clientX - dx + 'px'; ghost.style.top = ev.clientY - dy + 'px';
    const col = cols.reduce((m, c) => { const b = c.getBoundingClientRect(), d = ev.clientX < b.left ? b.left - ev.clientX : ev.clientX > b.right ? ev.clientX - b.right : 0; return d < m.d ? { c, d } : m; }, { c: cols[0], d: 1e9 }).c;
    cols.forEach((c) => c.classList.toggle('alvo', c === col));
    const irmaos = [...col.children].filter((k) => k !== ph && !k.hidden);
    const antes = irmaos.find((k) => { const b = k.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
    if (antes) { if (ph.nextSibling !== antes) col.insertBefore(ph, antes); } else if (ph.parentNode !== col || col.lastChild !== ph) col.append(ph);
  };
  const soltar = () => {
    cancelAnimationFrame(raf);
    document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', soltar); document.removeEventListener('pointercancel', soltar);
    ph.replaceWith(el); el.hidden = false; ghost.remove(); cols.forEach((c) => c.classList.remove('alvo')); salvarLayout();
  };
  document.addEventListener('pointermove', mover); document.addEventListener('pointerup', soltar); document.addEventListener('pointercancel', soltar);
});

// ───────── casca: abas, topo, menus ─────────
$('#abas').addEventListener('click', (e) => { const b = e.target.closest('[data-aba]'); if (!b) return; aba = b.dataset.aba; abas(); montar(); });
const FUNDOS = ['pergaminho', 'claro', 'envelhecido', 'rosado'];
const setFundo = (f) => { if (!FUNDOS.includes(f)) f = 'pergaminho'; document.body.dataset.fundo = f; localStorage.setItem(K.fundo, f); document.querySelectorAll('.fundos button').forEach((b) => b.classList.toggle('on', b.dataset.fundo === f)); };
document.querySelector('.fundos').addEventListener('click', (e) => { const b = e.target.closest('[data-fundo]'); if (b) setFundo(b.dataset.fundo); });
setFundo(localStorage.getItem(K.fundo));

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2400); }
const pop = (btn, el) => {
  btn.addEventListener('click', (e) => { e.stopPropagation(); const abre = el.hidden; fechar(); if (abre) { el.hidden = false; btn.setAttribute('aria-expanded', 'true'); } });
};
const fechar = () => { ['p-cores', 'p-mais'].forEach((i) => { $('#' + i).hidden = true; }); ['b-cores', 'b-mais'].forEach((i) => $('#' + i).setAttribute('aria-expanded', 'false')); };
pop($('#b-cores'), $('#p-cores')); pop($('#b-mais'), $('#p-mais'));
document.addEventListener('click', (e) => { if (!e.target.closest('.pop')) fechar(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });

$('#b-salvar').addEventListener('click', () => { clearTimeout(tSalva); gravar(); toast('Ficha salva'); });
$('#b-grimorio').addEventListener('click', () => toast('O Assistente da ficha continua o mesmo; fora deste protótipo.'));
document.querySelectorAll('[data-mi="x"]').forEach((b) => b.addEventListener('click', () => { fechar(); toast('Ação existente; fora deste protótipo.'); }));
$('#m-cheia').addEventListener('click', () => { fechar(); document.body.classList.toggle('cheia'); });
$('#m-reset').addEventListener('click', () => { fechar(); localStorage.removeItem(K.layout); montar(); toast('Layout da aba restaurado'); });
$('#m-auto').addEventListener('click', () => {
  const on = localStorage.getItem(K.auto) === 'off'; localStorage.setItem(K.auto, on ? 'on' : 'off');
  $('#m-auto-t').textContent = `Auto-save: ${on ? 'ligado' : 'desligado'}`; $('#m-auto').setAttribute('aria-pressed', on);
});
$('#m-auto-t').textContent = `Auto-save: ${localStorage.getItem(K.auto) === 'off' ? 'desligado' : 'ligado'}`;
$('#b-modo').addEventListener('click', () => {
  const livre = document.body.dataset.modo === 'regras'; document.body.dataset.modo = livre ? 'livre' : 'regras';
  const b = $('#b-modo'); b.setAttribute('aria-pressed', livre); b.querySelector('.material-symbols-outlined').textContent = livre ? 'lock_open' : 'lock'; b.querySelector('.modo-t').textContent = livre ? 'Livre' : 'Regras';
  b.title = livre ? 'Modo Livre: tudo editável' : 'Modo Regras: valores calculados ficam travados'; travar();
});
const compacta = (on) => { $('#sidebar').classList.toggle('compacta', on); localStorage.setItem(K.compacta, on ? '1' : '0'); $('#recolher span').textContent = on ? 'chevron_right' : 'chevron_left'; };
$('#recolher').addEventListener('click', () => compacta(!$('#sidebar').classList.contains('compacta')));
compacta(localStorage.getItem(K.compacta) === '1');

abas(); montar();
