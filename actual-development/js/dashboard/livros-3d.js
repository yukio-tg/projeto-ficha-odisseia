// livros-3d.js — cada ficha é um livro 3D (three.js, global THREE) que flutua.
// A capa traz o resumo do personagem nas 3 cores do tema da ficha:
// Fundo = couro, Detalhes = ouro, Pergaminho = páginas.
// Abrir: a capa abre, as folhas passam, a câmera mergulha na página, tela de carregamento, ficha.
// O HTML do carrossel fica por cima e só guarda a área de clique e os botões.

import { esc } from './carrossel.js';

/* global THREE */

const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const romano = (n) => ROMANOS[n] || String(n);
const pct = (a, m) => (m > 0 ? Math.max(0, Math.min(100, Math.round((a / m) * 100))) : 0);
function iniciais(nome) {
  const p = String(nome || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length || nome === 'Sem nome') return '?';
  return (p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase();
}
const extras = (r) => [['Alinhamento', r.alin], ['Herança', r.heranca], ['Besta', r.besta]].filter((d) => d[1]);

/* ── Cores ── */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
const mistura = (a, b, t) => hex(rgb(a).map((x, i) => x + (rgb(b)[i] - x) * t));
const luz = (h) => { const [r, g, b] = rgb(h).map((x) => x / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function paleta([F, M, P]) {
  const escuro = luz(P) < 0.3;
  return { F, M, P, Fe: mistura(F, '#000000', 0.45), Fc: mistura(F, '#ffffff', 0.12), Mc: mistura(M, '#ffffff', 0.35), Me: mistura(M, '#000000', 0.4),
    P2: mistura(P, escuro ? '#ffffff' : '#000000', 0.1), tinta: escuro ? mistura(M, '#ffffff', 0.25) : mistura(F, '#000000', 0.2), escuro };
}
/** Cores da tela de carregamento (a ficha usa as mesmas, via sessionStorage). */
export function coresDaCarga(pal) {
  return { p: pal.P, p2: pal.P2, m: pal.escuro ? pal.M : pal.Me, tinta: pal.tinta };
}

/* ── HTML por cima do livro ── */
export const molde = {
  card(r) {
    const sec = r.compartilhada
      ? '<button class="lv-sec" type="button" data-act="remover" title="Remover do meu dashboard">Remover</button>'
      : '<button class="lv-sec" type="button" data-act="renomear" title="Editar nome"><span aria-hidden="true">✎</span> <span class="lv-txt">Renomear</span></button><button class="lv-sec lv-sec--perigo" type="button" data-act="excluir">Excluir</button>';
    const dono = r.compartilhada ? `<p class="lv-dono">👤 ${esc(r.dono)} · ${r.perm === 'edit' ? '✏ edição' : '👁 leitura'}</p>` : '';
    return `<div class="lv-card">${dono}<div class="lv-hit" data-act="abrir3d" aria-hidden="true"><span class="ficha-nome sr-only">${esc(r.nome)}</span></div>
      <div class="lv-acoes"><button class="lv-abrir" type="button" data-act="abrir3d">Abrir</button>${sec}</div></div>`;
  },
  cardNova() {
    return `<div class="lv-card"><div class="lv-hit" data-act="nova" aria-hidden="true"></div>
      <div class="lv-acoes"><button class="lv-abrir" type="button" data-act="nova">Criar ficha</button></div></div>`;
  },
};

/** Fundo: runas do Grimório subindo e o círculo de invocação dourado girando devagar. */
export function fundo() {
  // O texto ocupa a volta inteira: textLength estica o espaço entre as runas até fechar o círculo.
  const circulo = (r, texto, t, sufixo = '') => {
    const volta = (2 * Math.PI * r).toFixed(1);
    return `<defs><path id="rc${r}${sufixo}" d="M 500 500 m -${r} 0 a ${r} ${r} 0 1 1 ${2 * r} 0 a ${r} ${r} 0 1 1 -${2 * r} 0"/></defs><text font-size="${t}" textLength="${volta}" lengthAdjust="spacing"><textPath href="#rc${r}${sufixo}" textLength="${volta}" lengthAdjust="spacing">${texto}</textPath></text>`;
  };
  const RUNAS = 'KPMNAKPMNAKPMNAKPMNA';
  const letras = 'KPMNA';
  let html = '';
  for (let k = 0; k < 22; k++) html += `<span class="tm-flutua" style="left:${(k * 4.5 + (k % 3) * 1.3).toFixed(1)}%;--t:${18 + (k * 7) % 22}px;--d:${22 + (k * 5) % 18}s;--a:-${(k * 3.1).toFixed(1)}s">${letras[k % 5]}</span>`;
  const linhas = (sufixo) => `
    <circle cx="500" cy="500" r="470" stroke-width="1.6"/><circle class="luz" cx="500" cy="500" r="478" stroke-width=".8"/><circle cx="500" cy="500" r="404" stroke-width="1"/>
    <circle cx="500" cy="500" r="330" stroke-width="1" stroke-dasharray="3 9"/>
    ${circulo(437, RUNAS.repeat(4), 30, sufixo)}${circulo(366, RUNAS.repeat(4), 26, sufixo)}
    <rect x="215" y="215" width="570" height="570" stroke-width="1.2"/><rect x="215" y="215" width="570" height="570" stroke-width="1.2" transform="rotate(45 500 500)"/>`;
  // Duas cópias das mesmas linhas: a de cima é a roda; a de baixo, borrada, é o brilho que pulsa sobre elas.
  html += `<div class="tm-roda"><div class="tm-roda-giro">
    <svg class="tm-sigilo-luz" viewBox="0 0 1000 1000" aria-hidden="true">${linhas('b')}</svg>
    <svg class="tm-sigilo" viewBox="0 0 1000 1000" aria-hidden="true">${linhas('')}</svg>
  </div></div>`;
  const el = document.createElement('div');
  el.className = 'tm-fundo';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = html;
  document.body.prepend(el);
}

/**
 * A roda de feitiço gira como um leme: só quando o livro muda, para o lado da passagem.
 * Um giro só, que acelera e trava seco no fim (um "clunk"), como a roda do Mahoraga.
 */
const GIRO_POR_LIVRO = 45, DURACAO_GIRO = 520;
let anguloRoda = 0, animacaoRoda = null;
function anguloAtual(el) {
  const m = new DOMMatrix(getComputedStyle(el).transform);
  const visto = Math.atan2(m.b, m.a) * 180 / Math.PI;
  // o que se vê vale até 180°; acha a volta certa perto do último alvo
  return visto + Math.round((anguloRoda - visto) / 360) * 360;
}
export function girarRoda(passos) {
  if (!passos || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const roda = document.querySelector('.tm-roda-giro');
  if (!roda) return;
  const de = animacaoRoda ? anguloAtual(roda) : anguloRoda;
  animacaoRoda?.cancel();
  anguloRoda += passos * GIRO_POR_LIVRO;
  const para = anguloRoda, lado = Math.sign(passos);
  roda.style.transform = `rotate(${para}deg)`;
  animacaoRoda = roda.animate([
    { offset: 0, transform: `rotate(${de}deg)`, easing: 'cubic-bezier(.55, 0, .95, .7)' }, // acelera até o fim
    { offset: 0.9, transform: `rotate(${para + lado * 1.2}deg)`, easing: 'linear' },        // passa um fio e
    { offset: 1, transform: `rotate(${para}deg)` },                                          // trava
  ], { duration: DURACAO_GIRO * Math.min(2, Math.abs(passos) ** 0.5) });
  animacaoRoda.onfinish = () => { animacaoRoda = null; };
}

/* ══════════════════ Capa, lombada e páginas (canvas 2D → textura) ══════════════════ */
const CW = 1024, CH = 1434;
const ICONE_PADRAO = '/image/conceitos.svg';
const corAttr = (k) => getComputedStyle(document.documentElement).getPropertyValue('--attr-' + k.toLowerCase()).trim() || '#c4892a';
function tela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

const iconeCache = new Map();
function icone(url) {
  if (!url) return Promise.resolve(null);
  if (!iconeCache.has(url)) iconeCache.set(url, new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = url; }));
  return iconeCache.get(url);
}
function pintarIcone(ctx, im, cor, x, y, s, alfa) {
  if (!im) return;
  const t = tela(s, s), c = t.getContext('2d');
  c.drawImage(im, 0, 0, s, s); c.globalCompositeOperation = 'source-in'; c.fillStyle = cor; c.fillRect(0, 0, s, s);
  ctx.save(); ctx.globalAlpha = alfa ?? 1; ctx.drawImage(t, x - s / 2, y - s / 2); ctx.restore();
}
/** Retrato só entra se o servidor da imagem permitir (CORS); senão fica o monograma. */
function foto(url) {
  if (!url) return Promise.resolve(null);
  return new Promise((ok) => {
    const f = new Image(); f.crossOrigin = 'anonymous';
    const fim = setTimeout(() => ok(null), 5000);
    f.onload = () => { clearTimeout(fim); ok(f); }; f.onerror = () => { clearTimeout(fim); ok(null); };
    f.src = url;
  });
}

function couro(ctx, w, h, pal, semente) {
  ctx.fillStyle = pal.F; ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * 0.45, h * 0.38, 40, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, pal.Fc); g.addColorStop(0.55, pal.F); g.addColorStop(1, pal.Fe);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  let s = semente || 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < w * h / 90; k++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.035)';
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 1 + rnd() * 2.5);
  }
  for (let k = 0; k < 60; k++) { // vincos do couro
    ctx.strokeStyle = 'rgba(0,0,0,.07)'; ctx.lineWidth = 1 + rnd() * 2; ctx.beginPath();
    const x = rnd() * w, y = rnd() * h; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + rnd() * 80 - 40, y + rnd() * 80 - 40, x + rnd() * 140 - 70, y + rnd() * 140 - 70); ctx.stroke();
  }
}

