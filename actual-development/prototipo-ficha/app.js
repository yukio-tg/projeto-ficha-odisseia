// Protótipo da nova ficha: cards arrastáveis entre colunas, layout salvo por aba, rolagem automática.
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- dados (os mesmos do personagem atual) ----------
const ATTR = [['FOR', 8, 'for', 'Força'], ['CON', 6, 'con', 'Constituição'], ['DES', 6, 'des', 'Destreza'], ['INT', 5, 'int', 'Inteligência'], ['SAB', 0, 'sab', 'Sabedoria'], ['CAR', 3, 'car', 'Carisma']];
const PERICIAS = {
  FOR: [['Lutar', 5], ['Trabalho', 0]], CON: [['Esforço', 2]],
  DES: [['Acrobacia', 0], ['Atirar', 0], ['Quietude', 0], ['Reflexos', 2]],
  INT: [['Cuidar', 0], ['Cultura', 0], ['Engenhosidade', 0], ['Perspicácia', 2]],
  SAB: [['Magia', 0], ['Poder', 2]], CAR: [['Ameaçar', 3], ['Convencer', 1], ['Mentir', 0]],
};
const DIE = [0, 4, 6, 8, 10, 12];
const COR_PODER = { 'Vermelho': '#b52418', 'Vermelho escuro': '#7a1a12', 'Azul': '#4a7cb5', 'Laranja': '#d4620a', 'Verde': '#3a8a5c', 'Roxo': '#8a4ab5' };
const ORIGEM = { classe: 'Poder de Classe', ramo: 'Poder de Ramo', habito: 'Hábito', geral: 'Poder Geral', heranca: 'Poder de Herança', aspecto: 'Aspecto' };
const NOMES_PODERES = ['A Arte da Distração', 'Extensão em Mana', 'Taumaturgia', 'Arte Marcial', 'Atributo Extra', 'Auto-Análise'];

// ---------- rolagem automática ----------
const hist = [];
function rolar(label, dados, bonus) {
  const rs = dados.map((s) => 1 + Math.floor(Math.random() * s));
  const total = rs.reduce((a, b) => a + b, 0) + bonus;
  const txt = dados.map((s, i) => `D${s} ${rs[i]}`).join(' + ') + (bonus ? ` + ${bonus}` : '') + ` = ${total}`;
  hist.unshift({ label, txt }); hist.length = Math.min(hist.length, 4);
  $('#historico').innerHTML = hist.map((h) => `<div><b>${esc(h.label)}</b> · ${esc(h.txt)}</div>`).join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-roll]'); if (!b) return;
  const [label, dados, bonus] = b.dataset.roll.split('|');
  rolar(label, dados.split(',').map(Number), Number(bonus));
});

// ---------- cards ----------
const card = (id, titulo, corpo, { cor, sub } = {}) => `
<article class="card" data-id="${id}" style="${cor ? `--cor:${cor}` : ''}">
  <div class="card-h">
    <button class="grip" aria-label="Arrastar ${esc(titulo)}" title="Arraste para reorganizar"><span class="material-symbols-outlined">drag_indicator</span></button>
    <div class="card-t">${esc(titulo)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    <button class="fold" aria-label="Recolher ou abrir" title="Recolher"><span class="material-symbols-outlined">expand_more</span></button>
  </div>
  <div class="card-b">${corpo}</div>
</article>`;

