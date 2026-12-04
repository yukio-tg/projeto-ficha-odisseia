// Barra de atalhos do celular: o jogador escolhe quais abas ficam na barra e a ordem.
// A escolha fica salva neste aparelho (localStorage). Padrão: Ficha, Combate, Magia, Habilidades.

const CHAVE = 'odisseia:barra-celular';
export const MAX_ATALHOS = 4;
export const PADRAO = ['mesa', 'combate', 'magias', 'habilidades'];

// Todas as abas que podem ser atalho (nome curto cabe na barra).
export const ABAS = {
    mesa:        { nome: 'Ficha',       icone: 'person' },
    pericias:    { nome: 'Perícias',    icone: 'tune' },
    combate:     { nome: 'Combate',     icone: 'swords' },
    habilidades: { nome: 'Habilidades', icone: 'star' },
    magias:      { nome: 'Magia',       icone: 'auto_stories' },
    inventario:  { nome: 'Inventário',  icone: 'backpack' },
    besta:       { nome: 'Besta',       icone: 'pets' },
    anotacoes:   { nome: 'Notas',       icone: 'edit_note' },
};

export function ler() {
    try {
        const bruto = JSON.parse(localStorage.getItem(CHAVE) || 'null');
        if (Array.isArray(bruto)) return limpar(bruto);
    } catch { /* valor inválido: usa o padrão */ }
    return [...PADRAO];
}

export function gravar(lista) {
    try { localStorage.setItem(CHAVE, JSON.stringify(limpar(lista))); } catch { /* sem storage */ }
}

export function restaurar() {
    try { localStorage.removeItem(CHAVE); } catch { /* sem storage */ }
    return [...PADRAO];
}

/** Só abas conhecidas, sem repetir, no máximo MAX_ATALHOS, ao menos uma. */
export function limpar(lista) {
    const vistos = [];
    for (const id of lista) {
        if (ABAS[id] && !vistos.includes(id)) vistos.push(id);
    }
    const final = vistos.slice(0, MAX_ATALHOS);
    return final.length ? final : [...PADRAO];
}
