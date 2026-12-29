// core/custo-poder.js — O custo de uma habilidade: "-8 PM", "-2 PV", "-1 FÉ", "Varia PM da Besta"...

const RECURSO = /(?<!\p{L})(PM|PV|F[EÉ])(?!\p{L})/iu;

/** Tira os parênteses e, se o texto não diz PM, PV nem FE, conclui com PM. Vazio continua vazio. */
export function completarCusto(texto) {
    const custo = String(texto ?? '').replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
    return !custo || RECURSO.test(custo) ? custo : `${custo} PM`;
}

/** Alquebrado: o primeiro gasto de PM do texto fica 1 maior. Ganho ("+5 PM"), PM máximo e PM da Besta não são gasto do personagem. */
export function comPmAMais(texto) {
    return String(texto ?? '').replace(/(?<![+\d]\s*)([1-9]\d*)(?=\s*PM(?!\p{L}|\s+(?:m[áa]x|da Besta)))/iu, n => Number(n) + 1);
}

/** 'pm', 'pv' ou 'fe': o primeiro recurso citado no custo (PM se nenhum). Dá a cor da etiqueta. */
export function recursoDoCusto(texto) {
    return (String(texto ?? '').match(RECURSO)?.[1] || 'pm').toLowerCase().replace('é', 'e');
}