/** Duas telas: a cor e o "brilho" (rugosidade). O ouro fica liso e brilha com a luz. */
function camadas(w, h) {
  const cor = tela(w, h), rug = tela(w, h);
  const a = cor.getContext('2d'), b = rug.getContext('2d');
  b.fillStyle = '#d4d4d4'; b.fillRect(0, 0, w, h);
  const ouro = (fn) => { fn(a, true); b.save(); fn(b, false); b.restore(); };
  return { cor, rug, a, b, ouro };
}
const fonte = (ctx, peso, px, fam) => { ctx.font = `${peso} ${px}px ${fam || "'Cinzel', serif"}`; };
function textoCabe(ctx, txt, max, peso, px, fam, min) {
  let t = px; fonte(ctx, peso, t, fam);
  while (ctx.measureText(txt).width > max && t > (min || 20)) { t -= 2; fonte(ctx, peso, t, fam); }
  return t;
}
function espaco(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; }
function losango(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }

function moldura(L, pal, tracejada) {
  L.ouro((c, real) => {
    c.strokeStyle = real ? pal.M : '#3a3a3a'; c.fillStyle = real ? pal.M : '#3a3a3a';
    if (tracejada) c.setLineDash([18, 14]);
    c.lineWidth = 7; c.strokeRect(44, 44, CW - 88, CH - 88);
    c.setLineDash([]);
    c.lineWidth = 2; c.strokeRect(66, 66, CW - 132, CH - 132);
    [[66, 66], [CW - 66, 66], [66, CH - 66], [CW - 66, CH - 66]].forEach(([x, y]) => { losango(c, x, y, 20); c.fill(); });
    [[CW / 2, 44], [CW / 2, CH - 44]].forEach(([x, y]) => { losango(c, x, y, 14); c.fill(); });
  });
  L.a.strokeStyle = 'rgba(0,0,0,.35)'; L.a.lineWidth = 2; L.a.strokeRect(49, 49, CW - 98, CH - 98);
}

function ornamento(L, pal, y, larg) {
  L.ouro((c, real) => {
    c.strokeStyle = c.fillStyle = real ? pal.M : '#3a3a3a'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(CW / 2 - larg, y); c.lineTo(CW / 2 - 22, y); c.moveTo(CW / 2 + 22, y); c.lineTo(CW / 2 + larg, y); c.stroke();
    losango(c, CW / 2, y, 11); c.fill();
    [-larg, larg].forEach((d) => { c.beginPath(); c.arc(CW / 2 + d, y, 4, 0, 7); c.fill(); });
  });
}

