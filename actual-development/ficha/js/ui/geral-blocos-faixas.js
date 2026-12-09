// ui/geral-blocos-faixas.js
// Candidata A — "Faixas": a aba é uma pilha de faixas; cada faixa tem colunas
// (larguras em doze avos) e cada coluna empilha cards. Não existe posição solta.
//  - Arrastar pela alça ⋮⋮: aparece UMA marcação do destino (empilhar / nova coluna /
//    nova faixa) e o card só muda ao soltar.
//  - Divisores entre colunas: arrastar muda a largura em doze avos.
//  - Borda inferior do card: estica a altura mínima (o retrato, por exemplo).
// Modelo puro: core/geral-layout-faixas.js.

import { padrao, normalizar, mover, mudarDivisor, definirAltura } from '../core/geral-layout-faixas.js';

export const nome = 'faixas';

const GAP_DIVISOR = 12;       // largura do divisor entre colunas (px) — bate com o CSS
const PASSO_ALTURA = 8;
const BORDA_FAIXA = 16;       // distância da fronteira entre faixas que vale como "nova faixa"
const BORDA_COLUNA = 0.22;    // fração lateral do card que vale como "nova coluna"

let ctx = null;
let estado = null;
let raiz = null;
let indicador = null;
let acao = null;
let mobile = null;

export function iniciar(c) {
    ctx = c;
    mobile = window.matchMedia('(max-width: 900px)');
    estado = padrao();
    raiz = document.createElement('div');
    raiz.className = 'gb-faixas';
    const ancora = ctx.tab.querySelector(':scope > .mobile-rulebook-row');
    ctx.tab.insertBefore(raiz, ancora);
    ctx.tab.addEventListener('pointerdown', onPointerDown);
    ctx.tab.addEventListener('keydown', onKeyDown);
}

/** Aplica o estado salvo (ou o padrão). Devolve o enquadramento do retrato. */
export function definir(raw) {
    estado = normalizar(raw);
    renderizar();
    return estado.retrato;
}

export function estadoAtual() {
    return { v: 3, modelo: 'faixas', faixas: structuredClone(estado.faixas), h: { ...estado.h } };
}

export function restaurar() {
    estado = padrao();
    renderizar();
}

// ── Render ──────────────────────────────────────────────────────

function renderizar() {
    raiz.replaceChildren();
    estado.faixas.forEach((f, fi) => {
        const faixa = document.createElement('div');
        faixa.className = 'gb-faixa';
        f.cols.forEach((c, ci) => {
            if (ci > 0) {
                const d = document.createElement('div');
                d.className = 'gb-divisor';
                d.dataset.faixa = String(fi);
                d.dataset.indice = String(ci - 1);
                d.title = 'Arrastar para mudar a largura';
                faixa.append(d);
            }
            const col = document.createElement('div');
            col.className = 'gb-coluna';
            col.style.flex = `${c.w} 1 0`;
            c.ids.forEach(id => {
                const el = ctx.cards[id].el;
                el.style.minHeight = estado.h[id] ? `${estado.h[id]}px` : '';
                col.append(el);
                const alca = el.querySelector(':scope > .card-alca');
                alca?.setAttribute('aria-label', `Mover ${ctx.NOMES[id]}. Setas movem; Shift com setas redimensiona.`);
            });
            faixa.append(col);
        });
        raiz.append(faixa);
    });
}

const aplicarLarguras = l => raiz.querySelectorAll('.gb-faixa').forEach((faixa, fi) => {
    [...faixa.querySelectorAll(':scope > .gb-coluna')].forEach((col, ci) => { col.style.flex = `${l.faixas[fi].cols[ci].w} 1 0`; });
});

function salvar(novo) {
    estado = novo;
    renderizar();
    ctx.salvar();
}

// ── Ponteiro ────────────────────────────────────────────────────

function onPointerDown(e) {
    if (acao || mobile.matches || e.button > 0) return;
    const alca = e.target.closest('.card-alca');
    const divisor = e.target.closest('.gb-divisor');
    const borda = e.target.closest('.card-borda-b, .card-borda-c');
    if (!alca && !divisor && !borda) return;
    e.preventDefault();
    const alvoCapt = alca || divisor || borda;
    try { alvoCapt.setPointerCapture(e.pointerId); } catch { /* sem ponteiro ativo (teste sintético) */ }
    acao = { inicio: { x: e.clientX, y: e.clientY }, base: estado, previa: null };
    if (alca) {
        const el = alca.closest('.card-geral');
        Object.assign(acao, { tipo: 'mover', id: el.dataset.card, el, medidas: medirTudo() });
        el.classList.add('arrastando');
        raiz.classList.add('mostrar-zonas');
    } else if (divisor) {
        const fi = Number(divisor.dataset.faixa);
        const faixa = divisor.parentElement;
        const util = faixa.getBoundingClientRect().width - (estado.faixas[fi].cols.length - 1) * GAP_DIVISOR;
        Object.assign(acao, { tipo: 'divisor', fi, i: Number(divisor.dataset.indice), passo: util / 12 });
        divisor.classList.add('ativo');
    } else {
        const el = borda.closest('.card-geral');
        const id = el.dataset.card;
        Object.assign(acao, { tipo: 'altura', id, el, h0: el.getBoundingClientRect().height });
        borda.classList.add('ativa');
    }
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelar);
    window.addEventListener('keydown', onEscape, true);
}

