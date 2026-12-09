// ui/geral-blocos-modulos.js
// Candidata B — "Mosaico": cada card ocupa um retângulo de módulos inteiros numa
// grade de 12 colunas x linhas de 32px. O card enche o próprio retângulo, soltar
// em espaço livre posiciona, soltar sobre UM card troca os dois de lugar e
// qualquer outra coisa é recusada. Modelo puro: core/geral-layout-state.js.

import {
    COLUNAS,
    normalizarLayout,
    colocar,
    compactar,
    redimensionar,
    padraoPara,
} from '../core/geral-layout-state.js';

export const nome = 'modulos';

// Precisam bater com geral-blocos.css
const MODULO_PX = 32;
const GAP_X = 10;
const LINHA_INICIAL = 2;        // a linha 1 é a barra de controles
const RETRATO_MIN_LINHAS = 4;   // o retrato não tem conteúdo medível: é a moldura inteira

let ctx = null;
let estado = null;
let automatico = true;          // enquanto ninguém mexeu, o padrão é refeito com as alturas medidas
let acao = null;
let fantasma = null;
let quadro = 0;
let mobile = null;

export function iniciar(c) {
    ctx = c;
    mobile = window.matchMedia('(max-width: 900px)');
    estado = normalizarLayout(undefined);
    const { tab, cards } = ctx;
    tab.addEventListener('pointerdown', onPointerDown);
    tab.addEventListener('keydown', onKeyDown);
    const ro = new ResizeObserver(agendar);
    Object.values(cards).forEach(x => ro.observe(x.corpo));
    ro.observe(tab);
    mobile.addEventListener('change', aplicar);
}

/** Aplica o estado salvo (ou o padrão). Devolve o enquadramento do retrato. */
export function definir(raw) {
    estado = normalizarLayout(raw);
    automatico = !(raw?.v === 3 && raw.modelo === 'modulos');
    aplicar();
    return estado.retrato;
}

export function estadoAtual() {
    const cs = {};
    Object.keys(estado.cards).forEach(id => { cs[id] = { ...estado.cards[id] }; });
    return { v: 3, modelo: 'modulos', cards: cs };
}

export function restaurar() {
    automatico = true;
    aplicar();
}

// ── Medidas ─────────────────────────────────────────────────────

function metricas() {
    const { tab } = ctx;
    const r = tab.getBoundingClientRect();
    const cs = getComputedStyle(tab);
    const n = p => parseFloat(cs[p]) || 0;
    const largura = r.width - n('paddingLeft') - n('paddingRight') - n('borderLeftWidth') - n('borderRightWidth');
    const colW = (largura - (COLUNAS - 1) * GAP_X) / COLUNAS;
    return {
        passoX: colW + GAP_X,
        x0: r.left + n('borderLeftWidth') + n('paddingLeft'),
        y0: r.top + n('borderTopWidth') + n('paddingTop') + (LINHA_INICIAL - 1) * MODULO_PX,
    };
}

function linhasDoConteudo(id) {
    if (id === 'retrato') return RETRATO_MIN_LINHAS;
    return Math.ceil((ctx.cards[id].corpo.offsetHeight + 8) / MODULO_PX); // +8 = folga entre cards
}

const conteudos = () => Object.fromEntries(Object.keys(ctx.cards).map(id => [id, linhasDoConteudo(id)]));

const alturas = (cs = estado.cards) => Object.fromEntries(
    Object.keys(ctx.cards).map(id => [id, Math.max(linhasDoConteudo(id), cs[id].h ?? 0)]));

// ── Aplicação ───────────────────────────────────────────────────

function ordenar(cs) {
    Object.keys(cs).sort((a, b) => cs[a].row - cs[b].row || cs[a].col - cs[b].col)
        .forEach((id, i) => { ctx.cards[id].el.style.order = String(i); });
}

function pintar(cs, alt, ignorar) {
    ordenar(cs);
    Object.keys(cs).forEach(id => {
        if (id === ignorar) return;
        const el = ctx.cards[id].el;
        el.style.gridColumn = `${cs[id].col + 1} / span ${cs[id].w}`;
        el.style.gridRow = `${LINHA_INICIAL + cs[id].row} / span ${alt[id]}`;
    });
}

function aplicar() {
    if (!ctx.tab.offsetWidth) return; // aba oculta: alturas medidas seriam 0
    if (mobile.matches) { ordenar(estado.cards); return; }
    if (automatico) {
        const c = conteudos();
        estado.cards = padraoPara(c);
        // o retrato pode ser mais alto do que identidade+origem pede (h numérico), nunca menor
    }
    const alt = alturas();
    estado.cards = compactar(estado.cards, alt);
    pintar(estado.cards, alt);
    Object.entries(ctx.cards).forEach(([id, c]) => {
        const e = estado.cards[id];
        c.el.querySelector(':scope > .card-alca')?.setAttribute('aria-label',
            `Mover ${ctx.NOMES[id]}: coluna ${e.col + 1}, largura ${e.w}. Setas movem; Shift com setas redimensiona.`);
    });
}

