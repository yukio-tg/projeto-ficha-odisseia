// Lampejo: um brilho de meio segundo que cresce e some nas palavras que acabaram de mudar.
'use strict';

/** As palavras de `el`, cada uma com o pedaço de texto da página em que está. */
function palavras(el) {
    const textos = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), achadas = [];
    while (textos.nextNode()) {
        const no = textos.currentNode;
        for (const m of no.data.matchAll(/\S+/g)) achadas.push({ no, de: m.index, ate: m.index + m[0].length, texto: m[0] });
    }
    return achadas;
}

/** O que está escrito agora em cada elemento; `lampejar` compara com isto depois da mudança. */
export const fotografar = els => new Map(Array.from(els, el => [el, palavras(el).map(p => p.texto)]));

/** Posições de `novas` que não vêm de `antigas`, na mesma ordem (a maior sequência em comum fica de fora). */
export function indicesNovos(antigas, novas) {
    let inicio = 0, fim = 0;
    while (inicio < Math.min(antigas.length, novas.length) && antigas[inicio] === novas[inicio]) inicio++;
    while (fim < Math.min(antigas.length, novas.length) - inicio && antigas.at(-1 - fim) === novas.at(-1 - fim)) fim++;
    const a = antigas.slice(inicio, antigas.length - fim), b = novas.slice(inicio, novas.length - fim);
    const comum = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) comum[i][j] = a[i] === b[j] ? comum[i + 1][j + 1] + 1 : Math.max(comum[i + 1][j], comum[i][j + 1]);
    const mudou = [];
    for (let i = 0, j = 0; j < b.length;) {
        if (i < a.length && a[i] === b[j]) { i++; j++; }
        else if (i < a.length && comum[i + 1][j] >= comum[i][j + 1]) i++;
        else mudou.push(inicio + j++);
    }
    return mudou;
}

const BRILHO = [{
    offset: .5, color: 'var(--detalhe)',
    backgroundColor: 'color-mix(in srgb, var(--detalhe) 26%, transparent)',
    boxShadow: '0 0 10px 5px color-mix(in srgb, var(--detalhe) 26%, transparent)',
}];

/** Brilha o que mudou desde a foto. A marca em volta das palavras sai sozinha no fim. */
export function lampejar(foto) {
    foto.forEach((antigas, el) => {
        if (!el.getClientRects().length) return;
        const agora = palavras(el), trechos = [];
        indicesNovos(antigas, agora.map(p => p.texto)).forEach(i => {
            const { no, de, ate } = agora[i], ultimo = trechos.at(-1);
            if (ultimo?.no === no && ultimo.i === i - 1) Object.assign(ultimo, { ate, i });
            else trechos.push({ no, de, ate, i });
        });
        // do fim para o começo: cortar um texto não desloca o que vem antes
        trechos.reverse().forEach(({ no, de, ate }) => {
            const trecho = document.createRange(), marca = document.createElement('span');
            marca.className = 'lampejo';
            trecho.setStart(no, de);
            trecho.setEnd(no, ate);
            trecho.surroundContents(marca);
            marca.animate(BRILHO, { duration: 500, easing: 'ease-in-out' }).finished.then(() => {
                const pai = marca.parentNode;
                marca.replaceWith(...marca.childNodes);
                pai?.normalize();
            }, () => {});
        });
    });
}
