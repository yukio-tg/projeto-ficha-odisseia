import { pesoRank } from './grimorio-acesso.js';

function melhores(entradas, valor, limite) {
    return entradas
        .filter(e => e.visivel && e.podeAdicionar)
        .sort((a, b) => valor(b) - valor(a) || a.nome.localeCompare(b.nome, 'pt'))
        .slice(0, limite);
}

export function selecionarSugestoes(catalogo) {
    const { poderes, magias, itens, aspectos } = catalogo;
    const bio = aspectos.filter(e => e.grupo === 'bio' && ['Ofensivo', 'Defensivo'].includes(e.sub));
    return [
        ...melhores(poderes, e => Number(e.raw.ptCost) || 0, 4),
        ...melhores(magias, e => e.ordem[2], 2),
        ...melhores(itens, e => e.ordem[0], 2),
        ...melhores(bio, e => pesoRank(e.raw.nivel), 2),
    ];
}