function onPointerMove(e) {
    if (!acao) return;
    const dx = e.clientX - acao.inicio.x;
    const dy = e.clientY - acao.inicio.y;
    if (acao.tipo === 'mover') {
        acao.el.style.transform = `translate(${dx}px, ${dy}px)`;
        const alvo = alvoEm(e.clientX, e.clientY, acao.medidas, acao.id);
        acao.previa = alvo ? mover(estado, acao.id, alvo.destino) : null;
        const valido = !!alvo && acao.previa !== estado;
        if (!valido) acao.previa = null;
        mostrarIndicador(alvo, valido);
    } else if (acao.tipo === 'divisor') {
        acao.previa = mudarDivisor(estado, acao.fi, acao.i, Math.round(dx / acao.passo));
        aplicarLarguras(acao.previa);
    } else {
        const h = Math.round((acao.h0 + dy) / PASSO_ALTURA) * PASSO_ALTURA;
        const natural = ctx.cards[acao.id].corpo.offsetHeight + 8;
        acao.previa = definirAltura(estado, acao.id, h <= natural + PASSO_ALTURA ? null : h);
        acao.el.style.minHeight = acao.previa.h[acao.id] ? `${acao.previa.h[acao.id]}px` : '';
    }
}

function onPointerUp() {
    if (!acao) return;
    const { previa } = acao;
    fim();
    if (previa && previa !== estado) salvar(previa);
    else renderizar();
}

function cancelar() {
    if (!acao) return;
    fim();
    renderizar();
}

function onEscape(e) {
    if (e.key !== 'Escape' || !acao) return;
    e.stopPropagation();
    cancelar();
}

function fim() {
    acao.el?.classList.remove('arrastando');
    if (acao.el) acao.el.style.transform = '';
    raiz.querySelectorAll('.ativo, .ativa').forEach(x => x.classList.remove('ativo', 'ativa'));
    ctx.tab.querySelectorAll('.card-borda.ativa').forEach(x => x.classList.remove('ativa'));
    raiz.classList.remove('mostrar-zonas');
    indicador?.remove();
    indicador = null;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', cancelar);
    window.removeEventListener('keydown', onEscape, true);
    acao = null;
}

// ── Onde o card cai ─────────────────────────────────────────────

// Retângulos de tudo, medidos uma vez no começo do arraste (o layout só muda ao soltar).
function medirTudo() {
    const r = raiz.getBoundingClientRect();
    return {
        raiz: r,
        faixas: [...raiz.querySelectorAll(':scope > .gb-faixa')].map((f, fi) => ({
            rect: f.getBoundingClientRect(),
            ref: estado.faixas[fi].cols[0].ids[0],
            cols: [...f.querySelectorAll(':scope > .gb-coluna')].map((c, ci) => ({
                rect: c.getBoundingClientRect(),
                ids: estado.faixas[fi].cols[ci].ids,
                cards: estado.faixas[fi].cols[ci].ids.map(id => ({ id, rect: ctx.cards[id].el.getBoundingClientRect() })),
            })),
        })),
    };
}