function textoOuro(L, pal, txt, x, y, peso, px, fam, opts) {
  const o = opts || {};
  L.ouro((c, real) => {
    fonte(c, peso, px, fam); espaco(c, o.esp || 0); c.textAlign = o.al || 'center'; c.textBaseline = 'alphabetic';
    if (real) {
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText(txt, x + 2, y + 3);
      const g = c.createLinearGradient(0, y - px, 0, y);
      g.addColorStop(0, pal.Mc); g.addColorStop(0.55, o.cor || pal.M); g.addColorStop(1, pal.Me);
      c.fillStyle = g; c.fillText(txt, x, y);
    } else { c.fillStyle = '#383838'; c.fillText(txt, x, y); }
    espaco(c, 0);
  });
}

async function capa(r, pal) {
  const L = camadas(CW, CH);
  const { a } = L;
  couro(a, CW, CH, pal, [...String(r.id)].reduce((s, ch) => s + ch.charCodeAt(0), 0) * 977 + 1);
  moldura(L, pal);
  const [im, retrato] = await Promise.all([icone(r.icone || ICONE_PADRAO), foto(r.retrato)]);

  textoOuro(L, pal, 'NÍVEL', CW / 2, 128, 600, 22, null, { esp: 10 });
  textoOuro(L, pal, romano(r.nivel), CW / 2, 196, 700, 62, "'Cinzel Decorative', serif");

  // medalhão: retrato ou monograma
  const my = 365, mr = 128;
  a.save(); a.beginPath(); a.arc(CW / 2, my, mr, 0, 7); a.clip();
  const gm = a.createRadialGradient(CW / 2, my - 40, 10, CW / 2, my, mr);
  gm.addColorStop(0, pal.Fc); gm.addColorStop(1, pal.Fe); a.fillStyle = gm; a.fillRect(CW / 2 - mr, my - mr, mr * 2, mr * 2);
  if (retrato) { const s = Math.max(mr * 2 / retrato.width, mr * 2 / retrato.height); a.drawImage(retrato, CW / 2 - retrato.width * s / 2, my - retrato.height * s / 2, retrato.width * s, retrato.height * s); }
  else pintarIcone(a, im, pal.M, CW / 2, my, 190, 0.16);
  a.restore();
  L.ouro((c, real) => { c.strokeStyle = real ? pal.M : '#3a3a3a'; c.lineWidth = 7; c.beginPath(); c.arc(CW / 2, my, mr, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(CW / 2, my, mr + 16, 0, 7); c.stroke(); });
  if (!retrato) textoOuro(L, pal, iniciais(r.nome), CW / 2, my + 42, 700, 118, "'Cinzel Decorative', serif");

  const nome = r.nome.toUpperCase(); // tudo em maiúsculas, como a classe e a lombada
  const pxNome = textoCabe(a, nome, 800, 700, 70, "'Cinzel Decorative', serif", 36);
  textoOuro(L, pal, nome, CW / 2, 590, 700, pxNome, "'Cinzel Decorative', serif");
  if (r.titulo) { a.fillStyle = pal.M; a.globalAlpha = 0.85; textoCabe(a, r.titulo, 800, 'italic 400', 30, 'Georgia, serif', 18); a.textAlign = 'center'; a.fillText(r.titulo, CW / 2, 636); a.globalAlpha = 1; }
  ornamento(L, pal, 676, 230);

  // classe em destaque, ramo e extras
  if (r.vazia) textoOuro(L, pal, 'Sem classe', CW / 2, 762, 400, 42);
  else {
    const txt = r.classe.toUpperCase();
    const pxC = textoCabe(a, txt, 800, 700, 82, "'Cinzel Decorative', serif", 40);
    a.save(); a.shadowColor = pal.M; a.shadowBlur = 26; fonte(a, 700, pxC, "'Cinzel Decorative', serif"); a.textAlign = 'center'; a.globalAlpha = 0.5; a.fillStyle = pal.M; a.fillText(txt, CW / 2, 768); a.restore();
    textoOuro(L, pal, txt, CW / 2, 768, 700, pxC, "'Cinzel Decorative', serif", { cor: pal.Mc });
  }
  const ramo = [r.ramo, r.indiv].filter(Boolean).join('  ◆  ').toUpperCase();
  if (ramo) { a.fillStyle = pal.Mc; espaco(a, 7); textoCabe(a, ramo, 820, 600, 28, null, 16); a.textAlign = 'center'; a.fillText(ramo, CW / 2, 822); espaco(a, 0); }
  const ex = extras(r);
  if (ex.length) {
    const partes = ex.map(([k, v]) => [k.toUpperCase() + '  ', v]);
    let escala = 1, wk, wv, total;
    const sep = 44;
    const medir = () => {
      fonte(a, 600, 19 * escala); espaco(a, 4); wk = partes.map((p) => a.measureText(p[0]).width); espaco(a, 0);
      fonte(a, 400, 26 * escala, 'Georgia, serif'); wv = partes.map((p) => a.measureText(p[1]).width);
      total = wk.reduce((s, x) => s + x, 0) + wv.reduce((s, x) => s + x, 0) + sep * (partes.length - 1);
    };
    medir(); while (total > 840 && escala > 0.6) { escala -= 0.05; medir(); }
    let x = CW / 2 - total / 2; a.textAlign = 'left';
    partes.forEach((p, k) => {
      fonte(a, 600, 19 * escala); espaco(a, 4); a.fillStyle = pal.M; a.globalAlpha = 0.8; a.fillText(p[0], x, 872); espaco(a, 0); x += wk[k];
      fonte(a, 400, 26 * escala, 'Georgia, serif'); a.globalAlpha = 1; a.fillStyle = mistura(pal.Mc, '#ffffff', 0.3); a.fillText(p[1], x, 872); x += wv[k];
      if (k < partes.length - 1) { a.fillStyle = pal.M; a.fillText('·', x + sep / 2 - 4, 872); x += sep; }
    });
  }

  // barras de Vida, Mana e Fé
  const barras = [['VIDA', r.atuais.pv, r.stats.pv, ['#6e120b', '#d0402f']], ['MANA', r.atuais.pm, r.stats.pm, ['#16106e', '#4a6be0']]];
  if (r.mostraFe) barras.push(['FÉ', r.atuais.fe, r.stats.fe, ['#43074c', '#a92cb8']]);
  let by = barras.length > 2 ? 916 : 936;
  const bx = 150, bw = CW - 300, bh = 38;
  barras.forEach(([nome, at, max, [c0, c1]]) => {
    a.fillStyle = 'rgba(0,0,0,.5)'; a.fillRect(bx, by, bw, bh);
    const p = pct(at, max) / 100;
    const g = a.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, c0); g.addColorStop(1, c1);
    a.fillStyle = g; a.fillRect(bx, by, bw * p, bh);
    const brilho = a.createLinearGradient(0, by, 0, by + bh); brilho.addColorStop(0, 'rgba(255,255,255,.28)'); brilho.addColorStop(0.5, 'rgba(255,255,255,0)'); brilho.addColorStop(1, 'rgba(0,0,0,.25)');
    a.fillStyle = brilho; a.fillRect(bx, by, bw * p, bh);
    L.ouro((c, real) => { c.strokeStyle = real ? pal.M : '#444'; c.lineWidth = 2.5; c.strokeRect(bx, by, bw, bh); });
    a.fillStyle = '#fff'; a.shadowColor = 'rgba(0,0,0,.8)'; a.shadowBlur = 4;
    fonte(a, 700, 21); espaco(a, 5); a.textAlign = 'left'; a.fillText(nome, bx + 14, by + 27); espaco(a, 0);
    fonte(a, 700, 25); a.textAlign = 'right'; a.fillText(`${at} / ${max}`, bx + bw - 14, by + 28); a.shadowBlur = 0;
    by += bh + 14;
  });

  // Def, RD, Desl
  const fixos = [['DEF', r.stats.def], ['RD', r.stats.rd], ['DESL', r.stats.desl]];
  by += 30;
  const wf = fixos.map(([k, v]) => { fonte(a, 600, 20); espaco(a, 5); const w1 = a.measureText(k + ' ').width; espaco(a, 0); fonte(a, 700, 32); return w1 + a.measureText(String(v)).width; });
  let fx = CW / 2 - (wf.reduce((s, x) => s + x, 0) + 70 * 2) / 2; a.textAlign = 'left';
  fixos.forEach(([k, v], i) => {
    fonte(a, 600, 20); espaco(a, 5); a.fillStyle = pal.M; a.fillText(k + ' ', fx, by); const w1 = a.measureText(k + ' ').width; espaco(a, 0);
    textoOuro(L, pal, String(v), fx + w1, by + 2, 700, 32, null, { al: 'left', cor: pal.Mc });
    fx += wf[i] + 70;
  });

  // atributos em losangos
  const ay = by + 92, passo = 124, x0 = CW / 2 - passo * 2.5;
  r.attrs.forEach((at, k) => {
    const x = x0 + k * passo, cor = corAttr(at.k);
    a.fillStyle = pal.Fe; losango(a, x, ay, 46); a.fill();
    a.strokeStyle = cor; a.lineWidth = 5; losango(a, x, ay, 46); a.stroke();
    L.b.fillStyle = '#555'; losango(L.b, x, ay, 50); L.b.fill();
    a.fillStyle = mistura(pal.Mc, '#ffffff', 0.4); fonte(a, 700, 40); a.textAlign = 'center'; a.fillText(String(at.v), x, ay + 14);
    a.fillStyle = cor; fonte(a, 700, 20); espaco(a, 3); a.fillText(at.k, x + 2, ay + 80); espaco(a, 0);
  });

  // compartilhada: faixa com dono e permissão
  if (r.compartilhada) {
    const fy = CH - 150;
    L.ouro((c, real) => {
      c.fillStyle = real ? pal.M : '#3a3a3a';
      c.beginPath(); c.moveTo(130, fy); c.lineTo(CW - 130, fy); c.lineTo(CW - 160, fy + 28); c.lineTo(CW - 130, fy + 56); c.lineTo(130, fy + 56); c.lineTo(160, fy + 28); c.closePath(); c.fill();
    });
    const txt = `COMPARTILHADA · ${r.dono} · ${r.perm === 'edit' ? 'EDIÇÃO' : 'LEITURA'}`;
    a.fillStyle = pal.Fe; espaco(a, 4); textoCabe(a, txt, 640, 700, 20, null, 12); a.textAlign = 'center';
    a.fillText(txt, CW / 2, fy + 35); espaco(a, 0);
  }
  return L;
}

