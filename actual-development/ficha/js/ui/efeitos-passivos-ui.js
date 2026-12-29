// ui/efeitos-passivos-ui.js — Liga os cartões de poder e de ônus ao log de incrementos.
// Cartão entra, sai, muda de nome ou de escolha, ou a ficha carrega: o log é conferido contra os cartões.
// A conferência é idempotente (ids fixos), então carregar uma ficha salva não soma em dobro.

import {
    reconciliar, escolhaDoPoder, opcoesEscolha, ehItemComEfeito, itensQueContam, ehLinhaDePoder, linhasDesejadas, fontesDaCondicao, custaLaDaMagia,
    oQueFalta, chaveRepeticaoPoder, raridadesDeSucata, renomearNaEscolha, renomearMagiaNoLog, partesDoAspecto, grauDoAspecto, aspectosQueValem,
} from '../core/efeitos-passivos.js';
import { getIncrementos, setIncrementos, getEfeitoAtivo, getGrauExtra, ehEfeitoEstrutural, partesCampo, rotuloCampo, TIPO_PCT, TIPO_DADO } from '../core/incrementos.js';
import { isHydrating } from '../core/state.js';
import { getNivel, getAtributoComBonus } from '../core/radar-service.js';
import { normalizar } from '../core/utils.js';
import { formatarDescricao } from '../core/descricao.js';
import { ATAQUES_DE_ASPECTO } from '../core/besta-regras.js';
import { periciasEstado, getGrauPericia } from './skills.js';
import { notifyFichaChanged } from '../core/dom-helpers.js';
import { getBaseDeslocamento } from '../core/item-effects.js';
import { recalcularCampos, sincronizarDinheiro } from './incrementos-ui.js';
import { atualizarAtaquesAuto, atualizarAtaquesAcerto, sincronizarCondicoesAuto, sincronizarAtaquesDeAspecto } from './combat.js';
import { atualizarTotalPt, nomeDoPoderNoCartao, fonteDoPoderNoCartao, getPoderesCatalogo, sincronizarDependentes, atualizarCustoCoordenado, linhasDoCartao, ehAspectoDoPersonagem } from './powers.js';
import { getMagiasArcanas, getMagiasDaFicha, sincronizarMagiaDoPoder, setPoderesDaFicha } from './magias.js';
import { temControle, pintarControle } from './controles-poder.js';
import { lerReceitaOpus } from '../core/magias-poderes.js';
import { calcularVitais } from '../core/calculation.js';
import { cartoesParaSucata, cartoesDeArma, atualizarItensDeCura, sincronizarTorretas } from './inventory.js';
import { temBestaVinculada } from './besta.js';
import { habitosAcessiveis } from '../core/grimorio-acesso.js';

const ROTULO_ESCOLHA = {
    'atributo': 'Atributo',
    'pericia': 'Perícia',
    'pericia-sem-fisico': 'Perícia',
    'pericia-social': 'Perícia',
    'magia-arcana': 'Magia de Arcanismo',
    'atributo-magia': 'Atributo',
    'item-sucata': 'Item',
    'habito': 'Hábito',
    'aspecto-bio': 'Aspecto Biológico',
    'arma': 'Arma',
    'evolucao': 'Condição permanente',
    'teurgia': 'Teurgia',
    'ataque': 'Ataque',
    'membro-extra': 'Membro extra',
};

function cartoesDePoder() {
    return Array.from(document.querySelectorAll('.powers-container .card-power'));
}

/** Os poderes de monstro da ficha: [{ id, nome }]. */
function aspectosDoPersonagem() {
    return cartoesDePoder().filter(ehAspectoDoPersonagem).map(card => ({ id: card.dataset.cardId, nome: nomeDoPoderNoCartao(card) }));
}

function atualizarMarcacaoPoderes() {
    atualizarItensDeCura();
    atualizarCustoCoordenado();
    const ativas = getIncrementos().filter(linha => ehLinhaDePoder(linha) && linha.ativo !== false && !linha.oculto);
    const idsAtivos = new Set(ativas.map(linha => linha.id));
    sincronizarCondicoesAuto(ativas.filter(l => l.campo.startsWith('condicao:')).map(l => l.campo.slice('condicao:'.length)));

    atualizarMarcacaoCondicoes(ativas);

    atualizarSituacaoDosPoderes(idsAtivos);

    cartoesDeBonus().forEach(card => {
        const selo = card.querySelector('.bonus-auto');
        if (selo) selo.hidden = !linhasDesejadas([fonteDoOnus(card)]).some(linha => idsAtivos.has(linha.id));
    });
}

