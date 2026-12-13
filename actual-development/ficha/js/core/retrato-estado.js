// core/retrato-estado.js
// Modelo puro do retrato da aba Geral (sem DOM; testável em node): enquadramento, arredondamento e moldura.
// Vai no save da ficha dentro de layoutGeral.retrato (o nome ficou da época da Geral em blocos).

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;

const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Enquadramento: zoom 1..3 e o ponto de foco da imagem em % (0..100 em cada eixo).
 * O foco fica no mesmo lugar relativo da moldura (object-position + transform-origin), então
 * qualquer parte da imagem pode ser enquadrada e nunca sobra espaço vazio.
 * Saves antigos guardavam deslocamento x/y (de −lim a +lim, lim = (z − 1) × 50); viram o foco equivalente.
 */
export function enquadrar(r) {
    const z = limitar(Number.isFinite(r?.z) ? r.z : 1, ZOOM_MIN, ZOOM_MAX);
    const pct = (foco, antigo) => {
        if (Number.isFinite(foco)) return limitar(foco, 0, 100);
        if (Number.isFinite(antigo) && z > 1) return limitar(50 - antigo / (z - 1), 0, 100);
        return 50;
    };
    return { z, fx: pct(r?.fx, r?.x), fy: pct(r?.fy, r?.y) };
}

/** Tipos de moldura, na ordem do pop-up. Desconhecida (ou a Cravejada, 'martelada', que saiu) vira a Clássica. */
// ids gravados nas fichas; os nomes mostrados mudaram (dupla = Filigrana, contas = Folhagem)
export const MOLDURAS = ['nenhuma', 'classica', 'dupla', 'contas', 'reliquia', 'arcana'];
export const tipoMoldura = m => (MOLDURAS.includes(m) ? m : 'classica');

/** Arredondamento em % (0 = quadrada, 100 = oval/círculo). */
export function moldura(r) {
    return Number.isFinite(r) ? limitar(r, 0, 100) : 0;
}

/** Aceita qualquer coisa vinda do save (ou nada) e devolve um retrato válido. */
export const normalizarRetrato = r => ({ ...enquadrar(r), r: moldura(r?.r), m: tipoMoldura(r?.m) });
