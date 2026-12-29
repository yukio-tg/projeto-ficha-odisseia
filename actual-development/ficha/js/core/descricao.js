import { escapeHtml } from './utils.js';

// Cor de cada dado pelo grau (pericias.css, .dado-fonte[data-level]); o d20 fica na cor do texto em volta.
const GRAU_DADO = { 4: 1, 6: 2, 8: 3, 10: 4, 12: 5 };

// ── Recursos: "8 PM", "+2d8 PV máximos", "10 pontos de vida", "RD 10" saem inteiros na cor do recurso ──
// A sigla vale só em maiúsculas; "mana", "vida", "treino" e "fé" só com "pontos de" ou um número antes. Cores em theme.js (COR_RECURSO).
const NOMES = '(?<pm>PMs?|mana)|(?<pv>PVs?|vida)|(?<fe>F[EÉ])|(?<pt>PTs?|treino)|(?<la>LA|limites? arcanos?)|(?<rd>RD|redu(?:ção|ções) de danos?)';
const QUALIDADE = '(?:máxim[oa]s?|mínim[oa]s?|total|totais|temporári[oa]s?|permanentes?|atual|atuais|extras?|adicional|adicionais|restantes?|inicial|iniciais|mágic[oa]s?|mundan[oa]s?)(?!\\p{L})';
const DADO = '\\d*[dD](?:4|6|8|10|12|20)(?!\\d)';
const NUMERO = `(?:${DADO}|\\d+(?:[.,]\\d+)?%?|[¼½¾⅓⅔])`;
const CONTA = `(?:[+−-] ?)?${NUMERO}(?: ?[+−×-] ?(?:${NUMERO}|(?:FOR|DES|CON|INT|SAB|CAR)(?!\\p{L})))*`;
const LIGACAO = '(?:de|em|d[oa]s?|n[oa]s?)';
// número antes ("20% de seus PM", "10 pontos de RD") ou depois ("RD 10", "FÉ em mais 5", "PV para 150"); com número antes, o de depois é de outra coisa
const RECURSO = new RegExp(
    `(?<![\\p{L}\\d.,])(?<antes>${CONTA} (?:a mais )?(?:${LIGACAO} )?(?:(?:seu|sua)s? )?)?(?:pontos? (?:${QUALIDADE} )?${LIGACAO} )?(?:${NOMES})(?!\\p{L})(?: ${QUALIDADE})*`
    + `(?<depois>:? ?(?:em (?:mais |menos )?|(?:de ${CONTA} )?para )?${CONTA}(?![\\p{L}\\d]))?`, 'giu');

function colorirRecursos(html) {
    return html.replace(RECURSO, (tudo, ...resto) => {
        const { antes, depois, ...nomes } = resto.at(-1);
        const [id, nome] = Object.entries(nomes).find(([, n]) => n);
        if (!/^\p{Lu}{2}s?$/u.test(nome) && !nome.includes(' ') && !antes && !/pontos? /i.test(tudo)) return tudo;
        const fim = antes && depois ? depois : '';
        return `<span class="recurso" data-recurso="${id}">${tudo.slice(0, tudo.length - fim.length)}</span>${fim}`;
    });
}

/** Conta com dado é escrita junta, como texto: "2d8 + 3" → "2d8+3", "+ 1d4" → "+1d4". Travessão solto fica. */
function juntarContas(texto) {
    return texto
        .replace(new RegExp(`(?<![\\p{L}\\d])${DADO}(?: ?[+−×-] ?(?:${NUMERO}|\\p{Lu}{2,}))+`, 'gu'), conta => conta.replace(/ /g, ''))
        .replace(new RegExp(`([+−×]|(?<=[\\d)\\p{Lu},;:(] ?)-) +(?=${DADO})`, 'gu'), '$1')
        .replace(new RegExp(`(?<=[\\d)]|\\p{Lu}{2}) ([+−×-])(?=${DADO})`, 'gu'), '$1');
}

/** Dentro da linha: **negrito**, *itálico*, recursos na cor deles e dados ("d20", "1d10", "2D6") como ícones da fonte Odisseia Dados. */
export function enfeitarLinha(texto) {
    const html = escapeHtml(juntarContas(String(texto ?? '')))
        .replace(/\*\*(?=\S)(.+?)\*\*(?!\*)/g, '<strong>$1</strong>')
        // asterisco colado no texto dos dois lados: "2 * 3" e "2*3*4" ficam como estão
        .replace(/(^|[^\wÀ-ú*])\*(?=[^\s*])([^*]*[^\s*])\*(?![\wÀ-ú*])/g, '$1<em>$2</em>');
    return colorirRecursos(html)
        .replace(/(^|[^\wÀ-ú])(\d*)d(4|6|8|10|12|20)(?![\wÀ-ú])/gi, (tudo, antes, qtd, faces, pos, linha) => {
            // "1d4" é só "d4"; o multiplicador vai na frente, no tamanho do texto e na cor do dado
            const mult = qtd && qtd !== '1' ? `<span class="dado-mult">${qtd}</span>` : '';
            const grau = GRAU_DADO[faces] ? ` data-level="${GRAU_DADO[faces]}"` : '';
            // o desenho tem folga dos lados: some onde o sinal da conta encosta nele
            const cola = (!mult && /[+\-−×%/]/.test(antes) ? ' dado-cola-antes' : '') + (/[+\-−×%/]/.test(linha[pos + tudo.length] || '') ? ' dado-cola-depois' : '');
            // U+2060: a linha não quebra entre o "-" e o dado
            return `${antes === '-' ? '-\u2060' : antes}<span class="dado-fonte${cola}"${grau}>${mult}d${faces}</span>`;
        });
}

/** A ficha guarda uma cópia do texto da magia: se a cópia só difere do livro na formatação (negrito, tópicos, linhas), vale a do livro. */
export function comFormatoDoLivro(salvo, livro) {
    const semMarcas = t => (t || '').replace(/\*\*|^[ \t]*- /gm, '').replace(/\s+/g, ' ').trim();
    const formatado = /\*\*|^[ \t]*[-•*] /m.test(salvo || ''); // o que o jogador formatou fica como está
    return livro && !formatado && semMarcas(salvo) === semMarcas(livro) ? livro : salvo;
}

/** Texto de descrição em HTML: linhas "- texto" (ou "• texto", "* texto") viram tópicos com recuo; o resto, parágrafos. */
export function formatarDescricao(texto) {
    let html = '';
    let lista = false;
    for (const linha of (texto || '').split('\n')) {
        const topico = linha.match(/^\s*[-•*]\s+(.*)$/);
        if (topico && !lista) { html += '<ul>'; lista = true; }
        if (!topico && lista) { html += '</ul>'; lista = false; }
        if (topico) html += `<li>${enfeitarLinha(topico[1])}</li>`;
        else if (linha.trim()) html += `<p>${enfeitarLinha(linha.trim())}</p>`;
    }
    return lista ? html + '</ul>' : html;
}
