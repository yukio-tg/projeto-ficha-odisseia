import { escapeHtml } from './utils.js';

// Cor de cada dado pelo grau (pericias.css, .dado-fonte[data-level]); o d20 fica na cor do texto em volta.
const GRAU_DADO = { 4: 1, 6: 2, 8: 3, 10: 4, 12: 5 };

/** Dentro da linha: **negrito** e dados ("d20", "1d10", "2D6") como ícones da fonte Odisseia Dados. */
function enfeitarLinha(texto) {
    return escapeHtml(texto)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^\wÀ-ú])(\d*)d(4|6|8|10|12|20)(?![\wÀ-ú])/gi, (_, antes, qtd, faces) => {
            // "1d4" é só "d4"; o multiplicador vai na frente, no tamanho do texto e na cor do dado
            const mult = qtd && qtd !== '1' ? `<span class="dado-mult">${qtd}</span>` : '';
            const grau = GRAU_DADO[faces] ? ` data-level="${GRAU_DADO[faces]}"` : '';
            return `${antes}<span class="dado-fonte"${grau}>${mult}d${faces}</span>`;
        });
}

/** Texto de descrição em HTML: linhas "- texto" (ou "• texto") viram tópicos com recuo; o resto, parágrafos. */
export function formatarDescricao(texto) {
    let html = '';
    let lista = false;
    for (const linha of (texto || '').split('\n')) {
        const topico = linha.match(/^\s*[-•]\s+(.*)$/);
        if (topico && !lista) { html += '<ul>'; lista = true; }
        if (!topico && lista) { html += '</ul>'; lista = false; }
        if (topico) html += `<li>${enfeitarLinha(topico[1])}</li>`;
        else if (linha.trim()) html += `<p>${enfeitarLinha(linha.trim())}</p>`;
    }
    return lista ? html + '</ul>' : html;
}
