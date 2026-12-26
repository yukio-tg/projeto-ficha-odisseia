// Altura das caixas de texto que o jogador puxou pelo canto: vai no JSON da ficha
// e volta ao carregar. Só as que o jogador redimensionou (as que crescem sozinhas ficam de fora).
// A caixa é achada pelo data-field, pelo id ou, sem os dois (cartões da Besta),
// pelos data-*-id dos cartões em volta + a classe e a posição dela dentro do cartão.

const MARCA = 'alturaJogador';

export function chave(t) {
    if (t.dataset.field || t.id) return t.dataset.field || t.id;
    const ids = [];
    let dono = null;
    for (let el = t.parentElement; el; el = el.parentElement) {
        const proprios = Object.entries(el.dataset).filter(([k]) => /Id$/.test(k));
        if (proprios.length && !dono) dono = el;
        ids.unshift(...proprios.map(([k, v]) => `${k}:${v}`));
    }
    if (!dono) return null;
    const irmas = [...dono.querySelectorAll('textarea')].filter(x => x.className === t.className);
    return `${ids.join('/')}|${t.className}#${irmas.indexOf(t)}`;
}

/** Liga uma vez: soltar o mouse depois de puxar o canto de uma caixa marca a altura e pede para salvar. */
export function ligarAlturasTexto() {
    document.addEventListener('pointerdown', (e) => {
        if (e.target instanceof HTMLTextAreaElement) e.target._alturaAntes = e.target.offsetHeight;
    }, true);
    document.addEventListener('pointerup', (e) => {
        const t = e.target;
        if (!(t instanceof HTMLTextAreaElement) || !chave(t)) return;
        if (t._alturaAntes === undefined || t.offsetHeight === t._alturaAntes) return;
        t.dataset[MARCA] = '1';
        document.dispatchEvent(new Event('ficha:changed'));
    }, true);
}

/** { chave: "123px" } das caixas que o jogador redimensionou. */
export function serializarAlturasTexto() {
    const alturas = {};
    document.querySelectorAll(`textarea[data-altura-jogador]`).forEach(t => {
        const k = chave(t);
        if (k && t.style.height) alturas[k] = t.style.height;
    });
    return alturas;
}

/** Reaplica as alturas salvas; chamar depois que os cartões da ficha foram desenhados. */
export function restaurarAlturasTexto(alturas) {
    if (!alturas || typeof alturas !== 'object') return;
    document.querySelectorAll('textarea').forEach(t => {
        const h = alturas[chave(t)];
        // só "123px": o valor vem do arquivo da ficha
        if (typeof h !== 'string' || !/^\d+(\.\d+)?px$/.test(h)) return;
        t.style.height = h;
        t.dataset[MARCA] = '1';
    });
}
