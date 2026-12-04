// core/geral-layout-state.js
// Modelo puro do layout da aba Geral (sem DOM; testável em node).
// Cada card tem posição (col, row) e tamanho (w colunas, h linhas) na grade de
// 12 colunas. h nulo = "altura do conteúdo". As alturas efetivas (em linhas)
// vêm de fora, medidas no DOM, e entram aqui como `alturas`.

export const COLUNAS = 12;
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;

export const CARD_IDS = ['retrato', 'identidade', 'origem', 'vitais', 'combate', 'atributos'];

export const LARGURA_MIN = { retrato: 2, identidade: 4, origem: 3, vitais: 3, combate: 3, atributos: 4 };

// Candidata B (mosaico): as linhas são módulos de altura fixa (32px na tela).
// PADRAO é a melhor estimativa do layout original em módulos; padraoPara() refaz
// com as alturas realmente medidas.
export const PADRAO = {
    retrato: { col: 0, row: 0, w: 3, h: 12 },
    identidade: { col: 3, row: 0, w: 9, h: null },
    origem: { col: 3, row: 8, w: 9, h: null },
    vitais: { col: 0, row: 12, w: 6, h: null },
    combate: { col: 0, row: 20, w: 6, h: null },
    atributos: { col: 6, row: 12, w: 6, h: null },
};

const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
const inteiro = (v, padrao) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.round(Number(v)) : padrao);

/** Zoom 1..3 e deslocamento em % limitado para a imagem sempre cobrir a moldura. */
export function enquadramento(z, x, y) {
    const zoom = limitar(Number.isFinite(z) ? z : 1, ZOOM_MIN, ZOOM_MAX);
    const lim = (zoom - 1) * 50;
    const cl = v => limitar(Number.isFinite(v) ? v : 0, -lim, lim) || 0;
    return { z: zoom, x: cl(x), y: cl(y) };
}

/** Arredondamento da moldura em % (0 = quadrada, 100 = oval/círculo). */
export function moldura(r) {
    return Number.isFinite(r) ? limitar(r, 0, 100) : 0;
}

function normalizarCard(id, raw) {
    const p = PADRAO[id];
    const w = limitar(inteiro(raw?.w, p.w), LARGURA_MIN[id], COLUNAS);
    const h = Number.isInteger(raw?.h) && raw.h >= 1 ? raw.h : p.h;
    return {
        col: limitar(inteiro(raw?.col, p.col), 0, COLUNAS - w),
        row: Math.max(0, inteiro(raw?.row, p.row)),
        w,
        h,
    };
}

/**
 * Aceita qualquer coisa vinda do save. Sem `v: 2` (ficha antiga ou sem
 * layoutGeral) volta ao padrão; valores inválidos são corrigidos card a card.
 */
export function normalizarLayout(raw) {
    const v2 = raw?.v === 3 && raw.modelo === 'modulos';
    const cards = {};
    CARD_IDS.forEach(id => { cards[id] = v2 ? normalizarCard(id, raw.cards?.[id]) : { ...PADRAO[id] }; });
    const r = v2 ? raw.retrato : null;
    return { v: 3, modelo: 'modulos', cards, retrato: { ...enquadramento(r?.z, r?.x, r?.y), r: moldura(r?.r) } };
}

const bate = (a, ha, b, hb) =>
    a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + hb && b.row < a.row + ha;

const emOrdem = cards => Object.keys(cards)
    .sort((x, y) => cards[x].row - cards[y].row || cards[x].col - cards[y].col);

// Encosta `card` abaixo de quem já está colocado e o atrapalha, a partir de `row`.
function descer(card, row, altura, colocados) {
    let r = row;
    for (let mudou = true; mudou;) {
        mudou = false;
        for (const { c, h } of colocados) {
            if (bate({ ...card, row: r }, altura, c, h)) { r = c.row + h; mudou = true; }
        }
    }
    return r;
}

/** Cada card sobe até a menor linha onde não encosta em nenhum outro. */
export function compactar(cards, alturas) {
    const out = {};
    const colocados = [];
    emOrdem(cards).forEach(id => {
        const c = { ...cards[id], row: 0 };
        c.row = descer(c, 0, alturas[id], colocados);
        out[id] = c;
        colocados.push({ c, h: alturas[id] });
    });
    return out;
}

/**
 * Solta o card `id` em (col, row), limitado à grade. Quem estiver no caminho
 * desce para logo abaixo; em seguida tudo é compactado.
 */
export function posicionar(cards, alturas, id, col, row) {
    const mov = { ...cards[id], col: limitar(col, 0, COLUNAS - cards[id].w), row: Math.max(0, row) };
    const colocados = [{ c: mov, h: alturas[id] }];
    const out = { [id]: mov };
    emOrdem(cards).filter(x => x !== id).forEach(x => {
        const c = { ...cards[x] };
        c.row = descer(c, c.row, alturas[x], colocados);
        out[x] = c;
        colocados.push({ c, h: alturas[x] });
    });
    return compactar(out, alturas);
}

/** Muda largura (e altura, se informada) de um card, respeitando mínimo e máximo. */
export function redimensionar(cards, alturas, id, w, h) {
    const largura = limitar(Math.round(w), LARGURA_MIN[id], COLUNAS);
    const card = { ...cards[id], w: largura, h: h === null ? cards[id].h : Math.max(1, Math.round(h)) };
    const novas = { ...cards, [id]: card };
    const alt = { ...alturas, [id]: h === null ? alturas[id] : card.h };
    return posicionar(novas, alt, id, Math.min(card.col, COLUNAS - largura), card.row);
}

/**
 * Soltar com encaixe: espaço livre posiciona; sobre exatamente um card troca os dois
 * de lugar (o que encostar por causa de tamanhos diferentes desce); cobrir 2+ cards é recusado (null).
 */
export function colocar(cards, alturas, id, col, row) {
    const x = cards[id];
    const alvo = { ...x, col: limitar(col, 0, COLUNAS - x.w), row: Math.max(0, row) };
    const sob = Object.keys(cards).filter(k => k !== id && bate(alvo, alturas[id], cards[k], alturas[k]));
    if (!sob.length) return { tipo: 'livre', cards: compactar({ ...cards, [id]: alvo }, alturas) };
    if (sob.length > 1) return null;
    const y = sob[0];
    const cy = cards[y];
    if (x.col + cy.w > COLUNAS) return null;
    const novos = {
        ...cards,
        [id]: { ...x, col: Math.min(cy.col, COLUNAS - x.w), row: cy.row },
        [y]: { ...cy, col: x.col, row: x.row },
    };
    return { tipo: 'troca', cards: compactar(novos, alturas) }; // tamanhos diferentes: a compactação desce o que encostar
}

/** O layout original em módulos, a partir das alturas medidas (em linhas) de cada card. */
export function padraoPara(alt) {
    const topo = alt.identidade + alt.origem;
    return {
        retrato: { col: 0, row: 0, w: 3, h: topo },
        identidade: { col: 3, row: 0, w: 9, h: null },
        origem: { col: 3, row: alt.identidade, w: 9, h: null },
        vitais: { col: 0, row: topo, w: 6, h: null },
        combate: { col: 0, row: topo + alt.vitais, w: 6, h: null },
        atributos: { col: 6, row: topo, w: 6, h: null },
    };
}