function agendar() {
    if (acao) return;
    clearTimeout(quadro);
    quadro = setTimeout(aplicar, 0); // não depende de frame: funciona com a aba em segundo plano
}

function gravar(novos) {
    estado.cards = novos;
    automatico = false;
    aplicar();
    ctx.salvar();
}

// ── Ponteiro ────────────────────────────────────────────────────

function onPointerDown(e) {
    if (acao || mobile.matches || e.button > 0) return;
    const alca = e.target.closest('.card-alca');
    const borda = e.target.closest('.card-borda');
    if (!alca && !borda) return;
    const el = (alca || borda).closest('.card-geral');
    const id = el.dataset.card;
    e.preventDefault();
    try { (alca || borda).setPointerCapture(e.pointerId); } catch { /* sem ponteiro ativo (teste sintético) */ }
    acao = {
        tipo: alca ? 'mover' : 'tamanho',
        eixo: borda?.dataset.eixo,
        id, el,
        m: metricas(),
        inicio: { x: e.clientX, y: e.clientY },
        rect: el.getBoundingClientRect(),
        alt: alturas(),
        base: structuredClone(estado.cards),
        previa: null,
    };
    borda?.classList.add('ativa');
    if (alca) {
        el.classList.add('arrastando');
        fantasma = document.createElement('div');
        fantasma.className = 'card-fantasma';
        ctx.tab.appendChild(fantasma);
        mostrarGuias(true);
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
    const { m, id, rect, base, alt } = acao;
    if (acao.tipo === 'mover') {
        acao.el.style.transform = `translate(${dx}px, ${dy}px)`;
        const col = Math.round((rect.left + dx - m.x0) / m.passoX);
        const row = Math.round((rect.top + dy - m.y0) / MODULO_PX);
        const r = colocar(base, alt, id, col, row);
        acao.previa = r;
        fantasma.classList.toggle('invalido', !r);
        const destino = r ? r.cards : base;
        pintar(destino, alt, id);
        const p = destino[id];
        // sem destino válido o fantasma fica onde o card está, em vermelho
        fantasma.style.gridColumn = `${(r ? p.col : base[id].col) + 1} / span ${p.w}`;
        fantasma.style.gridRow = `${LINHA_INICIAL + (r ? p.row : base[id].row)} / span ${alt[id]}`;
        fantasma.dataset.tipo = r?.tipo ?? '';
    } else {
        const w = acao.eixo.includes('w') ? Math.round((rect.width + dx + GAP_X) / m.passoX) : base[id].w;
        let h = base[id].h;
        if (acao.eixo.includes('h')) {
            const linhas = Math.round((rect.height + dy) / MODULO_PX);
            h = linhas <= linhasDoConteudo(id) ? null : linhas;
        }
        acao.previa = comTamanho(base, id, w, h);
        pintar(acao.previa.cards, acao.previa.alt);
    }
}

function comTamanho(base, id, w, h) {
    const cs = { ...base, [id]: { ...base[id], h } };
    const alt = alturas(cs);
    return { cards: redimensionar(cs, alt, id, w, null), alt };
}

function onPointerUp() {
    if (!acao) return;
    const { previa } = acao;
    fim();
    if (previa) gravar(previa.cards);
    else aplicar();
}

function cancelar() {
    if (!acao) return;
    fim();
    aplicar();
}

function onEscape(e) {
    if (e.key !== 'Escape' || !acao) return;
    e.stopPropagation();
    cancelar();
}

function fim() {
    acao.el.classList.remove('arrastando');
    acao.el.style.transform = '';
    acao.el.querySelectorAll('.card-borda.ativa').forEach(b => b.classList.remove('ativa'));
    fantasma?.remove();
    fantasma = null;
    mostrarGuias(false);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', cancelar);
    window.removeEventListener('keydown', onEscape, true);
    acao = null;
}

// Durante o arraste a grade de módulos aparece: o jogador vê onde cada bloco encaixa.
function mostrarGuias(ligar) {
    ctx.tab.classList.toggle('mostrar-guias', ligar);
}

// ── Teclado (na alça) ───────────────────────────────────────────

function onKeyDown(e) {
    const alca = e.target.closest?.('.card-alca');
    const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!alca || !passo || mobile.matches) return;
    e.preventDefault();
    const id = alca.closest('.card-geral').dataset.card;
    const atual = estado.cards[id];
    const alt = alturas();
    if (e.shiftKey) {
        const h = passo[1] ? Math.max(1, (atual.h ?? alt[id]) + passo[1]) : atual.h;
        const r = comTamanho(estado.cards, id, atual.w + passo[0], h <= linhasDoConteudo(id) ? null : h);
        gravar(r.cards);
    } else {
        const r = colocar(estado.cards, alt, id, atual.col + passo[0], atual.row + passo[1]);
        if (r) gravar(r.cards);
    }
    ctx.cards[id].el.querySelector(':scope > .card-alca')?.focus();
}