const radar = () => {
  const cx = 180, cy = 170, R = 120, pts = (f) => ATTR.map(([, v], i) => { const a = (-90 + 60 * i) * Math.PI / 180, r = f(v); return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  const ring = (k) => pts(() => R * k);
  const med = ATTR.map(([k, v, c], i) => { const a = (-90 + 60 * i) * Math.PI / 180, x = cx + 142 * Math.cos(a), y = cy + 142 * Math.sin(a);
    return `<g data-roll="Atributo ${k}|20|${v}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="27" fill="#1a0d02" stroke="var(--attr-${c})" stroke-width="3"/><text x="${x}" y="${y - 7}" text-anchor="middle" font-size="11" fill="var(--attr-${c})" font-family="Cinzel" font-weight="700">${k}</text><text x="${x}" y="${y + 17}" text-anchor="middle" font-size="22" fill="#f7ecd4" font-family="Cinzel" font-weight="600">${v}</text></g>`; }).join('');
  return `<svg class="radar" viewBox="0 0 360 345" role="img" aria-label="Radar de atributos">
  <defs><filter id="brilho"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <g fill="none" stroke="var(--leath4)" stroke-width="1"><polygon points="${ring(1)}"/><polygon points="${ring(.75)}"/><polygon points="${ring(.5)}"/><polygon points="${ring(.25)}"/></g>
  <polygon points="${pts((v) => R * v / 10)}" fill="rgba(232,184,74,.25)" stroke="var(--gold2)" stroke-width="2.5" filter="url(#brilho)"/>
  <polygon points="${pts(() => 24)}" fill="#1a0d02" stroke="var(--gold2)" stroke-width="2" filter="url(#brilho)"/>
  <text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="9" fill="var(--gold1)" font-family="Cinzel" letter-spacing="2">NÍVEL</text>
  <text x="${cx}" y="${cy + 20}" text-anchor="middle" font-size="20" fill="var(--gold3)" font-family="Cinzel" font-weight="700">17</text>${med}</svg>`;
};

const GERAL = [
  ['retrato', 0, () => card('retrato', 'Retrato do herói', `<div class="retrato"><div><img src="../image/terrivel.svg" alt=""><p>RETRATO DO HERÓI</p><button class="btn">Inserir URL da imagem</button></div></div>`)],
  ['identidade', 0, () => card('identidade', 'Identidade', `<h2 class="nome">Dalius wa Zakari</h2><p class="titulo">Rei de Solabranco</p>
    <div class="chips"><div class="chip"><b>CLASSE</b><span>Terrível</span></div><div class="chip"><b>RAMO</b><span>Poderoso</span></div><div class="chip"><b>HERANÇA</b><span>Sangue Real</span></div><div class="chip"><b>FORTUNA</b><span>Duque · A$ 300</span></div></div>
    <details class="mais"><summary>MAIS DETALHES</summary><dl><dt>Individualidade</dt><dd>Dança do Sol</dd><dt>Alinhamento</dt><dd>Nenhum</dd><dt>Vínculo</dt><dd>Nenhum</dd><dt>Tamanho</dt><dd>Médio</dd><dt>Inertidão-base</dt><dd>24</dd></dl></details>`)],
  ['pv', 1, () => card('pv', 'Pontos de vida', `<div class="barra pv">126<i>/</i>126</div>`, { cor: 'var(--blood2)' })],
  ['pm', 1, () => card('pm', 'Pontos de mana', `<div class="barra pm">73<i>/</i>73</div>`, { cor: 'var(--mana2)' })],
  ['defesa', 1, () => card('defesa', 'Defesa e movimento', `<div class="trio"><div class="num"><b>DEFESA</b><span>16</span></div><div class="num"><b>RED. DE DANO</b><span>0</span></div><div class="num"><b>DESLOCAMENTO</b><span>9<small> m</small></span></div></div>`)],
  ['atributos', 1, () => card('atributos', 'Atributos', radar(), { sub: 'Clique num atributo para rolar' })],
];

const PERICIAS_CARDS = ATTR.map(([k, v, c, nome], i) => [`per-${k}`, i % 3, () => card(`per-${k}`, nome, PERICIAS[k].map(([n, l]) => {
  const total = 'D20' + (l ? `+1D${DIE[l]}` : '') + (v ? `+${v}` : '');
  return `<div class="per"><span class="n">${n}</span><span class="pips">${[1, 2, 3, 4, 5].map((p) => `<i class="${p <= l ? 'on' : ''}"></i>`).join('')}</span>
    <button class="rolar" data-roll="${n}|${l ? `20,${DIE[l]}` : '20'}|${v}">${total}</button>
    <div class="pergaminho"><b>${n} · ${k}</b><i>[Descrição da perícia — texto do livro de regras]</i></div></div>`;
}).join('') + '', { cor: `var(--attr-${c})`, sub: `${k} ${v}` })]);

const IC = { op: 'M5 12h12M13 6l6 6-6 6', br: 'M12 3l-3 7 5 2-4 9', ca: 'M4 8h13l-4-4M20 16H7l4 4', bl: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z' };
const reacao = (ic, n, tags = []) => `<div class="reacao"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[ic]}"/></svg><div><b>${n}</b>${tags.map((t) => `<span class="tag">${t}</span>`).join('')}</div></div>`;
const gasto = {};
const acao = (nome, n) => `<div class="acao"><div class="pp">${Array.from({ length: n }, (_, i) => `<button data-gasto="${nome}${i}" aria-label="${nome} ${i + 1}" class="${gasto[nome + i] ? 'gasto' : ''}"></button>`).join('')}</div><b>${nome}</b></div>`;
const COMBATE = [
  ['acoes', 0, () => card('acoes', 'Ações por rodada', `<div class="acoes">${acao('PROTAGONISTAS', 1)}${acao('COESÃO', 2)}${acao('REAÇÕES', 2)}</div>`, { sub: 'Toque num marcador para gastar' })],
  ['ataques', 0, () => card('ataques', 'Ataques', `<div class="ataque"><span class="nm">Porrada</span>
    <button class="dado" data-roll="Porrada · acerto|20,12|8"><b>ACERTO</b><span>D20+1D12+8</span></button><button class="dado" data-roll="Porrada · dano|4|8"><b>DANO</b><span>1D4+8</span></button><div class="dado"><b>CRÍTICO</b><span>20 / ×1.5</span></div></div>
    <p style="margin:14px 0 0"><button class="btn"><span class="material-symbols-outlined">add</span> Ataque</button></p>`, { cor: 'var(--blood2)' })],
  ['bonus', 0, () => card('bonus', 'Bônus e ônus', `<div class="vazio">Nada registrado</div><button class="btn"><span class="material-symbols-outlined">add</span> Bônus / ônus</button>`)],
  ['reacoes', 1, () => card('reacoes', 'Reações complexas', `<div class="reacoes">${reacao('op', 'Ataque de Oportunidade', ['BÁSICO'])}${reacao('br', 'Brecha', ['BRECHA/ATAQUE'])}${reacao('ca', 'Contra-atacar')}${reacao('bl', 'Bloquear', ['RD', 'CON×2', 'DADO ESFORÇO'])}</div>
    <p style="margin:14px 0 0"><button class="btn"><span class="material-symbols-outlined">add</span> Reação</button></p>`)],
  ['condicoes', 1, () => card('condicoes', 'Condições', `<div class="vazio">Nenhuma condição ativa</div><button class="btn"><span class="material-symbols-outlined">add</span> Condição</button>`)],
];

let poderes = [];
const habilidades = () => poderes.map((p, i) => [`pod-${i}`, i % 2, () => card(`pod-${i}`, p.nome,
  `<p class="poder-d">${esc(p.descricao)}</p>`, { cor: COR_PODER[p.cor] || 'var(--gold1)', sub: `(${ORIGEM[p.origem] || p.origem})${p.otherCosts ? ' · ' + p.otherCosts : ''}` })]);

const TABS = {
  geral: ['Geral', 2, () => GERAL], pericias: ['Perícias', 3, () => PERICIAS_CARDS], combate: ['Combate', 2, () => COMBATE],
  habilidades: ['Habilidades', 2, () => habilidades()],
};

// ---------- quadro + arrastar ----------
const chave = (t) => `odisseia.proto.layout.${t}`;
let aba = 'geral';

function montar() {
  const [, ncols, fn] = TABS[aba];
  const defs = fn();
  const quadro = $('#quadro');
  quadro.style.setProperty('--cols', ncols);
  quadro.innerHTML = Array.from({ length: ncols }, () => '<div class="col"></div>').join('');
  const cols = [...quadro.children];
  const salvo = JSON.parse(localStorage.getItem(chave(aba)) || 'null');
  const html = Object.fromEntries(defs.map(([id, , f]) => [id, f()]));
  const colDe = Object.fromEntries(defs.map(([id, c]) => [id, c]));
  const ordem = salvo && Array.isArray(salvo) && salvo.length === ncols ? salvo : cols.map((_, i) => defs.filter(([, c]) => c === i).map(([id]) => id));
  const usados = new Set();
  ordem.forEach((ids, i) => ids.forEach((id) => { if (html[id]) { cols[i].insertAdjacentHTML('beforeend', html[id]); usados.add(id); } }));
  defs.forEach(([id]) => { if (!usados.has(id)) cols[colDe[id] ?? 0].insertAdjacentHTML('beforeend', html[id]); });
}
const salvar = () => localStorage.setItem(chave(aba), JSON.stringify([...$('#quadro').children].map((c) => [...c.children].map((k) => k.dataset.id))));

$('#quadro').addEventListener('click', (e) => {
  const f = e.target.closest('.fold'); if (f) { f.closest('.card').classList.toggle('fechado'); return; }
  const g = e.target.closest('[data-gasto]'); if (g) { g.classList.toggle('gasto'); gasto[g.dataset.gasto] = g.classList.contains('gasto'); }
});

$('#quadro').addEventListener('pointerdown', (e) => {
  const grip = e.target.closest('.grip'); if (!grip || e.button > 0) return;
  e.preventDefault();
  const el = grip.closest('.card'), r = el.getBoundingClientRect(), cols = [...$('#quadro').children];
  const dx = e.clientX - r.left, dy = e.clientY - r.top;
  const ghost = el.cloneNode(true); ghost.classList.add('ghost'); ghost.style.cssText = `width:${r.width}px;left:${r.left}px;top:${r.top}px`; document.body.append(ghost);
  const ph = document.createElement('div'); ph.className = 'ph'; ph.style.height = r.height + 'px'; el.after(ph); el.hidden = true;
  const mover = (ev) => {
    ghost.style.left = ev.clientX - dx + 'px'; ghost.style.top = ev.clientY - dy + 'px';
    const col = cols.reduce((m, c) => { const b = c.getBoundingClientRect(), d = ev.clientX < b.left ? b.left - ev.clientX : ev.clientX > b.right ? ev.clientX - b.right : 0; return d < m.d ? { c, d } : m; }, { c: cols[0], d: 1e9 }).c;
    cols.forEach((c) => c.classList.toggle('alvo', c === col));
    const irmaos = [...col.children].filter((k) => k !== ph && !k.hidden);
    const antes = irmaos.find((k) => { const b = k.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
    if (antes) { if (ph.nextSibling !== antes) col.insertBefore(ph, antes); } else if (ph.parentNode !== col || col.lastChild !== ph) col.append(ph);
  };
  const soltar = () => {
    document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', soltar); document.removeEventListener('pointercancel', soltar);
    ph.replaceWith(el); el.hidden = false; ghost.remove(); cols.forEach((c) => c.classList.remove('alvo')); salvar();
  };
  document.addEventListener('pointermove', mover); document.addEventListener('pointerup', soltar); document.addEventListener('pointercancel', soltar);
});

// ---------- abas, fundo, layout padrão ----------
const ABAS_VISIVEIS = Object.entries(TABS).map(([k, v]) => [k, v[0]]).concat([['magias', 'Magias'], ['inventario', 'Inventário'], ['anotacoes', 'Anotações']]);
function abas() {
  $('#abas').innerHTML = ABAS_VISIVEIS.map(([k, n]) => `<button data-aba="${k}" class="${k === aba ? 'on' : ''}">${n}</button>`).join('');
}
$('#abas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-aba]'); if (!b) return;
  aba = b.dataset.aba; abas();
  if (TABS[aba]) montar(); else { $('#quadro').style.setProperty('--cols', 1); $('#quadro').innerHTML = '<div class="vazio">Esta aba ainda não foi redesenhada no protótipo.</div>'; }
});
const setFundo = (f) => { document.body.dataset.fundo = f; localStorage.setItem('odisseia.proto.fundo', f); };
document.querySelector('.fundos').addEventListener('click', (e) => { const b = e.target.closest('[data-fundo]'); if (b) setFundo(b.dataset.fundo); });
$('#reset').addEventListener('click', () => { if (TABS[aba]) { localStorage.removeItem(chave(aba)); montar(); } });
setFundo(localStorage.getItem('odisseia.proto.fundo') || 'couro');

(async () => {
  try {
    const todos = await (await fetch('../ficha/data/poderes.json')).json();
    poderes = NOMES_PODERES.map((n) => todos.find((p) => p.nome.toLowerCase() === n.toLowerCase())).filter(Boolean);
  } catch { poderes = []; }
  abas(); montar();
})();
