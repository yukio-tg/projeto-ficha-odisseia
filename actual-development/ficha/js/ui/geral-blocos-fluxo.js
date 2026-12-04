// ui/geral-blocos-fluxo.js
// Motor "fluxo" da aba Geral: os cards correm numa grade de colunas, na ordem da lista.
//  - Altura: vem do conteúdo, medida ao vivo (ResizeObserver). Linhas de 4px.
//  - Largura: em doze-avos, nunca abaixo da largura mínima em px do card.
//  - Arrastar pela alça: o card flutua e um CONTORNO mostra onde e com que largura ele
//    vai cair (auto-encaixe: encolhe para caber, preenche frestas, divide a linha com o alvo).
//  - Canto inferior direito: redimensiona com ímãs (fim da linha, fundo dos vizinhos,
//    altura do conteúdo). Duplo clique no canto = encaixe automático.
// Modelo puro: core/geral-layout-fluxo.js.

import {
    CARDS, IDS, padrao, normalizar, colunasPara, spanEfetivo, larguraDeSpan, spanMinimo,
    linhasPara, alturaFinal, planejarEncaixe, mover, limitar, PASSO, ALTURA_MAX,
} from '../core/geral-layout-fluxo.js';

export const nome = 'fluxo';
export const ids = IDS;

const LIMIAR = 6; // px que o ponteiro precisa andar entre uma troca e outra (evita tremedeira)
const IMA = 14;   // px de distância em que a borda "gruda" num alinhamento

let ctx = null;
let raiz = null;
let lista = null;
let cols = 12;
let m = { gap: 12, linha: 4, colPx: 80 };
let acao = null;

// ── Ciclo de vida (interface de motor de geral-blocos.js) ──────

export function iniciar(c) {
    ctx = c;
    raiz = document.createElement('div');
    raiz.className = 'gb-fluxo';
    ctx.tab.insertBefore(raiz, ctx.tab.querySelector(':scope > .mobile-rulebook-row'));
    IDS.forEach(id => {
        const el = ctx.cards[id]?.el;
        if (!el) return;
        raiz.append(el);
        el.querySelector(':scope > .card-borda-c')?.setAttribute('title', 'Arrastar para redimensionar · duplo clique encaixa');
        el.querySelector(':scope > .card-alca')?.setAttribute('aria-label', `Mover ${ctx.NOMES[id]}. Setas reordenam; Shift com setas redimensiona.`);
    });
    const obsCorpo = new ResizeObserver(entradas => {
        if (!lista) return;
        for (const { target } of entradas) {
            const el = target.closest('.card-geral');
            if (el && !el.classList.contains('flutuando')) ajustarAltura(el);
        }
    });
    IDS.forEach(id => ctx.cards[id] && obsCorpo.observe(ctx.cards[id].corpo));
    new ResizeObserver(() => { if (lista && !acao) aplicar(); }).observe(raiz);
    raiz.addEventListener('pointerdown', onPointerDown);
    raiz.addEventListener('keydown', onKeyDown);
    raiz.addEventListener('dblclick', onDblClick);
}

/** Aplica o estado salvo (ou o padrão). Devolve o enquadramento do retrato. */
export function definir(raw) {
    const e = normalizar(raw);
    lista = e.lista.filter(b => ctx.cards[b.id]);
    aplicar();
    return e.retrato;
}

export function estadoAtual() {
    return { v: 4, modelo: 'fluxo', lista: structuredClone(lista) };
}

export function restaurar() {
    lista = padrao().lista.filter(b => ctx.cards[b.id]);
    flip(aplicar);
}

// ── Medidas ─────────────────────────────────────────────────────

const elDe = id => ctx.cards[id].el;
const doEl = el => lista.find(b => b.id === el.dataset.card);
const minSpan = b => Math.min(cols, spanMinimo(CARDS[b.id].minPx, m.colPx, m.gap));
const spanDe = b => Math.max(spanEfetivo(b.w, cols), minSpan(b));
const spanEl = n => Number(n.style.gridColumn.replace('span ', '')) || 1;
// altura que o conteúdo pede (alça e corpo ficam lado a lado)
const natural = el => Math.max(el.querySelector(':scope > .card-alca')?.offsetHeight ?? 0, ctx.cards[el.dataset.card].corpo.offsetHeight);
// cards que ocupam a linha horizontal `y` (coordenadas da grade; offsetTop ignora as animações)
const linhaEm = (y, excluir) => [...raiz.querySelectorAll(':scope > .card-geral:not(.flutuando)')]
    .filter(n => !excluir.includes(n) && n.offsetTop <= y && n.offsetTop + n.offsetHeight + m.gap > y);
