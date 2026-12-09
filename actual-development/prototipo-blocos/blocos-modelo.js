// Modelo puro (sem DOM, testável em node). A lista é a única fonte da verdade.
// Cada bloco: { id, tipo, w, h }
//   w = largura desejada em doze-avos (o usuário escolhe)
//   h = altura MÍNIMA em passos de PASSO px, ou null = "do tamanho do conteúdo"
// A altura real nunca é menor que o conteúdo: o conteúdo manda, o usuário só pode pedir mais.
// A largura real nunca é menor que a largura mínima (em px) do tipo de conteúdo.

export const DOZE = 12;
export const PASSO = 4; // = altura de uma linha da grade, para alinhar fundos ao pixel
export const ALTURA_MAX = 400; // em passos (1600px)

export const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

/** Quantas colunas cabem: decidido pela largura do CONTAINER, não da janela. */
export const colunasPara = larg => (larg >= 900 ? 12 : larg >= 560 ? 6 : 2);

/** Largura (doze-avos) → colunas ocupadas na grade atual. */
export const spanEfetivo = (w, cols) => limitar(Math.round((w * cols) / DOZE), 1, cols);

/** Colunas ocupadas na grade atual → largura (doze-avos). */
export const larguraDeSpan = (span, cols) => limitar(Math.round((span * DOZE) / cols), 1, DOZE);

/** Menor número de colunas que dá `minPx` de largura, com colunas de `colPx` e espaço `gap`. */
export const spanMinimo = (minPx, colPx, gap) => Math.max(1, Math.ceil((minPx + gap) / (colPx + gap)));

/** Quantas linhas finas da grade (de `linha` px) um bloco de `px` de altura ocupa, contando o espaço abaixo. */
export const linhasPara = (px, linha, gap) => Math.ceil((px + gap) / linha);

/** Altura em px que o bloco ocupa: o conteúdo, ou o mínimo pedido se for maior. */
export const alturaFinal = (naturalPx, h) => Math.max(naturalPx, (h ?? 0) * PASSO);

/**
 * Auto-encaixe ao soltar ao lado (lateral) ou acima/abaixo de um bloco-alvo.
 * Tudo em colunas da grade atual.
 *   d, minD  — largura atual e mínima do bloco arrastado
 *   sa, minA — largura atual e mínima do alvo
 *   livre    — colunas vazias na linha do alvo (sem contar o arrastado)
 * Devolve { span, alvoSpan?, cabe }: a largura com que o arrastado vai cair e,
 * se precisou, a nova largura do alvo (que cede espaço até o mínimo dele).
 */
export function planejarEncaixe({ d, minD, sa, minA, livre, cols, lateral }) {
    const pouco = n => (n * DOZE) / cols <= 2; // sobra de até 2/12 = fresta inútil
    if (!lateral) {
        // empilhar: se a largura é quase a do alvo, alinha com ele
        return { span: sa >= minD && pouco(Math.abs(d - sa)) ? sa : d, cabe: true };
    }
    livre = Math.max(0, livre);
    if (d <= livre) return { span: pouco(livre - d) ? livre : d, cabe: true }; // cabe; fresta no fim é preenchida
    if (livre >= minD) return { span: livre, cabe: true };                     // encolhe para caber
    const cede = Math.max(0, sa - minA);
    if (livre + cede >= minD) {                                                // o alvo cede: dividem o espaço ao meio
        const span = Math.min(d, livre + cede, Math.max(minD, Math.floor((livre + sa) / 2)));
        return { span, alvoSpan: sa - (span - livre), cabe: true };
    }
    return { span: d, cabe: false };                                           // não cabe ao lado: vai descer
}

/** Tira `id` e reinsere na posição `para` da lista sem ele. Devolve a mesma lista se nada mudar. */
export function mover(lista, id, para) {
    const b = lista.find(x => x.id === id);
    if (!b) return lista;
    const sem = lista.filter(x => x !== b);
    sem.splice(limitar(para, 0, sem.length), 0, b);
    return sem.every((x, i) => x === lista[i]) ? lista : sem;
}

/** Aceita qualquer coisa vinda do save; inválido volta ao padrão. Ids repetidos e tipos desconhecidos são descartados. */
export function normalizar(raw, padrao, tipos) {
    if (!Array.isArray(raw) || !raw.length) return structuredClone(padrao);
    const vistos = new Set();
    const out = [];
    for (const b of raw) {
        const w = Math.round(Number(b?.w));
        if (typeof b?.id !== 'string' || vistos.has(b.id) || !tipos.includes(b?.tipo) || !Number.isFinite(w)) continue;
        const hn = Math.round(Number(b.h));
        vistos.add(b.id);
        out.push({ id: b.id, tipo: b.tipo, w: limitar(w, 1, DOZE), h: b.h == null || !Number.isFinite(hn) ? null : limitar(hn, 1, ALTURA_MAX) });
    }
    return out.length ? out : structuredClone(padrao);
}
