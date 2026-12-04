// core/geral-layout-faixas.js
// Candidata A — "Faixas": a aba Geral é uma pilha de faixas; cada faixa tem
// colunas que somam 12 doze-avos; cada coluna empilha cards. Não existe
// posição solta: não há buracos nem sobreposição. Sem DOM; testável em node.
//
// Estado: { v: 3, modelo: 'faixas', faixas: [{ cols: [{ w, ids: [...] }] }],
//           h: { id: px }, retrato: { z, x, y, r } }

import { COLUNAS, CARD_IDS, LARGURA_MIN, enquadramento, moldura } from './geral-layout-state.js';

export { COLUNAS, CARD_IDS, LARGURA_MIN };

const ALTURA_MIN_PX = 48;

const minCol = c => Math.max(...c.ids.map(i => LARGURA_MIN[i]));
const somaMin = f => f.cols.reduce((s, c) => s + minCol(c), 0);
const clone = v => structuredClone(v);

/** O layout original da ficha: retrato | identidade+origem, depois vitais+combate | atributos. */
export function padrao() {
    return {
        v: 3,
        modelo: 'faixas',
        faixas: [
            { cols: [{ w: 3, ids: ['retrato'] }, { w: 9, ids: ['identidade', 'origem'] }] },
            { cols: [{ w: 6, ids: ['vitais', 'combate'] }, { w: 6, ids: ['atributos'] }] },
        ],
        h: {},
        retrato: { z: 1, x: 0, y: 0, r: 0 },
    };
}

// Faz as larguras de uma faixa respeitarem os mínimos e somarem 12.
// Se os mínimos não cabem, as últimas colunas vão para uma faixa nova (devolvida em seguida).
function acertar(faixa) {
    const sobra = [];
    while (faixa.cols.length > 1 && somaMin(faixa) > COLUNAS) sobra.unshift(faixa.cols.pop());
    faixa.cols.forEach(c => {
        const w = Math.round(Number(c.w));
        c.w = Math.min(COLUNAS, Math.max(minCol(c), Number.isFinite(w) ? w : 0));
    });
    let soma = faixa.cols.reduce((s, c) => s + c.w, 0);
    while (soma > COLUNAS) {
        const c = faixa.cols.reduce((m, x) => (x.w - minCol(x) > m.w - minCol(m) ? x : m));
        c.w -= 1; soma -= 1;
    }
    if (soma < COLUNAS) faixa.cols.at(-1).w += COLUNAS - soma;
    return sobra.length ? [faixa, ...acertar({ cols: sobra })] : [faixa];
}

/** Aceita qualquer coisa vinda do save; sem `v:3` + `modelo:'faixas'` volta ao padrão. */
export function normalizar(raw) {
    if (raw?.v !== 3 || raw.modelo !== 'faixas' || !Array.isArray(raw.faixas)) return padrao();
    const vistos = new Set();
    let faixas = [];
    for (const f of raw.faixas) {
        const cols = [];
        for (const c of Array.isArray(f?.cols) ? f.cols : []) {
            const ids = (Array.isArray(c?.ids) ? c.ids : []).filter(i => CARD_IDS.includes(i) && !vistos.has(i) && vistos.add(i));
            if (ids.length) cols.push({ w: c.w, ids });
        }
        if (cols.length) faixas.push(...acertar({ cols }));
    }
    const faltam = CARD_IDS.filter(i => !vistos.has(i));
    if (faltam.length) faixas.push(...acertar({ cols: [{ w: COLUNAS, ids: faltam }] }));
    const h = {};
    for (const id of CARD_IDS) {
        const px = Math.round(Number(raw.h?.[id]));
        if (Number.isFinite(px) && px >= ALTURA_MIN_PX && px <= 4000) h[id] = px;
    }
    const r = raw.retrato;
    return { v: 3, modelo: 'faixas', faixas, h, retrato: { ...enquadramento(r?.z, r?.x, r?.y), r: moldura(r?.r) } };
}

function achar(l, id) {
    for (const f of l.faixas) for (const c of f.cols) if (c.ids.includes(id)) return { f, c };
    return null;
}

// Tira o card; coluna que esvazia devolve a largura ao vizinho, faixa vazia some.
function retirar(l, id) {
    const { f, c } = achar(l, id);
    c.ids.splice(c.ids.indexOf(id), 1);
    if (c.ids.length) return;
    const i = f.cols.indexOf(c);
    f.cols.splice(i, 1);
    if (f.cols.length) f.cols[Math.max(0, i - 1)].w += c.w;
    else l.faixas.splice(l.faixas.indexOf(f), 1);
}

// Tira `precisa` doze-avos das colunas com mais folga. false se não houver.
function ceder(f, precisa) {
    for (; precisa > 0; precisa--) {
        const c = f.cols.reduce((m, x) => (x.w - minCol(x) > m.w - minCol(m) ? x : m));
        if (c.w - minCol(c) < 1) return false;
        c.w -= 1;
    }
    return true;
}

/**
 * Move `id` para `destino`: { tipo: 'pilha' | 'coluna' | 'faixa', alvo: idDeUmCard, depois: bool }.
 * pilha = dentro da coluna do alvo; coluna = nova coluna ao lado da do alvo;
 * faixa = nova faixa acima/abaixo da do alvo. Devolve o mesmo objeto se o destino for impossível.
 */
export function mover(l, id, destino) {
    const { tipo, alvo, depois } = destino;
    if (alvo === id || !achar(l, id) || !achar(l, alvo)) return l;
    const n = clone(l);
    retirar(n, id);
    const { f, c } = achar(n, alvo);
    const d = depois ? 1 : 0;
    if (tipo === 'pilha') {
        c.ids.splice(c.ids.indexOf(alvo) + d, 0, id);
        if (c.w < minCol(c)) {
            const falta = minCol(c) - c.w;
            c.w += falta;
            const outros = { cols: f.cols.filter(x => x !== c) };
            if (!outros.cols.length || !ceder(outros, falta)) return l;
        }
    } else if (tipo === 'coluna') {
        const nova = { w: Math.max(LARGURA_MIN[id], 3), ids: [id] };
        if (!ceder(f, nova.w)) return l;
        f.cols.splice(f.cols.indexOf(c) + d, 0, nova);
    } else if (tipo === 'faixa') {
        n.faixas.splice(n.faixas.indexOf(f) + d, 0, { cols: [{ w: COLUNAS, ids: [id] }] });
    } else {
        return l;
    }
    n.faixas = n.faixas.flatMap(acertar);
    return n;
}

/** Move a fronteira entre a coluna i e a i+1 da faixa `fi` em doze-avos (delta pode ser negativo). */
export function mudarDivisor(l, fi, i, delta) {
    const f = l.faixas[fi];
    if (!f || !f.cols[i] || !f.cols[i + 1]) return l;
    const a = f.cols[i];
    const b = f.cols[i + 1];
    const d = Math.min(b.w - minCol(b), Math.max(minCol(a) - a.w, Math.round(delta)));
    if (!d) return l;
    const n = clone(l);
    n.faixas[fi].cols[i].w += d;
    n.faixas[fi].cols[i + 1].w -= d;
    return n;
}

/** Altura mínima do card em px (esticar o retrato, por exemplo). null ou valor pequeno = automática. */
export function definirAltura(l, id, px) {
    const n = clone(l);
    const v = Math.round(Number(px));
    if (px === null || !Number.isFinite(v) || v < ALTURA_MIN_PX) delete n.h[id];
    else n.h[id] = Math.min(v, 4000);
    return n;
}
