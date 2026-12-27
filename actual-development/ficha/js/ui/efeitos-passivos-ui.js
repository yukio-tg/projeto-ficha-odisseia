// ui/efeitos-passivos-ui.js — Liga os cartões de poder e de ônus ao log de incrementos.
// Cartão entra, sai, muda de nome ou de escolha, ou a ficha carrega: o log é conferido contra os cartões.
// A conferência é idempotente (ids fixos), então carregar uma ficha salva não soma em dobro.

import {
    reconciliar, escolhaDoPoder, opcoesEscolha, ehItemComEfeito, itensQueContam, ehLinhaDePoder, linhasDesejadas, fontesDaCondicao,
} from '../core/efeitos-passivos.js';
import { getIncrementos, setIncrementos, getEfeitoAtivo, ehEfeitoEstrutural, partesCampo, rotuloCampo, TIPO_PCT } from '../core/incrementos.js';
import { isHydrating } from '../core/state.js';
import { getNivel } from '../core/radar-service.js';
import { recalcularCampos, atualizarSelosAuto } from './incrementos-ui.js';
import { atualizarAtaquesAuto, atualizarAtaquesAcerto, sincronizarCondicoesAuto } from './combat.js';
import { atualizarTotalPt, nomeDoPoderNoCartao, fonteDoPoderNoCartao } from './powers.js';

const ROTULO_ESCOLHA = {
    'atributo': 'Atributo',
    'pericia': 'Perícia',
    'pericia-sem-fisico': 'Perícia',
    'pericia-social': 'Perícia',
};

function cartoesDePoder() {
    return Array.from(document.querySelectorAll('.powers-container .card-power'));
}

function atualizarMarcacaoPoderes() {
    const ativas = getIncrementos().filter(linha => ehLinhaDePoder(linha) && linha.ativo !== false && !linha.oculto);
    const idsAtivos = new Set(ativas.map(linha => linha.id));
    sincronizarCondicoesAuto(ativas.filter(l => l.campo.startsWith('condicao:')).map(l => l.campo.slice('condicao:'.length)));

    atualizarMarcacaoCondicoes(ativas);

    cartoesDePoder().forEach(card => {
        const selo = card.querySelector('.power-auto-badge');
        if (!selo) return;
        selo.hidden = !linhasDesejadas([fonteDoPoderNoCartao(card)]).some(linha => idsAtivos.has(linha.id));
    });

    cartoesDeBonus().forEach(card => {
        const selo = card.querySelector('.bonus-auto');
        if (selo) selo.hidden = !linhasDesejadas([fonteDoOnus(card)]).some(linha => idsAtivos.has(linha.id));
    });
}

function cartoesDeCondicao() {
    return Array.from(document.querySelectorAll('#condicoes-container .combat-card--condicao'));
}

function fontesDoCartaoDeCondicao(card) {
    return fontesDaCondicao(card.querySelector('.condicao-nome')?.value);
}

/** Efeito em palavras, para a linha "Automático" do cartão de condição. */
function descreverEfeito({ campo, tipo, valor }) {
    const { rotulo, nome } = rotuloCampo(campo);
    if (ehEfeitoEstrutural(campo)) return nome;
    if (tipo === TIPO_PCT && valor === -100) return `sem ações de ${rotulo}`;
    const partes = partesCampo(campo);
    if (partes?.prefixo === 'vantagem') {
        const alvo = { todas: 'todos os testes', ataque: 'testes de ataque' }[partes.arg] || `testes de ${partes.arg}`;
        return `${valor < 0 ? 'desvantagem' : 'vantagem'} em ${alvo}`;
    }
    if (partes?.prefixo === 'acerto') return `testes de ataque${partes.arg === 'magia' ? ' de magia' : ''} ${valor}`;
    return `${rotulo} ${valor > 0 ? '+' : ''}${valor}${tipo === TIPO_PCT ? '%' : ''}`;
}

