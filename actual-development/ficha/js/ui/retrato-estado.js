// ui/retrato-estado.js
// Enquadramento, arredondamento e moldura do retrato da aba Geral: aplica no #retrato-area,
// entrega ao pop-up (ui/retrato-viewer.js) e vai no save da ficha (sheet-serializer: layoutGeral).

import { normalizarRetrato } from '../core/retrato-estado.js';

let retrato = normalizarRetrato();

function aplicar() {
    const area = document.getElementById('retrato-area');
    if (!area) return;
    area.style.setProperty('--retrato-z', String(retrato.z));
    area.style.setProperty('--retrato-fx', `${retrato.fx}%`);
    area.style.setProperty('--retrato-fy', `${retrato.fy}%`);
    area.style.setProperty('--retrato-raio', `${retrato.r / 2}%`);
    area.dataset.moldura = retrato.m;
}

export const initRetratoEstado = () => aplicar();

/** Estado para o save. */
export const getGeralLayoutState = () => ({ retrato: { ...retrato } });

/** Aplicado pelo restore da ficha. Sem argumento (ficha nova), volta ao padrão. */
export function setGeralLayoutState(raw) {
    retrato = normalizarRetrato(raw?.retrato);
    aplicar();
}

export const getRetrato = () => ({ ...retrato });

/** Grava o enquadramento, reaplica e dispara o autosave. */
export function setRetrato(e) {
    retrato = normalizarRetrato(e);
    aplicar();
    // mesmo evento de um campo editado: dispara o autosave da ficha
    document.getElementById('retrato-area')?.dispatchEvent(new Event('input', { bubbles: true }));
}