const livreNaLinha = (y, excluir) => cols - linhaEm(y, excluir).reduce((s, n) => s + spanEl(n), 0);

function medir() {
    cols = colunasPara(raiz.clientWidth);
    const cs = getComputedStyle(raiz);
    const gap = parseFloat(cs.columnGap) || 0;
    m = { gap, linha: parseFloat(cs.gridAutoRows) || PASSO, colPx: (raiz.clientWidth - gap * (cols - 1)) / cols };
}

// ── Render ──────────────────────────────────────────────────────

function ajustarAltura(el) {
    const b = doEl(el);
    if (!b || !raiz.clientWidth) return;
    const linhas = `span ${linhasPara(alturaFinal(natural(el), b.h), m.linha, m.gap)}`;
    if (el.style.gridRow !== linhas) el.style.gridRow = linhas;
}

function aplicar() {
    if (!raiz.clientWidth) return; // aba escondida: refaz quando aparecer (o observador da raiz avisa)
    medir();
    raiz.style.setProperty('--gb-cols', cols);
    lista.forEach(b => {
        const el = elDe(b.id);
        el.style.gridColumn = `span ${spanDe(b)}`;
        raiz.append(el); // reordena o DOM pela lista
    });
    lista.forEach(b => ajustarAltura(elDe(b.id)));
}

function salvar() {
    ctx.salvar();
}

// Mostra a mudança de layout como movimento (FLIP) em vez de salto.
function flip(fn) {
    const antes = new Map();
    raiz.querySelectorAll(':scope > .card-geral:not(.flutuando), :scope > .card-fantasma').forEach(n => antes.set(n, n.getBoundingClientRect()));
    fn();
    antes.forEach((a, n) => deslizar(n, a));
}
function deslizar(n, a) {
    const d = n.getBoundingClientRect();
    const dx = a.left - d.left;
    const dy = a.top - d.top;
    if (dx || dy) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
}

// ── Ponteiro ────────────────────────────────────────────────────

function onPointerDown(e) {
    if (acao || e.button > 0 || !lista) return;
    const alca = e.target.closest('.card-alca');
    const canto = e.target.closest('.card-borda-c');
    if ((!alca && !canto) || e.target.closest('.card-geral')?.parentElement !== raiz) return;
    e.preventDefault();
    const el = e.target.closest('.card-geral');
    acao = { el, b: doEl(el), antes: structuredClone(lista), ult: { x: e.clientX, y: e.clientY }, y: e.clientY };
    if (alca) comecarArraste(e);
    else { acao.tipo = 'redim'; el.classList.add('redimensionando'); canto.classList.add('ativa'); }
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelar);
    window.addEventListener('keydown', onEscape, true);
    acao.raf = requestAnimationFrame(rolar);
}

function comecarArraste(e) {
    const { el } = acao;
    const r = el.getBoundingClientRect();
    const fantasma = document.createElement('div');
    fantasma.className = 'card-fantasma';
    fantasma.style.gridColumn = el.style.gridColumn;
    fantasma.style.gridRow = el.style.gridRow;
    el.after(fantasma);
    // flutua em posição absoluta dentro da raiz (robusto a transform nos ancestrais)
    Object.assign(el.style, { width: `${r.width}px`, height: `${r.height}px` });
    el.classList.add('flutuando', 'arrastando');
    Object.assign(acao, { tipo: 'mover', fantasma, dx: e.clientX - r.left, dy: e.clientY - r.top });
    posicionarFlutuante(e);
}

function posicionarFlutuante(e) {
    const g = raiz.getBoundingClientRect();
    acao.el.style.left = `${e.clientX - acao.dx - g.left}px`;
    acao.el.style.top = `${e.clientY - acao.dy - g.top}px`;
}