function atualizarMarcacaoCondicoes(ativas) {
    const porId = new Map(ativas.map(linha => [linha.id, linha]));
    cartoesDeCondicao().forEach(card => {
        const linhas = linhasDesejadas(fontesDoCartaoDeCondicao(card)).map(l => porId.get(l.id)).filter(Boolean);
        card.querySelector('.condicao-auto').hidden = !linhas.length;
        const texto = card.querySelector('.condicao-auto-linha');
        texto.hidden = !linhas.length;
        texto.textContent = `Automático: ${[...new Set(linhas.map(descreverEfeito))].join(' · ')}`;
    });
    document.body.classList.toggle('custo-pm-mais1', getEfeitoAtivo('custo-pm:mais1'));
}

function cartoesDeBonus() {
    return Array.from(document.querySelectorAll('#bonus-onus-container .combat-card--bonus'));
}

function fonteDoOnus(card) {
    return {
        id: `onus_${card.dataset.bonusId}`,
        nome: card.querySelector('.bonus-tipo-select')?.value === 'onus' ? card.querySelector('.bonus-nome-input')?.value || '' : '',
        escolha: card.querySelector('.bonus-escolha')?.value || '',
        tipoFonte: 'onus',
    };
}

function lerFontes() {
    const poderes = cartoesDePoder().map(fonteDoPoderNoCartao);
    const onus = cartoesDeBonus()
        .filter(card => card.querySelector('.bonus-tipo-select')?.value === 'onus')
        .map(fonteDoOnus);
    return [...poderes, ...onus, ...lerItensEquipados(), ...cartoesDeCondicao().flatMap(fontesDoCartaoDeCondicao)];
}

function cartoesDeItens() {
    return Array.from(document.querySelectorAll('.items-container .item-card'));
}

function lerItensEquipados() {
    const cartoes = cartoesDeItens();
    const equipados = cartoes
        .filter(c => c.dataset.equipado === '1' && ehItemComEfeito(c.querySelector('.item-nome-input')?.value))
        .map(c => ({
            id: `item_${c.dataset.cardId}`,
            nome: c.querySelector('.item-nome-input')?.value || '',
            escolha: c.dataset.escolha || '',
            tipoFonte: 'item',
        }));
    const todosNomes = cartoes.map(c => c.querySelector('.item-nome-input')?.value || '');
    return itensQueContam(equipados, todosNomes);
}

/** Item com efeito fixo ganha o botão "Equipado" (e o seletor de perícia, se o efeito pedir). */
function garantirControlesItens() {
    cartoesDeItens().forEach(card => {
        const nome = card.querySelector('.item-nome-input')?.value || '';
        const atual = card.querySelector('.item-equipado-wrap');
        if (!ehItemComEfeito(nome)) {
            atual?.remove();
            delete card.dataset.equipado;
            delete card.dataset.escolha;
            delete card.dataset.escolhaTipo;
            return;
        }
        const tipo = escolhaDoPoder(nome, 'item');
        if (atual && (card.dataset.escolhaTipo || '') === (tipo || '')) {
            const cb = atual.querySelector('.item-equipado');
            if (cb) cb.checked = card.dataset.equipado === '1';
            return;
        }
        atual?.remove();
        if (card.dataset.escolhaTipo && card.dataset.escolhaTipo !== tipo) delete card.dataset.escolha;
        card.dataset.escolhaTipo = tipo || '';

        const wrap = document.createElement('div');
        wrap.className = 'item-equipado-wrap';
        wrap.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0;font-size:12px;';
        const lab = document.createElement('label');
        lab.style.cssText = 'display:flex;align-items:center;gap:4px;cursor:pointer;';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'item-equipado';
        cb.checked = card.dataset.equipado === '1';
        cb.disabled = document.body.classList.contains('mode-readonly');
        cb.addEventListener('change', () => {
            if (cb.checked) card.dataset.equipado = '1'; else delete card.dataset.equipado;
            document.dispatchEvent(new Event('ficha:changed', { bubbles: true }));
            sincronizarEfeitosPoderes();
        });
        lab.append(cb, document.createTextNode('Equipado'));
        wrap.appendChild(lab);

        if (tipo) {
            const sel = document.createElement('select');
            sel.className = 'item-escolha';
            sel.setAttribute('aria-label', 'Perícia que este item afeta');
            sel.disabled = cb.disabled;
            const vazio = document.createElement('option');
            vazio.value = '';
            vazio.textContent = '— perícia —';
            sel.appendChild(vazio);
            opcoesEscolha(tipo).forEach(o => {
                const op = document.createElement('option');
                op.value = o;
                op.textContent = o;
                sel.appendChild(op);
            });
            sel.value = card.dataset.escolha || '';
            sel.addEventListener('change', () => {
                card.dataset.escolha = sel.value;
                document.dispatchEvent(new Event('ficha:changed', { bubbles: true }));
                sincronizarEfeitosPoderes();
            });
            wrap.appendChild(sel);
        }
        card.querySelector('.item-body-right')?.prepend(wrap);
    });
}