async function capaNova(pal) {
  const L = camadas(CW, CH);
  couro(L.a, CW, CH, pal, 4242);
  moldura(L, pal, true);
  textoOuro(L, pal, '+', CW / 2, 740, 400, 360, "'Cinzel', serif");
  textoOuro(L, pal, 'NOVA FICHA', CW / 2, 900, 700, 76, "'Cinzel Decorative', serif");
  ornamento(L, pal, 950, 200);
  L.a.fillStyle = pal.M; fonte(L.a, 'italic 400', 32, 'Georgia, serif'); L.a.textAlign = 'center';
  L.a.fillText('Um novo herói para escrever', CW / 2, 1010);
  return L;
}

async function lombada(r, pal) {
  const w = 256, L = camadas(w, CH);
  couro(L.a, w, CH, pal, 99);
  const sombra = L.a.createLinearGradient(0, 0, w, 0); sombra.addColorStop(0, 'rgba(0,0,0,.45)'); sombra.addColorStop(0.5, 'rgba(255,255,255,.06)'); sombra.addColorStop(1, 'rgba(0,0,0,.45)');
  L.a.fillStyle = sombra; L.a.fillRect(0, 0, w, CH);
  L.ouro((c, real) => { c.fillStyle = real ? pal.M : '#3a3a3a'; [120, 170, CH - 170, CH - 120].forEach((y) => c.fillRect(0, y, w, 9)); });
  const nome = r ? r.nome.toUpperCase() : 'NOVA FICHA';
  const px = textoCabe(L.a, nome, CH - 460, 700, 64, "'Cinzel Decorative', serif", 30);
  L.ouro((c, real) => { c.save(); c.translate(w / 2 + 22, CH / 2); c.rotate(Math.PI / 2); fonte(c, 700, px, "'Cinzel Decorative', serif"); c.textAlign = 'center'; c.fillStyle = real ? pal.M : '#383838'; c.fillText(nome, 0, 0); c.restore(); });
  if (r) textoOuro(L, pal, romano(r.nivel), w / 2, 92, 700, 44, "'Cinzel Decorative', serif");
  return L;
}