const FALTA_ESCOLHER = {
    'atributo': 'o atributo', 'atributo-magia': 'o atributo', 'magia-arcana': 'a magia', 'item-sucata': 'o item', 'habito': 'o hábito',
    'aspecto-bio': 'o Aspecto Biológico', 'arma': 'a arma', 'evolucao': 'a condição permanente',
    'pericia': 'a perícia', 'pericia-sem-fisico': 'a perícia', 'pericia-social': 'a perícia',
    'ataque': 'o ataque', 'membro-extra': 'o membro',
};
const NOME_RARIDADE = { banal: 'Banal', comum: 'Comum', incomum: 'Incomum', raro: 'Raro' };

/** O que pôr na ficha para o seletor ter opções. */
function comoTerOpcoes(tipo) {
    if (tipo === 'magia-arcana') return 'Adicione uma magia de Arcanismo na aba Magias.';
    if (tipo === 'arma') return 'Adicione no Inventário uma arma acima de Banal.';
    if (tipo === 'item-sucata') return `Adicione no Inventário um item até ${NOME_RARIDADE[raridadesDeSucata(getNivel()).at(-1)]}.`;
    return '';
}

const comSinal = v => `${v > 0 ? '+' : ''}${String(v).replace('.', ',')}`;
const NO_ATAQUE = { todos: '', corpo: ' corpo a corpo', distancia: ' à distância', magia: ' de magia' };

/** Uma linha do log em palavras, para o rodapé do cartão do poder. */
function descreverNoPoder(linha, _, linhas) {
    const { campo, tipo, valor } = linha;
    const { nome } = rotuloCampo(campo);
    const { prefixo, arg } = partesCampo(campo) || {};
    const quanto = `${comSinal(valor)}${tipo === TIPO_PCT ? '%' : tipo === TIPO_DADO ? 'd' : ''}`;
    const no = attr => `${attr} (${getAtributoComBonus(attr)})`;
    if (campo === 'formula-pv:SAB') return `PV calculado com ${no('SAB')} em vez de ${no('CON')}`;
    if (campo === 'formula-inv:SAB') return `Inventário calculado com ${no('SAB')} em vez de ${no('FOR')}`;
    if (campo === 'la-pericia:Magia') return `Limite Arcano +${getGrauPericia('Magia')} pelo grau de Magia`;
    if (ehEfeitoEstrutural(campo) || ['raridade-menos', 'sem-raridade'].includes(prefixo)) return nome;
    switch (prefixo || campo) {
        case 'desl': {
            if (!arg) return `Deslocamento ${quanto} m`;
            return `Deslocamento ${quanto}${tipo === TIPO_PCT ? '' : ' m'} ${arg[0].toLowerCase()}${arg.slice(1)}`;
        }
        case 'desl-modo': return `${arg} ${String(valor).replace('.', ',')} m`;
        case 'def': return !arg ? `Defesa ${quanto}` : /curto|longo|médio/.test(arg) ? `Defesa ${quanto} contra ataques ${arg.replace(/^além/, 'de além')}` : `Defesa ${quanto} (${arg.toLowerCase()})`;
        case 'inv': return `Inventário ${quanto}`;
        case 'la': return `Limite Arcano ${quanto}`;
        case 'dano-ataque': return `Dano de ${arg} ${quanto}`;
        // com RD geral no mesmo poder (Aurorya), o tipo mostra a soma, como na aba Geral
        case 'rd': return arg ? `RD ${comSinal(valor + (linhas.find(l => l.campo === 'rd')?.valor || 0))} contra ${['mundano', 'mágico'].includes(arg) ? `dano ${arg}` : arg}` : `RD ${quanto}`;
        case 'vantagem': return `${valor < 0 ? 'Desvantagem' : 'Vantagem'} em testes de ${arg}`;
        case 'dano': case 'reacao': case 'magia-dano': case 'magia-dado': return `${nome} ${quanto}`;
        case 'acerto': return `Testes de ataque${NO_ATAQUE[arg]} ${quanto}`;
        case 'alcance': return `Alcance${NO_ATAQUE[arg]} ${quanto} passo`;
        case 'pericias': return arg === 'todas' ? `Todas as perícias ${quanto}` : `Perícias de ${arg} ${quanto}`;
        case 'porrada': return `Dado da Porrada d${4 + valor}`;
        case 'rd-caso': return `RD ${quanto} (${arg})`;
        case 'grau': {
            const pericia = periciasEstado.find(p => p.nome === arg);
            const noMaximo = pericia && pericia.proficiencia + getGrauExtra(arg) > 5;
            return `Grau de ${arg} ${quanto}${noMaximo ? ' (já estava no máximo)' : ''}`;
        }
        case 'magia-custo': return `PM de ${arg === 'todas' ? 'todas as magias' : arg} ${quanto}`;
        case 'magia-dt': return `DT de ${arg === 'todas' ? 'todas as magias' : arg} ${quanto}`;
        case 'magia-execucao': return 'Execução das magias 1 passo mais rápida';
        case 'grimorio': return `Grimório com ${valor} de LA (ícone de livro nas magias)`;
        case 'peso': return `Peso no Inventário ${quanto}`;
        default: return `${rotuloCampo(campo).rotulo} ${quanto}`;
    }
}