/** Poder que pede escolha ganha um seletor no corpo do cartão; os outros perdem o seletor. */
function garantirSeletores() {
    cartoesDePoder().forEach(card => {
        const nome = nomeDoPoderNoCartao(card);
        const tipo = escolhaDoPoder(nome, 'poder');
        const atual = card.querySelector('.power-escolha');
        if (!tipo) {
            if (atual) atual.closest('.power-escolha-wrap')?.remove();
            delete card.dataset.escolha;
            delete card.dataset.escolhaTipo;
            return;
        }
        if (atual && card.dataset.escolhaTipo === tipo) return;
        atual?.closest('.power-escolha-wrap')?.remove();
        if (card.dataset.escolhaTipo && card.dataset.escolhaTipo !== tipo) delete card.dataset.escolha;
        card.dataset.escolhaTipo = tipo;

        const wrap = document.createElement('label');
        wrap.className = 'power-escolha-wrap';
        wrap.style.cssText = 'display:flex;align-items:center;gap:8px;margin:6px 0;font-size:12px;';
        const texto = document.createElement('span');
        texto.textContent = `${ROTULO_ESCOLHA[tipo] || 'Escolha'} do poder:`;
        const sel = document.createElement('select');
        sel.className = 'power-escolha combat-select combat-select--sm';
        sel.setAttribute('aria-label', `${ROTULO_ESCOLHA[tipo] || 'Escolha'} que este poder afeta`);
        sel.disabled = document.body.classList.contains('mode-readonly');
        const vazio = document.createElement('option');
        vazio.value = '';
        vazio.textContent = '— escolha —';
        sel.appendChild(vazio);
        opcoesEscolha(tipo).forEach(o => {
            const op = document.createElement('option');
            op.value = o;
            op.textContent = o;
            sel.appendChild(op);
        });
        sel.value = card.dataset.escolha || '';
        sel.addEventListener('change', () => {
            card.dataset.escolha = sel.value;
            atualizarTotalPt();
            sincronizarEfeitosPoderes();
        });
        wrap.append(texto, sel);
        card.querySelector('.body-power')?.prepend(wrap);
    });
}

/** Ônus que pede escolha mostra o seletor no cabeçalho, só com as opções dele. */
function garantirSeletoresOnus() {
    cartoesDeBonus().forEach(card => {
        const sel = card.querySelector('.bonus-escolha');
        if (!sel) return;
        const opcoes = opcoesEscolha(escolhaDoPoder(fonteDoOnus(card).nome, 'onus'));
        sel.closest('.bonus-escolha-linha').hidden = !opcoes.length;
        sel.disabled = document.body.classList.contains('mode-readonly');
        [...sel.options].forEach(o => { o.hidden = o.disabled = Boolean(o.value) && !opcoes.includes(o.value); });
        if (sel.value && !opcoes.includes(sel.value)) sel.value = '';
    });
}

let restaurandoEfeitos = false;

export function isRestaurandoEfeitosPassivos() {
    return restaurandoEfeitos;
}