function folha(pal, linhas, titulo, im) {
  const w = 768, h = 1076, c = tela(w, h), a = c.getContext('2d');
  a.fillStyle = pal.P; a.fillRect(0, 0, w, h);
  const g = a.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * 0.85); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(1, pal.escuro ? 'rgba(0,0,0,.35)' : 'rgba(110,80,30,.22)');
  a.fillStyle = g; a.fillRect(0, 0, w, h);
  for (let k = 0; k < 2500; k++) { a.fillStyle = pal.escuro ? 'rgba(255,255,255,.025)' : 'rgba(90,60,20,.04)'; a.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  a.strokeStyle = pal.tinta; a.globalAlpha = 0.18; a.lineWidth = 2; a.strokeRect(46, 46, w - 92, h - 92); a.globalAlpha = 1;
  if (linhas) { // "escrita": riscos finos como linhas de texto
    a.fillStyle = pal.tinta; a.globalAlpha = 0.26;
    for (let y = 120; y < h - 110; y += 30) { let x = 90; while (x < w - 120) { const t = 20 + Math.random() * 70; a.fillRect(x, y, Math.min(t, w - 90 - x), 3); x += t + 12; } if (Math.random() < 0.12) y += 30; }
    a.globalAlpha = 1;
  }
  if (titulo) {
    pintarIcone(a, im, pal.tinta, w / 2, h * 0.36, 260, 0.22);
    a.fillStyle = pal.tinta; a.textAlign = 'center';
    fonte(a, 600, 26); espaco(a, 10); a.fillText('FICHA DE', w / 2, h * 0.56); espaco(a, 0);
    titulo = titulo.toUpperCase();
    const px = textoCabe(a, titulo, w - 160, 700, 62, "'Cinzel Decorative', serif", 30); a.fillText(titulo, w / 2, h * 0.56 + px + 18);
    a.globalAlpha = 0.5; a.fillRect(w / 2 - 120, h * 0.56 + px + 52, 240, 2); a.globalAlpha = 1;
  }
  return c;
}

function bordaPaginas(pal) {
  const c = tela(64, 512), a = c.getContext('2d');
  a.fillStyle = pal.P2; a.fillRect(0, 0, 64, 512);
  for (let x = 0; x < 64; x += 3) { a.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.12)'; a.fillRect(x, 0, 1, 512); }
  return c;
}

function guarda(pal, im) {
  const c = tela(512, 716), a = c.getContext('2d');
  a.fillStyle = pal.Fe; a.fillRect(0, 0, 512, 716);
  a.strokeStyle = pal.M; a.globalAlpha = 0.18; a.lineWidth = 1.5;
  for (let y = -20; y < 760; y += 46) for (let x = (y / 46) % 2 ? 23 : 0; x < 540; x += 46) { losango(a, x, y, 12); a.stroke(); }
  a.globalAlpha = 1; pintarIcone(a, im, pal.M, 256, 358, 170, 0.35);
  return c;
}

/* ══════════════════ Cena three.js ══════════════════ */
const W = 1.5, H = 2.1, T = 0.04, MIOLO = 0.24, NP = 8, ESP = 2.7, FOV = 32;
const ZC = 0.15; // dobradiça da capa (z)
const CLASSICO = ['#4a2a12', '#d2a24a', '#efe2c0'];
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const fase = (t, a, b) => clamp01((t - a) / (b - a));
const DICAS = ['Desenrolando o pergaminho…', 'Afiando as armas…', 'Contando moedas e poções…', 'Despertando os poderes…'];

/**
 * Liga os livros ao carrossel.
 * dados(id) devolve o resumo da ficha; aoEntrar(id, carga) é chamado quando a página cobre a tela.
 */
