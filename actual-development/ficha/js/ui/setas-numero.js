// ui/setas-numero.js — Setas de somar e tirar 1 nos números do topo (PT, Limite Arcano e DT SAB), no lugar das do navegador.

/** Põe o par de setas em cada número. O aviso leva `manual`, porque a seta vale como digitar (main.js). */
export function initSetasNumero() {
    for (const input of document.querySelectorAll('.total-pt input[data-field]')) {
        const par = document.createElement('span');
        par.className = 'com-setas';
        input.before(par);
        par.append(input);
        for (const [classe, passo, texto] of [['seta-mais', 1, 'Somar 1'], ['seta-menos', -1, 'Tirar 1']]) {
            const seta = document.createElement('button');
            seta.type = 'button';
            seta.className = classe;
            seta.tabIndex = -1; // no teclado, as setas do próprio campo já fazem isso
            seta.setAttribute('aria-label', texto);
            seta.addEventListener('mousedown', e => e.preventDefault()); // o campo não perde o foco
            seta.addEventListener('click', () => {
                if (input.readOnly || input.disabled) return;
                input.stepUp(passo);
                for (const tipo of ['input', 'change']) input.dispatchEvent(new CustomEvent(tipo, { bubbles: true, detail: { manual: true } }));
            });
            par.append(seta);
        }
    }
}
