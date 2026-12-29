// ui/controles-poder.js — Controles dos poderes que pedem mais do que um seletor simples.
// Cada controle lê e escreve só `card.dataset.escolha`; o efeito sai dela em core/efeitos-passivos.js.

import { escapeHtml } from '../core/utils.js';
import { calcularVitais } from '../core/calculation.js';
import { rotuloCampo } from '../core/incrementos.js';
import { trocaDoPoder, pontosTrocados, magiasDoCetro, partesDaFavorita } from '../core/efeitos-passivos.js';
import { beneficioFavorita, MULTIPLICADORES_LA, EFEITOS_OPUS, lerReceitaOpus } from '../core/magias-poderes.js';
import { getMagiasArcanas } from './magias.js';
import { nomeDoPoderNoCartao } from './powers.js';

/** Seletor com rótulo. `opcoes`: textos ou pares [valor, texto]. */
export function seletor(campo, rotulo, opcoes, valor, vazio = '— escolha —') {
    const itens = [['', vazio], ...opcoes.map(o => (Array.isArray(o) ? o : [o, o]))]
        .map(([v, t]) => `<option value="${escapeHtml(v)}"${v === (valor || '') ? ' selected' : ''}>${escapeHtml(t)}</option>`);
    return `<label>${escapeHtml(rotulo)}<select class="combat-select combat-select--sm" data-campo="${campo}">${itens.join('')}</select></label>`;
}

const nomesArcanos = () => [...new Set(getMagiasArcanas().map(m => m.nome))];
const SEM_ARCANA = '— adicione uma magia de Arcanismo —';
const valorDe = (caixa, campo) => caixa.querySelector(`[data-campo="${campo}"]`)?.value || '';

