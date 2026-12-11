// ui/identidade.js
// Vida visual dos campos de identidade, só por atributos que o CSS (css/identidade.css) usa:
//  - Classe conhecida: ícone dela antes do texto (data-ico no fieldset do campo).
//  - Alinhamento = divindade conhecida: texto com o gradiente dela e barra de Fé animada (data-deusa).
// Os nomes continuam livres; só os que o sistema conhece ganham o visual.

import { normalizar } from '../core/utils.js';
import { CLASSES_PADRAO, ALINHAMENTOS_PADRAO } from '../config/classes.js';

const CLASSES = new Map(CLASSES_PADRAO.map(c => [normalizar(c), normalizar(c)]));
const DEUSAS = new Set(ALINHAMENTOS_PADRAO.map(normalizar));

const campo = nome => document.querySelector(`[data-field="${nome}"]`);

function atualizar() {
    const classe = campo('classe-nome');
    if (classe) {
        const chave = CLASSES.get(normalizar(classe.value));
        const fs = classe.closest('fieldset') || classe.parentElement;
        if (chave) {
            fs.dataset.ico = chave;
            fs.style.setProperty('--ico', `url(/image/${chave}.svg)`);
        } else {
            delete fs.dataset.ico;
            fs.style.removeProperty('--ico');
        }
    }

    const alin = campo('alinhamento-nome');
    if (alin) {
        const chave = normalizar(alin.value);
        const deusa = DEUSAS.has(chave) ? chave : '';
        if (deusa) alin.dataset.deusa = deusa; else delete alin.dataset.deusa;
        const fe = document.querySelector('.vital-card-fe');
        if (fe) { if (deusa) fe.dataset.deusa = deusa; else delete fe.dataset.deusa; }
    }
}

export function initIdentidade() {
    ['input', 'change', 'ficha:loaded', 'ficha:changed'].forEach(ev => document.addEventListener(ev, atualizar));
    atualizar();
    // Ficha carregada/restaurada preenche os campos sem disparar evento: confere de novo.
    setTimeout(atualizar, 300);
    setTimeout(atualizar, 1500);
}