export function iniciarLivros(raiz, { dados, aoEntrar }) {
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas'); canvas.className = 'lv-canvas';
  raiz.prepend(canvas);
  let R;
  try {
    R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    console.warn('[Livros] WebGL indisponível:', e);
    canvas.remove();
    return null;
  }
  // Celular: tela pequena e densa; 1,5× já fica nítido e custa bem menos que 3×.
  const toque = matchMedia('(pointer: coarse)').matches;
  R.setPixelRatio(Math.min(devicePixelRatio, toque ? 1.5 : 2)); R.outputEncoding = THREE.sRGBEncoding;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const aniso = R.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);
  const rig = new THREE.Group(); scene.add(rig);
  rig.add(new THREE.AmbientLight(0xffe2bc, 0.55));
  const sol = new THREE.DirectionalLight(0xfff0d8, 1.25); sol.position.set(2.4, 3.2, 5); rig.add(sol, sol.target);
  const vela = new THREE.PointLight(0xffa850, 1.2, 14, 1.6); vela.position.set(-2.4, 1.4, 3.2); rig.add(vela);
  const contra = new THREE.DirectionalLight(0xffc880, 0.7); contra.position.set(-1, 4, -4); rig.add(contra, contra.target);
  const sombraTex = (() => { const c = tela(256, 128), a = c.getContext('2d'); const g = a.createRadialGradient(128, 64, 4, 128, 64, 120); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); a.save(); a.scale(1, 0.5); a.fillStyle = g; a.fillRect(0, 0, 256, 256); a.restore(); return new THREE.CanvasTexture(c); })();
  const relogio = new THREE.Clock();
  const mouse = { x: 0, y: 0 };
  const carga = document.querySelector('.lv-carga');
  let livros = [], i = 0, camX, dist = 6, aberto = null, geracao = 0, timerMontar = null;
  const alturaY = 0.12; // o livro fica um pouco acima do centro para caber os botões

  const textura = (c, cor) => { const t = new THREE.CanvasTexture(c); t.anisotropy = aniso; if (cor) t.encoding = THREE.sRGBEncoding; return t; };
  const chave = (r) => (r ? JSON.stringify(r) : 'nova');

  function medir() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const tg = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    dist = Math.max(H / 0.6 / (2 * tg), W / 0.72 / (2 * tg * camera.aspect));
    const ppu = h / (2 * dist * tg);
    raiz.style.setProperty('--w', Math.round(W * ppu) + 'px');
    raiz.style.setProperty('--h', Math.round(H * ppu) + 'px');
    raiz.style.setProperty('--gap', Math.round((ESP - W) * ppu) + 'px');
    raiz.querySelector('.dash-track').style.marginTop = Math.round(-alturaY * ppu - 14) + 'px';
  }

  // Desempenho: só os livros perto do da frente têm imagens (capa, lombada, folhas); os de trás
  // ficam só com as cores do tema, sem texturas na placa de vídeo. Entra com até PERTO livros de
  // distância e sai com LONGE ou mais (a folga evita redesenhar quando se anda um livro para lá e para cá).
  const PERTO = 2, LONGE = 4, VISIVEL = 2.5;

  function livro(r) {
    const pal = paleta(r ? r.cores : CLASSICO);
    const mats = [];
    const cor = (h) => new THREE.Color(h).convertSRGBToLinear();
    // `simples`: a cor sem imagem. Com imagem, a cor do material é branca e a textura manda.
    const mat = (o, simples) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
      m.userData.simples = simples || m.color.clone(); m.color.copy(m.userData.simples); m.userData.base = m.color.clone();
      m.userData.rugSimples = m.roughness;
      mats.push(m); return m;
    };
    const couroM = mat({ color: cor(pal.F) });
    const capaM = mat({}, cor(pal.F));
    const guardaM = mat({ roughness: 0.9 }, cor(pal.P2));
    const lombM = mat({}, cor(pal.F));
    const papelM = mat({ color: cor(pal.P), roughness: 0.95 });
    const bordaM = mat({ roughness: 0.95 }, cor(pal.P));
    const bordaMh = mat({ roughness: 0.95 }, cor(pal.P));
    const rosto = mat({ roughness: 0.95 }, cor(pal.P));
    const paginaM = mat({ roughness: 0.95, side: THREE.DoubleSide }, cor(pal.P));

    const grupo = new THREE.Group();
    const corpo = new THREE.Group(); grupo.add(corpo);
    // Faces da caixa: +x, -x, +y, -y, +z, -z. Sem material = não desenha: a capa de trás (-z)
    // nunca fica de frente para a câmera, nem o fundo do miolo, escondido por ela.
    const tras = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), [couroM, couroM, couroM, couroM, guardaM, null]);
    tras.position.set(0, 0, -ZC); corpo.add(tras);
    // miolo: +x, +y, -y mostram a borda das folhas; +z é a folha de rosto
    const miolo = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, H - 0.08, MIOLO), [bordaM, papelM, bordaMh, bordaMh, rosto, null]);
    miolo.position.set(-0.02, 0, 0); corpo.add(miolo);
    const lomb = new THREE.Mesh(new THREE.BoxGeometry(T, H, ZC * 2 + T), [couroM, lombM, couroM, couroM, couroM, couroM]);
    lomb.position.set(-W / 2 - T / 2 + 0.002, 0, 0); corpo.add(lomb);
    const dobra = new THREE.Group(); dobra.position.set(-W / 2, 0, ZC); corpo.add(dobra);
    const frente = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), [couroM, couroM, couroM, couroM, capaM, guardaM]);
    frente.position.set(W / 2, 0, 0); dobra.add(frente);
    const paginas = [];
    for (let p = 0; p < NP; p++) {
      const g = new THREE.PlaneGeometry(W - 0.08, H - 0.1, 24, 1);
      g.translate((W - 0.08) / 2, 0, 0);
      const m = new THREE.Mesh(g, paginaM);
      m.position.set(-W / 2 + 0.012, 0, 0); m.visible = false;
      m.userData.x0 = Float32Array.from({ length: g.attributes.position.count }, (_, v) => g.attributes.position.getX(v));
      corpo.add(m); paginas.push(m);
    }
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.7), new THREE.MeshBasicMaterial({ map: sombraTex, transparent: true, depthWrite: false }));
    sombra.position.set(0, -H / 2 - 0.42, -0.4); grupo.add(sombra);
    return { chave: chave(r), r, pal, grupo, corpo, dobra, paginas, sombra, mats, k: 0, fase: Math.random() * 6, escala: 0.8, giro: 0, brilho: 0.6,
      m: { capaM, guardaM, lombM, bordaM, bordaMh, rosto, paginaM }, imagens: false, pedido: 0 };
  }

  /** Desenha as imagens do livro e põe nos materiais (livro perto do da frente). */
  async function comImagens(l) {
    const pedido = ++l.pedido;
    l.imagens = true;
    const { r, pal } = l;
    const im = await icone(r ? (r.icone || ICONE_PADRAO) : ICONE_PADRAO);
    const [C, Lb] = await Promise.all([r ? capa(r, pal) : capaNova(pal), lombada(r, pal)]);
    if (pedido !== l.pedido || l.morto) return; // afastou-se (ou saiu) enquanto desenhava
    const { capaM, guardaM, lombM, bordaM, bordaMh, rosto, paginaM } = l.m;
    const bordaTex = textura(bordaPaginas(pal), true);
    const bordaTexH = bordaTex.clone(); bordaTexH.rotation = Math.PI / 2; bordaTexH.center.set(0.5, 0.5); bordaTexH.needsUpdate = true;
    const poe = (m, map, rug) => { m.map = map; m.roughnessMap = rug || null; if (rug) m.roughness = 1; m.userData.base.set(0xffffff); m.needsUpdate = true; };
    poe(capaM, textura(C.cor, true), textura(C.rug));
    poe(guardaM, textura(guarda(pal, im), true));
    poe(lombM, textura(Lb.cor, true), textura(Lb.rug));
    poe(bordaM, bordaTex);
    poe(bordaMh, bordaTexH);
    poe(rosto, textura(folha(pal, false, r ? r.nome : 'Nova ficha', im), true));
    poe(paginaM, textura(folha(pal, true), true));
  }

  /** Tira as imagens e devolve a memória da placa de vídeo (livro longe do da frente). */
  function semImagens(l) {
    l.pedido++; l.imagens = false;
    Object.values(l.m).forEach((m) => {
      if (m.map) m.map.dispose();
      if (m.roughnessMap) m.roughnessMap.dispose();
      m.map = null; m.roughnessMap = null; m.roughness = m.userData.rugSimples; m.userData.base.copy(m.userData.simples); m.needsUpdate = true;
    });
  }

  function descartar(l) {
    l.morto = true;
    scene.remove(l.grupo);
    l.grupo.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    l.mats.forEach((m) => { ['map', 'roughnessMap'].forEach((k) => m[k] && m[k].dispose()); m.dispose(); });
  }

  async function montar() {
    const slides = [...raiz.querySelectorAll('.dash-slide')];
    const gen = ++geracao;
    const novos = await Promise.all(slides.map((s) => {
      const r = s.dataset.id ? dados(s.dataset.id) : null;
      const velho = livros.find((l) => l.chave === chave(r));
      return velho || livro(r);
    }));
    // Os livros que aparecem já entram com as imagens: nada de livro liso piscando ao abrir a página.
    await Promise.all(novos.filter((l, k) => !l.imagens && Math.abs(k - i) <= PERTO).map(comImagens));
    if (gen !== geracao) { novos.filter((l) => !livros.includes(l)).forEach(descartar); return; }
    livros.filter((l) => !novos.includes(l)).forEach(descartar);
    livros = novos;
    livros.forEach((l, k) => { l.k = k; if (!l.grupo.parent) { scene.add(l.grupo); l.grupo.position.x = k * ESP; } });
  }

  /** Curva uma folha presa na dobradiça: ângulo base + curvatura. */
  function curvar(m, ang, curva, zHinge) {
    const pos = m.geometry.attributes.position, x0 = m.userData.x0, L = W - 0.08;
    for (let v = 0; v < pos.count; v++) {
      const s = x0[v], u = s / L;
      const n = 12; let x = 0, z = 0;
      for (let j = 0; j < n; j++) { const uu = (j + 0.5) / n * u; const a = ang - curva * Math.pow(uu, 1.4); x += Math.cos(a) * s / n; z += Math.sin(a) * s / n; }
      pos.setX(v, x); pos.setZ(v, z);
    }
    pos.needsUpdate = true; m.geometry.computeVertexNormals();
    m.position.z = zHinge;
  }

  function quadro() {
    const dt = Math.min(relogio.getDelta(), 0.25), t = relogio.elapsedTime;
    const k = 1 - Math.exp(-dt * 6);
    if (!aberto) {
      const alvoX = i * ESP;
      camX = camX === undefined ? alvoX : camX + (alvoX - camX) * (1 - Math.exp(-dt * 4.5));
      camera.position.set(camX + mouse.x * 0.08, -mouse.y * 0.05, dist);
      camera.lookAt(camX, 0, 0);
    }
    rig.position.x = camera.position.x;
    livros.forEach((l) => {
      const off = l.k - i, ativo = off === 0, g = l.grupo;
      if (!l.imagens && Math.abs(off) <= PERTO) comImagens(l);
      else if (l.imagens && Math.abs(off) >= LONGE) semImagens(l);
      if (aberto && aberto.l === l) return;
      g.position.x = l.k * ESP;
      // Fora da tela: não desenha nem anima (a câmera pode estar passando entre livros).
      g.visible = Math.abs(l.k - camX / ESP) <= VISIVEL;
      if (!g.visible) return;
      l.escala += ((ativo ? 1 : 0.8) - l.escala) * k * 0.6;
      l.giro += ((ativo ? 0 : -Math.sign(off) * 0.5) - l.giro) * k * 0.6;
      l.brilho += ((ativo ? 1 : 0.5) - l.brilho) * k * 0.5;
      const bob = reduzir ? 0 : Math.sin(t * 1.15 + l.fase) * 0.06;
      g.scale.setScalar(l.escala);
      g.position.y = alturaY + bob;
      l.corpo.rotation.set(reduzir ? 0 : Math.sin(t * 0.7 + l.fase) * 0.025 + (ativo ? mouse.y * 0.12 : 0),
        l.giro + (reduzir ? 0 : Math.sin(t * 0.5 + l.fase) * 0.06) + (ativo ? mouse.x * 0.22 : 0),
        reduzir ? 0 : Math.sin(t * 0.6 + l.fase) * 0.018);
      l.sombra.position.y = -H / 2 - 0.42 - bob;
      l.sombra.material.opacity = 0.9 - bob * 3;
      l.mats.forEach((m) => m.color.copy(m.userData.base).multiplyScalar(l.brilho));
    });
    if (aberto) quadroAbrindo(t);
    R.render(scene, camera);
  }

  function abrir(id) {
    const l = livros.find((x) => x.r && x.r.id === id);
    if (!l || aberto) return;
    aberto = { l, inicio: relogio.elapsedTime, de: camera.position.clone(), olhar: new THREE.Vector3(camX, 0, 0), rot: l.corpo.rotation.clone(), y: l.grupo.position.y };
    raiz.classList.add('lv-abrindo'); document.body.classList.add('lv-abrindo');
    prepararCarga(l.r, l.pal);
  }

  function quadroAbrindo(t) {
    const ab = aberto, l = ab.l;
    const e = t - ab.inicio, Rz = reduzir ? 0.25 : 1;
    const bx = l.grupo.position.x;
    // 1) o livro para de flutuar e olha para a câmera
    const p1 = ease(fase(e, 0, 0.6 * Rz));
    l.corpo.rotation.set(ab.rot.x * (1 - p1), ab.rot.y * (1 - p1), ab.rot.z * (1 - p1));
    l.grupo.position.y = ab.y + (alturaY - ab.y) * p1;
    l.grupo.scale.setScalar(1);
    l.mats.forEach((m) => m.color.copy(m.userData.base));
    // 2) a capa abre
    l.dobra.rotation.y = -Math.PI * ease(fase(e, 0.35 * Rz, 1.45 * Rz));
    // 3) as folhas passam, uma depois da outra
    l.paginas.forEach((m, p) => {
      const ini = (1.15 + p * 0.17) * Rz, pf = fase(e, ini, ini + 0.8 * Rz);
      m.visible = e > 0.6 * Rz;
      const zR = 0.121 + 0.0011 * (NP - p), zE = ZC + T / 2 + 0.004 + 0.0016 * p;
      curvar(m, Math.PI * ease(pf), Math.sin(Math.PI * pf) * 0.9, zR + (zE - zR) * ease(pf));
    });
    // 4) a câmera abre o quadro para as duas páginas e depois mergulha na da direita
    const tg = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dAberto = Math.max(2.5 / (2 * tg), (2 * W + 0.4) / (2 * tg * camera.aspect));
    const pA = ease(fase(e, 0.3 * Rz, 1.7 * Rz)), pM = ease(fase(e, 2.3 * Rz, 3.6 * Rz));
    const meio = new THREE.Vector3(bx - W / 2, alturaY, dAberto), perto = new THREE.Vector3(bx - 0.02, alturaY, 0.122 + 0.95);
    camera.position.copy(ab.de.clone().lerp(meio, pA).lerp(perto, pM));
    camera.lookAt(ab.olhar.clone().lerp(new THREE.Vector3(bx - W / 2, alturaY, 0), pA).lerp(new THREE.Vector3(bx - 0.02, alturaY, 0.12), pM));
    // 5) a página toma a tela e entra a tela de carregamento; então vai para a ficha
    if (e > 3.15 * Rz && !ab.carga) { ab.carga = true; carga.classList.add('is-on'); }
    if (e > 3.5 * Rz && !ab.pronta) {
      ab.pronta = true; carga.classList.add('is-pronta');
      requestAnimationFrame(() => { carga.querySelector('.lv-progresso i').style.width = '18%'; });
    }
    if (e > 3.9 * Rz && !ab.foi) {
      ab.foi = true;
      aoEntrar(l.r.id, dadosDaCarga(l.r, l.pal, 18));
    }
  }

  /** Fecha o livro e volta ao carrossel (ex.: voltar do navegador com a página em cache). */
  function voltar() {
    if (!aberto) return;
    carga.classList.remove('is-on', 'is-pronta');
    aberto.l.dobra.rotation.y = 0; aberto.l.paginas.forEach((m) => { m.visible = false; });
    aberto = null; raiz.classList.remove('lv-abrindo'); document.body.classList.remove('lv-abrindo');
  }

  const aoMover = (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; };
  const aoVoltarDoCache = (e) => { if (e.persisted) voltar(); };
  const obsIndice = new MutationObserver(() => { i = Number(getComputedStyle(raiz).getPropertyValue('--i')) || 0; });
  obsIndice.observe(raiz, { attributes: true, attributeFilter: ['style'] });
  const obsSlides = new MutationObserver(() => { clearTimeout(timerMontar); timerMontar = setTimeout(montar, 30); });
  obsSlides.observe(raiz.querySelector('.dash-track'), { childList: true });
  const desligarAbrir = ligarAbrir(raiz, (id) => abrir(id), () => !!aberto);
  addEventListener('resize', medir);
  addEventListener('pointermove', aoMover);
  addEventListener('pageshow', aoVoltarDoCache);

  i = Number(getComputedStyle(raiz).getPropertyValue('--i')) || 0;
  medir();
  fontesProntas().then(montar);
  R.setAnimationLoop(quadro);

  /** Desliga tudo e devolve a memória da placa de vídeo (troca para a qualidade baixa). */
  function destruir() {
    R.setAnimationLoop(null);
    clearTimeout(timerMontar); geracao++;
    obsIndice.disconnect(); obsSlides.disconnect(); desligarAbrir();
    removeEventListener('resize', medir); removeEventListener('pointermove', aoMover); removeEventListener('pageshow', aoVoltarDoCache);
    livros.forEach(descartar); livros = [];
    sombraTex.dispose(); R.dispose(); R.forceContextLoss(); canvas.remove();
    ['--w', '--h', '--gap'].forEach((p) => raiz.style.removeProperty(p));
    raiz.querySelector('.dash-track').style.marginTop = '';
  }
  /** Para de desenhar enquanto a tela está coberta (ex.: criar ficha). */
  const pausar = (sim) => R.setAnimationLoop(sim ? null : quadro);
  return { medir, voltar, destruir, pausar };
}