function onPointerMove(e) {
    if (!acao) return;
    acao.y = e.clientY;
    if (acao.tipo === 'mover') arrastar(e);
    else redimensionar(e);
}

function arrastar(e) {
    const { el, fantasma } = acao;
    posicionarFlutuante(e);
    if (Math.hypot(e.clientX - acao.ult.x, e.clientY - acao.ult.y) < LIMIAR) return;
    const sobre = document.elementFromPoint(e.clientX, e.clientY);
    const alvo = sobre?.closest('.card-geral');
    if (alvo && alvo !== el && alvo.parentElement === raiz) {
        const r = alvo.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        const lateral = Math.abs(nx) > Math.abs(ny);
        const depois = lateral ? nx > 0 : ny > 0;
        const chave = `${alvo.dataset.card}:${depois}:${lateral}`;
        if (chave === acao.chave) return;
        acao.chave = chave;
        acao.ult = { x: e.clientX, y: e.clientY };
        flip(() => {
            desfazerPrevia();
            const ba = doEl(alvo);
            const plano = planejarEncaixe({
                d: spanDe(acao.b), minD: minSpan(acao.b), sa: spanDe(ba), minA: minSpan(ba), cols, lateral,
                livre: livreNaLinha(alvo.offsetTop + 1, [fantasma]),
            });
            if (depois) alvo.after(fantasma); else alvo.before(fantasma);
            prever({ ...plano, alvo });
        });
    } else if (sobre === raiz) {
        // espaço vazio abaixo do último card → vai para o fim, com o tamanho que tem
        const ultimo = [...raiz.querySelectorAll(':scope > .card-geral:not(.flutuando)')].at(-1);
        if (acao.chave === 'fim' || !ultimo || e.clientY < ultimo.getBoundingClientRect().bottom) return;
        acao.chave = 'fim';
        acao.ult = { x: e.clientX, y: e.clientY };
        flip(() => { desfazerPrevia(); raiz.append(fantasma); prever({ span: spanDe(acao.b), cabe: true }); });
    }
}

// O contorno mostra a largura com que o card VAI cair; o alvo mostra se vai ceder espaço.
function prever({ span, alvo, alvoSpan, cabe }) {
    acao.fantasma.style.gridColumn = `span ${span}`;
    acao.fantasma.classList.toggle('invalido', !cabe);
    acao.fantasma.dataset.rotulo = cabe ? `${Math.round((span * 12) / cols)}/12` : 'não cabe ao lado: vai descer';
    if (alvoSpan) { alvo.style.gridColumn = `span ${alvoSpan}`; alvo.classList.add('cedendo'); }
    acao.plano = { span, alvo: alvoSpan ? alvo : null, alvoSpan };
}
function desfazerPrevia() {
    const a = acao.plano?.alvo;
    if (a) { a.style.gridColumn = `span ${spanDe(doEl(a))}`; a.classList.remove('cedendo'); }
    acao.plano = null;
}

function redimensionar(e) {
    const { el, b } = acao;
    const g = raiz.getBoundingClientRect();
    const x = e.clientX - g.left;
    const y = e.clientY - g.top;
    const top = el.offsetTop;
    // largura: resiste a passar do fim da linha (passar dali joga o card para a linha de baixo)
    const cheio = livreNaLinha(top + 1, [el]);
    let span = Math.round((x - el.offsetLeft + m.gap) / (m.colPx + m.gap));
    if (span > cheio && span <= cheio + 1) span = cheio;
    span = limitar(span, minSpan(b), cols);
    // altura: gruda no fundo dos vizinhos e no tamanho do conteúdo
    const nat = natural(el);
    let px = y - top;
    let ima = null;
    for (const n of raiz.querySelectorAll(':scope > .card-geral')) {
        const fundo = n.offsetTop + n.offsetHeight - top;
        if (n !== el && fundo > nat && Math.abs(px - fundo) < IMA) { px = fundo; ima = n; break; }
    }
    const h = px <= nat + IMA / 2 ? null : limitar(Math.round(px / PASSO), 1, ALTURA_MAX);
    if (acao.ima !== ima) { acao.ima?.classList.remove('ima'); ima?.classList.add('ima'); acao.ima = ima; }
    el.dataset.medida = `${Math.round((span * 12) / cols)}/12${span === cheio ? ' · linha cheia' : ''}${h ? '' : ' · altura automática'}`;
    const w = span === spanDe(b) ? b.w : larguraDeSpan(span, cols);
    if (w === b.w && h === b.h) return;
    flip(() => { b.w = w; b.h = h; aplicar(); });
}

