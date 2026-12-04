// core/geral-layout-fluxo.js
// Motor "fluxo" da aba Geral (sem DOM; testável em node). Veio do protótipo
// actual-development/prototipo-blocos/blocos-modelo.js.
//
// A lista é a única fonte da verdade: a ordem é a ordem do fluxo na grade.
// Cada card: { id, w, h }
//   w = largura desejada em doze-avos
//   h = altura MÍNIMA em passos de PASSO px, ou null = "do tamanho do conteúdo"
// A altura real nunca é menor que o conteúdo, e a largura real nunca é menor
// que a largura mínima (em px) do card.
//
// Estado salvo: { v: 4, modelo: 'fluxo', lista: [...], retrato: { z, x, y, r } }

import { enquadramento, moldura } from './geral-layout-state.js';

export const DOZE = 12;
export const PASSO = 4; // = altura de uma linha da grade, para alinhar fundos ao pixel
export const ALTURA_MAX = 400; // em passos (1600px)

/** Os cards da aba, na ordem padrão: largura mínima em px e largura padrão em doze-avos. */
export const CARDS = {
    retrato: { minPx: 160, w: 3 },
    nome: { minPx: 240, w: 9 },
    identidade: { minPx: 240, w: 9 },
    origem: { minPx: 280, w: 9 },
    vitais: { minPx: 240, w: 6 },
    combate: { minPx: 240, w: 6 },
    atributos: { minPx: 390, w: 6 }, // o radar não encolhe abaixo de ~360px
};
export const IDS = Object.keys(CARDS);

export const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

/** Quantas colunas cabem: decidido pela largura do CONTAINER, não da janela. */
export const colunasPara = larg => (larg >= 900 ? 12 : larg >= 560 ? 6 : 2);

/** Largura (doze-avos) → colunas ocupadas na grade atual. */
export const spanEfetivo = (w, cols) => limitar(Math.round((w * cols) / DOZE), 1, cols);

/** Colunas ocupadas na grade atual → largura (doze-avos). */
export const larguraDeSpan = (span, cols) => limitar(Math.round((span * DOZE) / cols), 1, DOZE);

/** Menor número de colunas que dá `minPx` de largura, com colunas de `colPx` e espaço `gap`. */
export const spanMinimo = (minPx, colPx, gap) => Math.max(1, Math.ceil((minPx + gap) / (colPx + gap)));

/** Quantas linhas finas da grade (de `linha` px) um card de `px` de altura ocupa, contando o espaço abaixo. */
export const linhasPara = (px, linha, gap) => Math.ceil((px + gap) / linha);

/** Altura em px que o card ocupa: o conteúdo, ou o mínimo pedido se for maior. */
export const alturaFinal = (naturalPx, h) => Math.max(naturalPx, (h ?? 0) * PASSO);

/**
 * Auto-encaixe ao soltar ao lado (lateral) ou acima/abaixo de um card-alvo. Tudo em colunas da grade atual.
 *   d, minD  — largura atual e mínima do card arrastado
 *   sa, minA — largura atual e mínima do alvo
 *   livre    — colunas vazias na linha do alvo (sem contar o arrastado)
 * Devolve { span, alvoSpan?, cabe }: a largura com que o arrastado vai cair e,
 * se precisou, a nova largura do alvo (que cede espaço; os dois dividem a linha).
 */
export function planejarEncaixe({ d, minD, sa, minA, livre, cols, lateral }) {
    const pouco = n => (n * DOZE) / cols <= 2; // sobra de até 2/12 = fresta inútil
    if (!lateral) return { span: sa >= minD && pouco(Math.abs(d - sa)) ? sa : d, cabe: true }; // empilhar: alinha se for quase igual
    livre = Math.max(0, livre);
    if (d <= livre) return { span: pouco(livre - d) ? livre : d, cabe: true };
    if (livre >= minD) return { span: livre, cabe: true };
    const cede = Math.max(0, sa - minA);
    if (livre + cede >= minD) {
        const span = Math.min(d, livre + cede, Math.max(minD, Math.floor((livre + sa) / 2)));
        return { span, alvoSpan: sa - (span - livre), cabe: true };
    }
    return { span: d, cabe: false };
}

/** Tira `id` e reinsere na posição `para` da lista sem ele. Devolve a mesma lista se nada mudar. */
export function mover(lista, id, para) {
    const b = lista.find(x => x.id === id);
    if (!b) return lista;
    const sem = lista.filter(x => x !== b);
    sem.splice(limitar(para, 0, sem.length), 0, b);
    return sem.every((x, i) => x === lista[i]) ? lista : sem;
}

export function padrao() {
    return { v: 4, modelo: 'fluxo', lista: IDS.map(id => ({ id, w: CARDS[id].w, h: null })), retrato: { z: 1, x: 0, y: 0, r: 0 } };
}

/**
 * Aceita qualquer coisa vinda do save. Layouts de outros modelos (faixas, módulos)
 * voltam ao padrão, mas o enquadramento do retrato é mantido. Cards desconhecidos
 * ou repetidos saem; cards que faltam entram no fim com a largura padrão.
 */
export function normalizar(raw) {
    const r = raw?.retrato;
    const retrato = { ...enquadramento(r?.z, r?.x, r?.y), r: moldura(r?.r) };
    if (raw?.v !== 4 || raw.modelo !== 'fluxo' || !Array.isArray(raw.lista)) return { ...padrao(), retrato };
    const vistos = new Set();
    const lista = [];
    for (const b of raw.lista) {
        if (!IDS.includes(b?.id) || vistos.has(b.id)) continue;
        vistos.add(b.id);
        const w = Math.round(Number(b.w));
        const h = Math.round(Number(b.h));
        lista.push({
            id: b.id,
            w: Number.isFinite(w) ? limitar(w, 1, DOZE) : CARDS[b.id].w,
            h: b.h == null || !Number.isFinite(h) ? null : limitar(h, 1, ALTURA_MAX),
        });
    }
    IDS.filter(id => !vistos.has(id)).forEach(id => lista.push({ id, w: CARDS[id].w, h: null }));
    return { v: 4, modelo: 'fluxo', lista, retrato };
}