/* ── Partes comuns às duas qualidades ── */

export const fontesProntas = () => Promise.all(["700 40px 'Cinzel Decorative'", "600 40px 'Cinzel'", "700 40px 'Cinzel'", "40px 'KHScala'"].map((f) => document.fonts.load(f))).catch(() => {});

/** Só a imagem da capa (canvas 1024×1434), para a qualidade baixa. */
export async function desenharCapa(r) {
  const pal = paleta(r ? r.cores : CLASSICO);
  const L = r ? await capa(r, pal) : await capaNova(pal);
  return { canvas: L.cor, pal };
}

/** Pinta a tela de carregamento com as cores e o nome do livro. */
export function prepararCarga(r, pal) {
  const carga = document.querySelector('.lv-carga');
  const cores = coresDaCarga(pal);
  carga.style.setProperty('--c-p', cores.p); carga.style.setProperty('--c-p2', cores.p2); carga.style.setProperty('--c-m', cores.m); carga.style.setProperty('--c-tinta', cores.tinta);
  carga.querySelector('.ficha-icone').style.setProperty('--icon', `url('${r.icone || ICONE_PADRAO}')`);
  carga.querySelector('.lv-carga-nome').textContent = r.nome;
  carga.querySelector('.lv-carga-sub').textContent = r.classe ? `${r.classe} · Nível ${r.nivel}` : 'Abrindo a ficha';
  carga.querySelector('.lv-progresso i').style.width = '0';
  carga.querySelector('.lv-dica').textContent = DICAS[0];
  carga.classList.remove('is-pronta');
}