// rola a página quando o ponteiro fica perto da borda
function rolar() {
    if (!acao) return;
    const borda = 70;
    if (acao.y < borda) scrollBy(0, -Math.ceil((borda - acao.y) / 4));
    else if (acao.y > innerHeight - borda) scrollBy(0, Math.ceil((acao.y - (innerHeight - borda)) / 4));
    acao.raf = requestAnimationFrame(rolar);
}

function soltarEstilos(el) {
    el.classList.remove('flutuando', 'arrastando', 'redimensionando');
    ['left', 'top', 'width', 'height'].forEach(p => { el.style[p] = ''; });
    delete el.dataset.medida;
}

function encerrar() {
    cancelAnimationFrame(acao.raf);
    soltarEstilos(acao.el);
    acao.ima?.classList.remove('ima');
    acao.plano?.alvo?.classList.remove('cedendo');
    acao.fantasma?.remove();
    raiz.querySelectorAll('.card-borda.ativa').forEach(x => x.classList.remove('ativa'));
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', cancelar);
    window.removeEventListener('keydown', onEscape, true);
    acao = null;
}

function onPointerUp() {
    if (!acao) return;
    const { el, fantasma, tipo, plano, b } = acao;
    const mudou = JSON.stringify(acao.antes);
    if (tipo === 'mover') {
        if (plano) {
            if (plano.span !== spanDe(b)) b.w = larguraDeSpan(plano.span, cols);
            if (plano.alvo) doEl(plano.alvo).w = larguraDeSpan(plano.alvoSpan, cols);
        }
        const de = el.getBoundingClientRect();
        fantasma.replaceWith(el);
        soltarEstilos(el);
        deslizar(el, de); // o card "assenta" no espaço reservado
        const ordem = [...raiz.querySelectorAll(':scope > .card-geral')].map(x => x.dataset.card);
        lista = ordem.map(id => lista.find(x => x.id === id));
    }
    encerrar();
    aplicar();
    if (JSON.stringify(lista) !== mudou) salvar();
}

function cancelar() {
    if (!acao) return;
    lista = acao.antes;
    encerrar();
    aplicar();
}

function onEscape(e) {
    if (e.key !== 'Escape' || !acao) return;
    e.stopPropagation();
    cancelar();
}

// duplo clique no canto: encaixe automático (altura do conteúdo, largura até o fim da linha)
function onDblClick(e) {
    const el = e.target.closest('.card-borda-c')?.closest('.card-geral');
    if (!el || acao || el.parentElement !== raiz) return;
    const b = doEl(el);
    const cheio = livreNaLinha(el.offsetTop + 1, [el]);
    flip(() => {
        b.h = null;
        if (cheio >= minSpan(b)) b.w = larguraDeSpan(cheio, cols);
        aplicar();
    });
    salvar();
}

// ── Teclado (na alça) ───────────────────────────────────────────

function onKeyDown(e) {
    const alca = e.target.closest?.('.card-alca');
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!alca || !d || acao || !lista) return;
    e.preventDefault();
    const el = alca.closest('.card-geral');
    const b = doEl(el);
    flip(() => {
        if (e.shiftKey && d[0]) {
            b.w = larguraDeSpan(limitar(spanDe(b) + d[0], minSpan(b), cols), cols);
        } else if (e.shiftKey) {
            const nat = natural(el);
            const h = (b.h ?? Math.ceil(nat / PASSO)) + d[1] * 6; // 24px por toque
            b.h = h * PASSO <= nat ? null : limitar(h, 1, ALTURA_MAX);
        } else {
            lista = mover(lista, b.id, lista.indexOf(b) + (d[0] || d[1]));
        }
        aplicar();
    });
    alca.focus();
    salvar();
}
