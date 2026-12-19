import { escapeHtml } from './utils.js';

/** Texto de descrição em HTML: linhas "- texto" (ou "• texto") viram tópicos com recuo; o resto, parágrafos. */
export function formatarDescricao(texto) {
    let html = '';
    let lista = false;
    for (const linha of (texto || '').split('\n')) {
        const topico = linha.match(/^\s*[-•]\s+(.*)$/);
        if (topico && !lista) { html += '<ul>'; lista = true; }
        if (!topico && lista) { html += '</ul>'; lista = false; }
        if (topico) html += `<li>${escapeHtml(topico[1])}</li>`;
        else if (linha.trim()) html += `<p>${escapeHtml(linha.trim())}</p>`;
    }
    return lista ? html + '</ul>' : html;
}