/** O que a ficha precisa para continuar a mesma tela de carregamento. */
export function dadosDaCarga(r, pal, progresso) {
  return { id: r.id, nome: r.nome, sub: r.classe ? `${r.classe} · Nível ${r.nivel}` : 'Abrindo a ficha', icone: r.icone || ICONE_PADRAO, cores: coresDaCarga(pal), progresso };
}

/** Clique em "Abrir" (ou Enter) no livro da frente. Devolve a função que desliga. */
export function ligarAbrir(raiz, abrir, ocupado) {
  // captura: decide antes do carrossel trocar o livro da frente
  const aoClicar = (e) => {
    const b = e.target.closest('[data-act="abrir3d"]'); if (!b) return;
    const sec = b.closest('.dash-slide');
    if (sec && sec.classList.contains('is-active')) abrir(sec.dataset.id);
  };
  const aoTeclar = (e) => {
    if (e.key !== 'Enter' || ocupado() || raiz.hidden || e.target.closest('button, input, a')) return;
    const s = raiz.querySelector('.dash-slide.is-active');
    if (s && s.dataset.id) abrir(s.dataset.id);
  };
  raiz.addEventListener('click', aoClicar, true);
  addEventListener('keydown', aoTeclar);
  return () => { raiz.removeEventListener('click', aoClicar, true); removeEventListener('keydown', aoTeclar); };
}