function sincronizarEfeitosPoderes({ restauracao = false, linhasDesfeitas = [] } = {}) {
    if (isHydrating()) return;
    restaurandoEfeitos = restauracao;
    try {
        garantirSeletores();
        garantirSeletoresOnus();
        garantirControlesItens();
        const atual = getIncrementos();
        const idsAtuais = new Set(atual.map(linha => linha.id));
        const restauradas = linhasDesfeitas.filter(linha => !idsAtuais.has(linha.id));
        const { log, campos } = reconciliar([...restauradas, ...atual], lerFontes(), getNivel());
        if (campos.length || restauradas.length) {
            setIncrementos(log);
        }
        const alvos = [...campos, ...restauradas.map(linha => linha.campo)];
        if (restauracao) {
            // Saves antigos podem ter a linha certa e o total anterior à aplicação do efeito.
            alvos.push(...log.filter(ehLinhaDePoder).map(linha => linha.campo));
        }
        if (alvos.length) {
            recalcularCampos(alvos, { restauracao });
            if (!restauracao && !document.body.classList.contains('mode-readonly')) document.dispatchEvent(new Event('ficha:changed'));
        }
        if (restauracao) {
            atualizarTotalPt({ notificar: false, apenasDuplicatas: true });
            // Efeito que entrou ou saiu agora: a rolagem salva no ataque ainda é a de antes.
            if (campos.length) atualizarAtaquesAcerto(false);
            atualizarAtaquesAuto();
            atualizarSelosAuto();
        }
        if (restauracao || campos.length || restauradas.length) {
            document.dispatchEvent(new CustomEvent('incrementos:mudou'));
        } else {
            atualizarMarcacaoPoderes();
        }
    } finally {
        restaurandoEfeitos = false;
    }
}

export function initEfeitosPassivosUi() {
    const poderes = document.querySelector('.powers-container');
    const onus = document.getElementById('bonus-onus-container');
    if (!poderes) return;

    let agendado = false;
    let timerItem = null;
    let timerRestauracao = null;
    const agendarRestauracao = () => {
        if (timerRestauracao !== null) return;
        timerRestauracao = setTimeout(() => {
            timerRestauracao = null;
            if (isHydrating()) agendarRestauracao();
            else sincronizarEfeitosPoderes({ restauracao: true });
        }, 25);
    };
    const agendar = () => {
        if (isHydrating()) { agendarRestauracao(); return; }
        if (agendado) return;
        agendado = true;
        queueMicrotask(() => {
            agendado = false;
            if (isHydrating()) agendarRestauracao();
            else sincronizarEfeitosPoderes();
        });
    };

    // os cartões moram nas colunas, não direto no container
    poderes.querySelectorAll('.powers-coluna').forEach(coluna => new MutationObserver(agendar).observe(coluna, { childList: true }));
    const itens = document.querySelector('.items-container');
    if (itens) new MutationObserver(agendar).observe(itens, { childList: true });
    poderes.addEventListener('change', (e) => {
        if (e.target?.classList?.contains('power-name-input')) {
            atualizarTotalPt();
            agendar();
        }
    });
    const condicoes = document.getElementById('condicoes-container');
    if (condicoes) {
        new MutationObserver(agendar).observe(condicoes, { childList: true });
        condicoes.addEventListener('change', (e) => {
            if (e.target?.matches?.('.condicao-nome')) agendar();
        });
    }
    if (onus) {
        new MutationObserver(agendar).observe(onus, { childList: true });
        onus.addEventListener('change', (e) => {
            if (e.target?.matches?.('.bonus-nome-input, .bonus-tipo-select, .bonus-escolha')) agendar();
        });
    }
    document.addEventListener('input', (e) => {
        if (e.target?.matches?.('#secao-radar .level-input')) agendar();
        if (e.target?.matches?.('.items-container .item-nome-input')) {
            clearTimeout(timerItem);
            timerItem = setTimeout(agendar, 400);
        }
    });
    document.addEventListener('poderes:desfeito', e => sincronizarEfeitosPoderes({ linhasDesfeitas: e.detail }));
    document.addEventListener('ficha:loaded', agendarRestauracao);
    document.addEventListener('incrementos:mudou', atualizarMarcacaoPoderes);
}
