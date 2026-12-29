// ui/editar-no-lugar.js — Texto de leitura que vira campo ali mesmo, com a mesma letra, e volta a ser leitura ao sair.
'use strict';

export const emEdicao = el => el?.contentEditable === 'plaintext-only';

/**
 * Abre os `campos` ([{ el, texto, linhas }]) de `raiz` para edição. Eles fecham juntos quando o foco sai de `raiz`.
 * `texto` é o que foi escrito, sem formatação. Enter e Esc terminam; com `linhas`, Enter pula linha.
 * `foco`: o campo que recebe o cursor, em `ponto` ({ x, y } da tela) ou, sem ele, com tudo selecionado.
 * `aoDigitar(el, texto)` vem a cada mudança, então nada se perde se a ficha for salva no meio; `aoSair()`, no fim.
 */
export function editarNoLugar(raiz, campos, { foco = campos[0].el, ponto, aoDigitar, aoSair }) {
    if (emEdicao(foco)) return;
    const fim = new AbortController(), ouvir = (el, evento, faz) => el.addEventListener(evento, faz, { signal: fim.signal });
    for (const { el, texto, linhas } of campos) {
        el.textContent = texto;
        el.contentEditable = 'plaintext-only';
        ouvir(el, 'input', e => {
            e.stopPropagation();
            const novo = linhas ? el.innerText.trim() : el.innerText.replace(/\s+/g, ' ').trim();
            if (!novo) el.textContent = ''; // o navegador deixa uma quebra no campo apagado, e a dica não voltaria
            aoDigitar(el, novo);
        });
        ouvir(el, 'keydown', e => {
            if (e.isComposing || !(e.key === 'Escape' || (e.key === 'Enter' && !linhas))) return;
            e.preventDefault();
            e.stopPropagation();
            el.blur();
        });
    }
    ouvir(raiz, 'focusout', e => {
        if (raiz.contains(e.relatedTarget)) return;
        fim.abort();
        for (const { el } of campos) el.removeAttribute('contenteditable');
        aoSair();
    });
    foco.focus({ preventScroll: true });
    const cursor = getSelection(), onde = ponto && document.caretRangeFromPoint?.(ponto.x, ponto.y);
    cursor.selectAllChildren(foco);
    if (onde && foco.contains(onde.startContainer)) cursor.collapse(onde.startContainer, onde.startOffset);
    else if (ponto) cursor.collapseToEnd();
}