/** "Vantagem em testes de A" e "… de B" viram uma frase: "Vantagem em testes de A, B". */
function juntarVantagens(frases) {
    return frases.reduce((lista, frase) => {
        const [, inicio, alvo] = frase.match(/^((?:Desv|V)antagem em testes de )(.+)$/) || [];
        const i = inicio ? lista.findIndex(f => f.startsWith(inicio)) : -1;
        if (i < 0) lista.push(frase);
        else lista[i] += `, ${alvo}`;
        return lista;
    }, []);
}

/** Rodapé de cada cartão: o que o poder já aplicou, ou o que falta para ele valer. */
function atualizarSituacaoDosPoderes(idsAtivos) {
    const cartoes = cartoesDePoder();
    const fontes = new Map(lerFontes().map(f => [f.id, f]));
    const nivel = getNivel();
    const vistas = new Set();
    const valem = aspectosQueValem(aspectosDoPersonagem());
    const ofensivos = [...new Set(aspectosDoPersonagem().map(a => partesDoAspecto(a.nome).base).filter(base => ATAQUES_DE_ASPECTO[base]))];
    const custoPelaMetade = getEfeitoAtivo('custo-metade:Ataque Coordenado');
    cartoes.forEach(card => {
        const nome = nomeDoPoderNoCartao(card);
        const fonte = fontes.get(card.dataset.cardId);
        const tipo = card.dataset.escolhaTipo || '';
        const linhas = linhasDoCartao(card);
        const feitos = juntarVantagens(linhas.filter(l => idsAtivos.has(l.id) && !(l.valor === 0)).map(descreverNoPoder));
        const aspecto = partesDoAspecto(nome);
        const grauMenor = aspecto && !valem.has(fonte.id);
        // o texto de cada grau continua valendo; só os números são contados uma vez, no maior
        const topo = grauMenor && cartoes.find(c => valem.has(c.dataset.cardId) && partesDoAspecto(nomeDoPoderNoCartao(c))?.base === aspecto.base);
        if (aspecto && !grauMenor && ATAQUES_DE_ASPECTO[aspecto.base]) feitos.push(`Ataque ${aspecto.base} na aba Combate`);
        if (aspecto?.base === 'Venenoso' && !grauMenor && ofensivos.length) {
            if (ofensivos.includes('Ferrão')) feitos.push('Ferrão com dados d8');
            feitos.push(`Veneno no cartão de ataque: ${ofensivos.join(', ')}`);
        }
        if (normalizar(nome) === 'pai da maquina') feitos.push('Torreta na aba Combate e no Inventário');

        const chave = chaveRepeticaoPoder(nome, card.dataset.escolha);
        const repetido = chave && !linhas.length && (vistas.has(chave) || linhasDesejadas([fonte], nivel).length > 0);
        if (chave) vistas.add(chave);

        const semOpcoes = opcoesDaFicha(tipo)?.length === 0;
        // sem escolha, Banir Trevas vale como Benigna; os controles próprios têm a nota deles
        const pendente = Boolean(FALTA_ESCOLHER[tipo]) && !fonte.escolha && !grauMenor;
        const avisos = [];
        if (pendente) avisos.push(semOpcoes ? comoTerOpcoes(tipo) : `Falta escolher ${FALTA_ESCOLHER[tipo]}.`);
        else if (grauMenor && (ATAQUES_DE_ASPECTO[aspecto.base] || linhasDoCartao(topo).length)) avisos.push(`Já contado em ${nomeDoPoderNoCartao(topo)}.`);
        else if (repetido) avisos.push(chave.includes(':') ? `${card.dataset.escolha} já está em outro cartão de ${nome}.` : 'Repetido: só um cartão deste poder conta.');
        else if (linhas.length && !feitos.length) avisos.push('Desligado no painel de incrementos.');
        else avisos.push(oQueFalta(fonte, nivel));
        if (aspecto && !feitos.length && !avisos.some(Boolean)) avisos.push('Sem conta automática: vale o que está no texto.');
        if (card.dataset.ptCheio) avisos.push(`PT pela metade por Mão no Leme (custo cheio: ${card.dataset.ptCheio}).`);
        if (custoPelaMetade && normalizar(nome) === 'ataque coordenado') avisos.push('Custo pela metade por Uma Mente, Dois Corpos.');

        const notaPropria = card.querySelector('.poder-controle__nota'); // trocas e Magia Favorita já contam o que fizeram
        const texto = [feitos.length && !notaPropria && `Automático: ${feitos.join(' · ')}.`, ...avisos].filter(Boolean).join(' ');
        const rodape = card.querySelector('.power-situacao');
        rodape.hidden = !texto;
        if (rodape._texto !== texto) rodape.innerHTML = formatarDescricao(rodape._texto = texto); // dados viram ícone, como na descrição
        card.querySelector('.power-auto-badge').hidden = !feitos.length;
        card.querySelector('.power-falta').hidden = !pendente;
        card.classList.toggle('card-power--falta', pendente);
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
    const semArmadura = !cartoesDeItens().some(c => /\barmadura\b/.test(normalizar(c.querySelector('.item-nome-input')?.value || '')));
    const atributos = Object.fromEntries(['SAB', 'INT', 'CON', 'DES'].map(attr => [attr, getAtributoComBonus(attr)]));
    const doQuadro = cartoesDeCondicao().flatMap(fontesDoCartaoDeCondicao);
    // pelo nome no cartão: Machucado não tem efeito próprio, então não está em doQuadro
    const condicoes = cartoesDeCondicao().map(card => card.querySelector('.condicao-nome')?.value || '');
    const alinhamento = document.querySelector('[data-field="alinhamento-nome"]')?.value || '';
    const fontes = cartoesDePoder().map(fonteDoPoderNoCartao);
    const daFicha = {
        semArmadura, atributos, alinhamento, condicoes,
        poderes: fontes.map(f => f.nome),
        magias: getMagiasDaFicha(),
        vitais: calcularVitais()?.antesDaTroca,
        temBesta: temBestaVinculada(),
        deslBase: getBaseDeslocamento(),
        temHeranca: Boolean(document.querySelector('[data-field="heranca-nome"]')?.value.trim()),
    };
    const poderes = fontes.map(fonte => ({
        ...fonte, ...daFicha,
        // a magia ou o item escolhido saiu da ficha: o efeito para até ele voltar
        escolha: opcoesDaFicha(escolhaDoPoder(fonte.nome, 'poder'))?.includes(fonte.escolha) === false ? '' : fonte.escolha,
    }));
    const onus = cartoesDeBonus()
        .filter(card => card.querySelector('.bonus-tipo-select')?.value === 'onus')
        .map(fonteDoOnus);
    return [...poderes, ...onus, ...lerItensEquipados(), ...doQuadro.filter(c => !getEfeitoAtivo(`imune:${c.nome}`))];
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

/** Magias ou itens que estão na ficha agora; null para as escolhas de lista fixa. */
function opcoesDaFicha(tipo) {
    if (tipo === 'magia-arcana') return [...new Set(getMagiasArcanas().map(m => m.nome))];
    if (tipo === 'item-sucata' || tipo === 'arma') {
        const cartoes = tipo === 'arma' ? cartoesDeArma() : cartoesParaSucata();
        return [...new Set(cartoes.map(c => c.querySelector('.item-nome-input').value.trim()))];
    }
    if (tipo === 'ataque') return [...new Set([...document.querySelectorAll('#ataques-container [data-ataque-id]:not([data-maquina]) .combat-card__name-input')].map(i => i.value.trim()).filter(Boolean))];
    return null;
}

/** Hábitos que a classe pode ter e que ainda não estão na ficha, mais o que este poder já trouxe. */
function habitosDisponiveis(escolha) {
    const classe = document.querySelector('[data-field="classe-nome"]')?.value || '';
    const naFicha = new Set(cartoesDePoder().map(card => normalizar(nomeDoPoderNoCartao(card))));
    const nomes = habitosAcessiveis(getPoderesCatalogo(), classe).map(p => p.nome).filter(n => n !== escolha && !naFicha.has(normalizar(n)));
    return (escolha ? [...nomes, escolha] : nomes).sort((a, b) => a.localeCompare(b, 'pt'));
}

/** Membros que outro cartão de Membros Extras ainda não deu, mais o deste. */
function membrosDisponiveis(escolha) {
    const membro = e => String(e || '').split(':')[0];
    const usados = cartoesDePoder().filter(c => c.dataset.escolhaTipo === 'membro-extra' && c.dataset.escolha !== escolha).map(c => membro(c.dataset.escolha));
    return opcoesEscolha('membro-extra').filter(o => !usados.includes(membro(o)));
}

const VAZIO_DA_FICHA = { 'magia-arcana': '— adicione uma magia de Arcanismo —', 'item-sucata': '— nenhum item até esta raridade —', 'arma': '— nenhuma arma acima de Banal —' };

/** Põe as opções no seletor; só mexe nele quando a lista muda (as magias e os itens da ficha mudam). */
function preencherOpcoes(sel, tipo, escolha) {
    const opcoes = tipo === 'habito' ? habitosDisponiveis(escolha) : tipo === 'membro-extra' ? membrosDisponiveis(escolha) : opcoesDaFicha(tipo) || opcoesEscolha(tipo);
    const vazio = (!opcoes.length && VAZIO_DA_FICHA[tipo]) || '— escolha —';
    const itens = [...(tipo === 'teurgia' ? [] : [new Option(vazio, '')]), ...opcoes.map(o => new Option(o, o))];
    if ([...sel.options].map(o => o.text).join('\n') !== itens.map(o => o.text).join('\n')) sel.replaceChildren(...itens);
    sel.value = opcoes.includes(escolha) ? escolha : tipo === 'teurgia' ? opcoes[0] : ''; // sem escolha vale a benigna
}

/** Conjuração Inerte custa em PT o LA da magia escolhida, e acompanha se ele mudar. */
function atualizarCustosEmPt(notificar) {
    const magias = getMagiasArcanas();
    let mudou = false;
    cartoesDePoder().filter(card => custaLaDaMagia(nomeDoPoderNoCartao(card))).forEach(card => {
        const magia = magias.find(m => m.nome === card.dataset.escolha);
        const campo = card.querySelector('.pt-cost-input');
        if (!magia || Number(campo.value) === magia.la) return;
        campo.value = magia.la;
        mudou = true;
    });
    if (mudou) atualizarTotalPt({ notificar });
}

/** Poder que pede escolha ganha um seletor no corpo do cartão; os outros perdem o seletor. */
function garantirSeletores() {
    cartoesDePoder().forEach(card => {
        const tipo = escolhaDoPoder(fonteDoPoderNoCartao(card).nome, 'poder');
        const atual = card.querySelector('.power-escolha');
        if (!tipo) {
            card.querySelector('.power-escolha-wrap')?.remove();
            delete card.dataset.escolha;
            delete card.dataset.escolhaTipo;
            return;
        }
        if (atual && card.dataset.escolhaTipo === tipo) {
            if (['habito', 'membro-extra'].includes(tipo) || opcoesDaFicha(tipo)) preencherOpcoes(atual, tipo, card.dataset.escolha);
            return;
        }
        if (card.dataset.escolhaTipo !== tipo) {
            card.querySelector('.power-escolha-wrap')?.remove();
            if (card.dataset.escolhaTipo) delete card.dataset.escolha;
            card.dataset.escolhaTipo = tipo;
        }
        if (temControle(tipo)) {
            pintarControle(card, tipo, () => {
                atualizarTotalPt();
                sincronizarEfeitosPoderes();
                notifyFichaChanged();
            });
            return;
        }

        const wrap = document.createElement('label');
        wrap.className = 'power-escolha-wrap';
        const texto = document.createElement('span');
        texto.textContent = `${ROTULO_ESCOLHA[tipo] || 'Escolha'} do poder:`;
        const sel = document.createElement('select');
        sel.className = 'power-escolha combat-select combat-select--sm';
        sel.setAttribute('aria-label', `${ROTULO_ESCOLHA[tipo] || 'Escolha'} que este poder afeta`);
        sel.disabled = document.body.classList.contains('mode-readonly');
        preencherOpcoes(sel, tipo, card.dataset.escolha);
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
        sincronizarDependentes(!restauracao);
        // Magnum Opus: vale o primeiro cartão, como nos outros poderes que não repetem
        const opus = cartoesDePoder().find(card => card.dataset.escolhaTipo === 'magnum-opus');
        sincronizarMagiaDoPoder(opus && { id: opus.dataset.cardId, receita: lerReceitaOpus(opus.dataset.escolha) }, !restauracao);
        garantirSeletores(); // o hábito que acabou de entrar pode ter a própria escolha, e a magia nova entra nas opções
        atualizarCustosEmPt(!restauracao);
        setPoderesDaFicha(cartoesDePoder().map(nomeDoPoderNoCartao));
        const maquinas = cartoesDePoder().filter(card => normalizar(nomeDoPoderNoCartao(card)) === 'pai da maquina').map(card => card.dataset.cardId);
        sincronizarTorretas(maquinas);
        const aspectos = aspectosDoPersonagem();
        const valem = aspectosQueValem(aspectos);
        sincronizarAtaquesDeAspecto([
            ...aspectos.filter(a => valem.has(a.id)).map(({ id, nome }) => { const { base, grau } = partesDoAspecto(nome); return { id, nome: base, grau }; }),
            ...maquinas.map(id => ({ id, nome: 'Torreta' })),
        ], grauDoAspecto(aspectos, 'Venenoso'));
        garantirSeletoresOnus();
        garantirControlesItens();
        const atual = getIncrementos();
        const idsAtuais = new Set(atual.map(linha => linha.id));
        const restauradas = linhasDesfeitas.filter(linha => !idsAtuais.has(linha.id));
        const { log, campos } = reconciliar([...restauradas, ...atual], lerFontes(), getNivel());
        if (campos.length || restauradas.length) {
            setIncrementos(log);
        }
        if (restauracao) sincronizarDinheiro({ soRegistrar: true });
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
    // ataque que entra ou sai refaz as opções do Cruel I
    const ataques = document.getElementById('ataques-container');
    if (ataques) new MutationObserver(agendar).observe(ataques, { childList: true });
    // magia que entra, sai ou muda de nome refaz as opções dos poderes e a conta do Limite Técnico
    document.querySelectorAll('[data-magic-sheet]').forEach(folha => new MutationObserver(agendar).observe(folha, { childList: true, subtree: true }));
    document.addEventListener('magia:renomeada', ({ detail: { antes, nome } }) => {
        cartoesDePoder().forEach(card => {
            if (card.dataset.escolha) card.dataset.escolha = renomearNaEscolha(card.dataset.escolhaTipo, card.dataset.escolha, antes, nome);
        });
        setIncrementos(renomearMagiaNoLog(getIncrementos(), antes, nome));
        document.dispatchEvent(new CustomEvent('incrementos:mudou')); // o painel mostra o nome novo
        agendar();
    });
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
        if (e.target?.matches?.('#secao-radar .level-input, #secao-radar .attr-input, .magic-la-input, [data-field="alinhamento-nome"], [data-field="classe-nome"], [data-field="heranca-nome"]')) agendar();
        if (e.target?.matches?.('.items-container .item-nome-input, #ataques-container .combat-card__name-input')) {
            clearTimeout(timerItem);
            timerItem = setTimeout(agendar, 400);
        }
    });
    document.addEventListener('change', (e) => {
        if (e.target?.matches?.('.item-raridade-select, .item-estado-select, .item-categoria-select, .item-desc-textarea')) agendar();
    });
    // o dado da Torreta é o do grau de Engenhosidade
    document.addEventListener('click', (e) => {
        if (e.target?.closest?.('#tab-pericias .prof-pip, #tab-pericias .prof-step')) agendar();
    });
    document.addEventListener('poderes:desfeito', e => sincronizarEfeitosPoderes({ linhasDesfeitas: e.detail }));
    document.addEventListener('ficha:loaded', agendarRestauracao);
    document.addEventListener('incrementos:mudou', atualizarMarcacaoPoderes);
    // uma linha pode mudar o atributo de que outra depende (Atributo Extra e Magia do Saber)
    document.addEventListener('incrementos:mudou', agendar);
}