const dentro = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/** Traduz a posição do ponteiro em { destino, marca } — uma única opção, sempre a mesma para o mesmo ponto. */
function alvoEm(x, y, m, id) {
    const fx = m.raiz.left - 40 <= x && x <= m.raiz.right + 40;
    if (!fx) return null;
    // 1) fronteiras entre faixas (e topo/fundo): nova faixa
    for (let i = 0; i <= m.faixas.length; i++) {
        const acima = m.faixas[i - 1];
        const abaixo = m.faixas[i];
        const yb = acima && abaixo ? (acima.rect.bottom + abaixo.rect.top) / 2 : acima ? acima.rect.bottom : abaixo.rect.top;
        if (Math.abs(y - yb) <= BORDA_FAIXA) {
            const alvo = abaixo ?? acima;
            if (alvo.ref === id && alvo.cols.length === 1 && alvo.cols[0].ids.length === 1) return null;
            return {
                destino: { tipo: 'faixa', alvo: alvo.ref, depois: !abaixo },
                marca: { esq: m.raiz.left, larg: m.raiz.width, topo: yb - 2, alt: 4, rotulo: 'Nova faixa' },
            };
        }
    }
    for (const fa of m.faixas) {
        if (y < fa.rect.top || y > fa.rect.bottom) continue;
        for (const col of fa.cols) {
            for (const c of col.cards) {
                if (!dentro(c.rect, x, y)) continue;
                if (c.id === id) return null;
                const fxr = (x - c.rect.left) / c.rect.width;
                if (fxr < BORDA_COLUNA || fxr > 1 - BORDA_COLUNA) {
                    const depois = fxr > 0.5;
                    return {
                        destino: { tipo: 'coluna', alvo: c.id, depois },
                        marca: { esq: (depois ? col.rect.right : col.rect.left) - 2, larg: 4, topo: fa.rect.top, alt: fa.rect.height, rotulo: 'Nova coluna' },
                    };
                }
                const depois = y > c.rect.top + c.rect.height / 2;
                return {
                    destino: { tipo: 'pilha', alvo: c.id, depois },
                    marca: { esq: c.rect.left, larg: c.rect.width, topo: (depois ? c.rect.bottom : c.rect.top) - 2, alt: 4, rotulo: 'Empilhar aqui' },
                };
            }
            // vazio embaixo da pilha (a faixa é mais alta que a coluna)
            if (dentro(col.rect, x, y)) {
                const ultimo = col.cards.at(-1);
                if (ultimo.id === id) return null;
                return {
                    destino: { tipo: 'pilha', alvo: ultimo.id, depois: true },
                    marca: { esq: ultimo.rect.left, larg: ultimo.rect.width, topo: ultimo.rect.bottom - 2, alt: 4, rotulo: 'Empilhar aqui' },
                };
            }
        }
    }
    return null;
}

function mostrarIndicador(alvo, valido) {
    if (!alvo) { indicador?.remove(); indicador = null; return; }
    if (!indicador) {
        indicador = document.createElement('div');
        indicador.className = 'gb-indicador';
        raiz.appendChild(indicador);
    }
    const r = raiz.getBoundingClientRect();
    const { esq, larg, topo, alt, rotulo } = alvo.marca;
    Object.assign(indicador.style, { left: `${esq - r.left}px`, top: `${topo - r.top}px`, width: `${larg}px`, height: `${alt}px` });
    indicador.dataset.rotulo = valido ? rotulo : 'Não cabe aqui';
    indicador.classList.toggle('invalido', !valido);
}

// ── Teclado (na alça) ───────────────────────────────────────────

function onKeyDown(e) {
    const alca = e.target.closest?.('.card-alca');
    const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!alca || !passo || mobile.matches) return;
    e.preventDefault();
    const id = alca.closest('.card-geral').dataset.card;
    let novo = estado;
    for (let fi = 0; fi < estado.faixas.length; fi++) {
        const cols = estado.faixas[fi].cols;
        const ci = cols.findIndex(c => c.ids.includes(id));
        if (ci < 0) continue;
        const ids = cols[ci].ids;
        const pos = ids.indexOf(id);
        if (e.shiftKey && passo[0]) {
            novo = ci < cols.length - 1 ? mudarDivisor(estado, fi, ci, passo[0]) : mudarDivisor(estado, fi, ci - 1, -passo[0]);
        } else if (e.shiftKey) {
            const atual = estado.h[id] ?? alca.closest('.card-geral').getBoundingClientRect().height;
            novo = definirAltura(estado, id, atual + passo[1] * 16);
        } else if (passo[1]) {
            const vizinho = ids[pos + passo[1]];
            if (vizinho) novo = mover(estado, id, { tipo: 'pilha', alvo: vizinho, depois: passo[1] > 0 });
            else if (passo[1] < 0 && fi > 0) novo = mover(estado, id, { tipo: 'faixa', alvo: estado.faixas[fi - 1].cols[0].ids[0], depois: false });
            else if (passo[1] > 0 && fi < estado.faixas.length - 1) novo = mover(estado, id, { tipo: 'faixa', alvo: estado.faixas[fi + 1].cols[0].ids[0], depois: false });
        } else {
            const viz = cols[ci + passo[0]];
            if (viz) novo = mover(estado, id, { tipo: 'pilha', alvo: viz.ids.at(-1), depois: true });
        }
        break;
    }
    if (novo !== estado) {
        salvar(novo);
        ctx.cards[id].el.querySelector(':scope > .card-alca')?.focus();
    }
}