// `html` monta, `ler` devolve a escolha nova (undefined = não mudou), `depois` atualiza sem refazer.
const CONTROLES = {
    'troca': {
        html(card) {
            const [de, para] = trocaDoPoder(nomeDoPoderNoCartao(card)).map(c => rotuloCampo(c).rotulo);
            return `<label>Trocar <input type="number" min="0" step="1" inputmode="numeric" class="combat-input" data-campo="pontos" placeholder="0" aria-label="Trocar ${de} por ${para}"> ${de} por ${para}</label>
                <span class="poder-controle__nota" role="status"></span>`;
        },
        ler: caixa => String(Math.max(0, parseInt(valorDe(caixa, 'pontos'), 10) || 0) || ''),
        depois(caixa, card) {
            const campo = caixa.querySelector('[data-campo="pontos"]');
            if (campo !== document.activeElement) campo.value = card.dataset.escolha || '';
            const vitais = calcularVitais()?.antesDaTroca;
            const [de, para] = trocaDoPoder(nomeDoPoderNoCartao(card));
            const [nomeDe, nomePara] = [de, para].map(c => rotuloCampo(c).rotulo);
            const pedido = parseInt(card.dataset.escolha, 10) || 0;
            const pontos = vitais?.[para] == null ? 0 : pontosTrocados(pedido, vitais[de]);
            let texto = '';
            if (vitais && vitais[para] == null) texto = 'Falta uma deusa no Alinhamento.';
            else if (pontos) texto = `Automático: ${nomeDe} −${pontos} · ${nomePara} +${pontos}.`;
            if (vitais?.[para] != null && pedido > pontos) texto += ` (${nomeDe} zerou: só ${pontos} de ${pedido} foram trocados)`;
            const nota = caixa.querySelector('.poder-controle__nota');
            if (nota.textContent !== texto) nota.textContent = texto;
        },
    },

    'duas-magias': {
        html(card) {
            const nomes = nomesArcanos();
            const [a, b] = magiasDoCetro(card.dataset.escolha);
            // cada seletor esconde a magia que já está no outro
            return seletor('a', '1ª magia (−2 PM)', nomes.filter(n => n !== b), a, nomes.length ? undefined : SEM_ARCANA)
                + seletor('b', '2ª magia (−2 PM)', nomes.filter(n => n !== a), b, nomes.length > 1 ? undefined : '— falta outra magia de Arcanismo —');
        },
        ler(caixa) {
            const lista = [...new Set([valorDe(caixa, 'a'), valorDe(caixa, 'b')].filter(Boolean))];
            return lista.length ? JSON.stringify(lista) : '';
        },
    },

    'magia-favorita': {
        html(card) {
            const magias = getMagiasArcanas().filter(m => beneficioFavorita(m.livro)), nomes = [...new Set(magias.map(m => m.nome))];
            const [salva, vezesSalvas] = partesDaFavorita(card.dataset.escolha);
            const [nome, vezes] = nomes.includes(salva) ? [salva, vezesSalvas] : ['', '']; // a magia saiu da ficha: nada vale até ela voltar
            const botoes = MULTIPLICADORES_LA.map(n => `<button type="button" data-vezes="${n}" aria-pressed="${String(n) === vezes}"${nome ? '' : ' disabled'}>x${n}</button>`);
            const beneficio = nome && { dano: 'dano +2d', cura: 'cura +1d', teste: 'benefício em teste +3' }[beneficioFavorita(magias.find(m => m.nome === nome).livro)];
            const passos = [beneficio, 'alcance dobrado', 'metade do PM', 'execução 1 passo mais rápida'].slice(0, Math.max(0, vezes - 1));
            return seletor('magia', 'Magia favorita', nomes, nome, nomes.length ? undefined : '— nenhuma magia da ficha cabe neste poder —')
                + `<div class="poder-controle__vezes" role="group" aria-label="Quantas vezes o LA da magia é gasto"><span>LA gasto</span>${botoes.join('')}</div>`
                + `<p class="poder-controle__nota">${beneficio && passos.length ? passos.join(' · ') : 'Escolha a magia e quantas vezes o LA dela é gasto.'}</p>`;
        },
        ler(caixa, alvo) {
            const nome = valorDe(caixa, 'magia');
            const marcado = caixa.querySelector('[aria-pressed="true"]')?.dataset.vezes || '';
            // apertar o botão marcado desmarca
            const vezes = alvo.dataset.vezes ? (alvo.dataset.vezes === marcado ? '' : alvo.dataset.vezes) : marcado;
            return nome ? `${nome}|${vezes}` : '';
        },
    },

    'magnum-opus': {
        html(card) {
            const receita = lerReceitaOpus(card.dataset.escolha);
            const linha = i => {
                const efeito = receita[i];
                if (i > receita.length) return '';
                const outro = receita[1 - i]?.tipo;
                const tipos = Object.entries(EFEITOS_OPUS).filter(([t]) => t !== outro).map(([t, e]) => [t, e.nome]);
                const perguntas = efeito ? ['alvo', 'resist'].filter(p => EFEITOS_OPUS[efeito.tipo][p])
                    .map(p => seletor(`${p}${i}`, EFEITOS_OPUS[efeito.tipo][p][0], EFEITOS_OPUS[efeito.tipo][p][1], efeito[p])) : [];
                return `<div class="poder-controle__linha">${seletor(`tipo${i}`, i ? '2º efeito (LA 4)' : 'Efeito da magia (LA 2)', tipos, efeito?.tipo, i ? '— nenhum —' : undefined)}${perguntas.join('')}</div>`;
            };
            const faltam = receita.flatMap(e => ['alvo', 'resist'].filter(p => EFEITOS_OPUS[e.tipo][p] && !e[p]).map(p => EFEITOS_OPUS[e.tipo][p][0].toLowerCase()));
            return linha(0) + linha(1)
                + `<p class="poder-controle__nota">${faltam.length ? `Falta escolher: ${faltam.join(', ')}.` : receita.length ? 'A magia está na aba Magias. Você pode mudar o nome dela lá.' : 'Escolha o efeito e a magia aparece na aba Magias.'}</p>`;
        },
        ler(caixa) {
            const receita = [0, 1].map(i => ({ tipo: valorDe(caixa, `tipo${i}`), alvo: valorDe(caixa, `alvo${i}`), resist: valorDe(caixa, `resist${i}`) }));
            const limpa = lerReceitaOpus(JSON.stringify(receita));
            return limpa.length ? JSON.stringify(limpa) : '';
        },
    },
};

export const temControle = tipo => Object.hasOwn(CONTROLES, tipo);

/** Põe ou atualiza o controle do cartão. `aoMudar` roda quando o jogador muda a escolha. */
export function pintarControle(card, tipo, aoMudar) {
    const controle = CONTROLES[tipo];
    let caixa = card.querySelector('.poder-controle');
    if (!caixa) {
        caixa = document.createElement('div');
        caixa.className = 'poder-controle power-escolha-wrap';
        const mudou = alvo => {
            const nova = controle.ler(caixa, alvo);
            if (nova === (card.dataset.escolha || '')) return;
            card.dataset.escolha = nova;
            aoMudar();
        };
        caixa.addEventListener('input', e => { if (e.target.matches('input')) mudou(e.target); });
        caixa.addEventListener('change', e => { if (e.target.matches('select')) mudou(e.target); });
        caixa.addEventListener('click', e => { const botao = e.target.closest('[data-vezes]'); if (botao) mudou(botao); });
        card.querySelector('.body-power')?.prepend(caixa);
    }
    const html = controle.html(card);
    if (caixa._html !== html) {
        const ativo = caixa.contains(document.activeElement) ? document.activeElement.dataset : null;
        caixa._html = html;
        caixa.innerHTML = html;
        // refazer não pode tirar o teclado do lugar
        if (ativo) caixa.querySelector(ativo.vezes ? `[data-vezes="${ativo.vezes}"]` : `[data-campo="${ativo.campo}"]`)?.focus();
    }
    controle.depois?.(caixa, card);
    if (document.body.classList.contains('mode-readonly')) caixa.querySelectorAll('input, select, button').forEach(el => { el.disabled = true; });
}
