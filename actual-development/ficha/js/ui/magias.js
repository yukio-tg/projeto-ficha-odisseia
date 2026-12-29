// ui/magias.js
'use strict';

import { normalizar as normalizarMagia, escapeHtml, marcarTrecho, buscarPorNome } from '../core/utils.js';
import { createDataLoader } from '../core/data-loader.js';
import { isHydrating } from '../core/state.js';
import { setupCardMinimize, notifyFichaChanged } from '../core/dom-helpers.js';
import { cartaoAberto, lembrarCartao, esquecerCartao } from '../core/card-state.js';
import { getFontes, addSpellToFonte, removeSpellFromFonte, setFonteDeusa } from '../core/item-effects.js';
import { criarVisor, criarBotaoExcluir } from './combat.js';
import { comPmAMais } from '../core/custo-poder.js';
import { editarNoLugar, emEdicao } from './editar-no-lugar.js';
import { fotografar, lampejar } from './lampejo.js';
import { offerUndo, bindEmptyHint, showCatalogWarning } from './escrita-ui.js';
import { getBonusProdutoCaos, getEfeitoAtivo, getBonusAtaque, getBonusDanoMagia, getBonusMagia, getLaDoGrimorio, getDadosCuraMagia, origensDe } from '../core/incrementos.js';
import {
    execucaoMaisRapida, alcanceDobrado, alcanceMaior, montarMagnumOpus, somarNoTextoDaMagia, rolagensDoTexto, pedeResistencia, poderesDaConjuracao, somaDaConjuracao,
} from '../core/magias-poderes.js';
import { aplicarAprimoramentos, vezesPermitidas } from '../core/aprimoramentos-magia.js';
import { getAtributoComBonus } from '../core/radar-service.js';
import { calcularVitais, INERTIDAO_TAMANHO } from '../core/calculation.js';
import { formatarDescricao, enfeitarLinha, comFormatoDoLivro } from '../core/descricao.js';
import { iconeValido, svgIcone } from '../config/icones-poder.js';
import { abrirPaleta } from './cores-cartao.js';
import { escolherFonte } from './livro-fontes.js';
import { anel, dobrar, pintarCartas, tremor } from './magia-forma.js';
import { simbolo, ESBOCO } from './magia-simbolo.js';

// ========== Configuração ==========
const magiasLoader = createDataLoader('/ficha/data/magias.json', 'Magias', 'magias', {
    onError() {
        showCatalogWarning('tab-magias', 'Não foi possível carregar o catálogo de magias. A busca do livro não está disponível.');
    },
});
let cardMagiaCounter = 0;

// ========== Limite Arcano ==========
/** Enquanto o nome é escrito, ou fica em branco, vale o de antes: é por ele que os poderes acham a magia. */
const nomeDaMagia = card => card.nomeAntes || card.querySelector('.magic-nome').textContent.trim();
/** Custo, execução e alcance mostram o valor com os poderes; o escrito, que é o salvo e editado, fica em data-texto. */
const lerCampo = el => el?.dataset.texto ?? el?.textContent ?? '';
/** Só mexe na página se o texto mudou: reescrever o mesmo texto refaz o layout da ficha. */
function escrever(el, texto) {
    if (el.textContent !== String(texto) || el.querySelector(':not(.lampejo)')) el.textContent = texto; // a edição pode deixar um <br>
}
function pintarCampo(el, final) {
    if (emEdicao(el)) return;
    const escrito = lerCampo(el);
    if (final && final !== escrito) { el.dataset.texto = escrito; escrever(el, final); }
    else escreverCampo(el, escrito);
}
function escreverCampo(el, texto) {
    delete el.dataset.texto;
    escrever(el, texto);
}
const laEscrito = card => parseInt(card.querySelector('.magic-la-input').value, 10) || 0;
/** LA que a magia ocupa: o escrito no cartão mais o que a Magia Favorita repete. */
const laDaMagia = card => laEscrito(card) + getBonusMagia(nomeDaMagia(card)).la;
/** A marca fica no cartão mesmo sem o poder, para voltar com ele; sem o poder a magia gasta o LA do personagem. */
const estaNoGrimorio = card => card.dataset.noGrimorio === '1' && getLaDoGrimorio() > 0;

function laGastoNaEscola(escola) {
    return Array.from(document.querySelectorAll(`[data-magic-sheet="${escola}"] .magic-card`))
        .reduce((soma, card) => soma + (estaNoGrimorio(card) ? 0 : laDaMagia(card)), 0);
}

/** Botão "no grimório" em cada magia de Arcanismo e o LA que o Grimório Arcano já guarda. */
function atualizarGrimorioArcano() {
    const total = getLaDoGrimorio();
    let gasto = 0;
    document.querySelectorAll('[data-magic-sheet="arcanismo"] .magic-card').forEach(card => {
        const botao = card.querySelector('.btn-magic-grimorio');
        botao.hidden = !total;
        botao.setAttribute('aria-pressed', String(card.dataset.noGrimorio === '1'));
        if (estaNoGrimorio(card)) gasto += laDaMagia(card);
    });
    const quadro = document.getElementById('grimorio-arcano-la');
    quadro.hidden = !total;
    quadro.classList.toggle('la-over-limit', gasto > total);
    quadro.querySelector('b').textContent = `${gasto} / ${total}`;
}

/** `mudados`: os cartões que a mudança alcança; sem eles, todos. */
function atualizarLaAtual(mudados) {
    if (isHydrating()) return;
    atualizarMagiasAuto(mudados);
    atualizarGrimorioArcano();
    const laAtualInput = document.querySelector('[data-field="la-atual"]');
    if (!laAtualInput) return;

    laAtualInput.value = laGastoNaEscola('arcanismo') + laGastoNaEscola('feromancia');
    verificarLaOverflow();
}

function verificarLaOverflow() {
    const container = document.querySelector('#tab-magias .total-pt');
    if (!container) return;
    const { geral, feromancia } = saldoLimiteArcano();
    const aviso = container.querySelector('.la-excedido');
    if (geral < 0 || feromancia < 0) {
        container.classList.add('la-over-limit');
        const mensagem = aviso || document.createElement('span');
        if (!aviso) {
            mensagem.className = 'la-excedido';
            mensagem.setAttribute('role', 'status');
            container.appendChild(mensagem);
        }
        mensagem.textContent = feromancia < geral
            ? 'O LA extra de Requintes do Treino é exclusivo de Arcanismo.'
            : 'limite excedido!';
    } else {
        container.classList.remove('la-over-limit');
        if (aviso) aviso.remove();
    }
}

export function saldoLimiteArcano() {
    const ler = campo => parseInt(document.querySelector(`[data-field="${campo}"]`)?.value, 10) || 0;
    const total = ler('la-total');
    const geral = total - ler('la-atual');
    const extra = getEfeitoAtivo('la-pericia:Magia') ? calcularVitais()?.laExtraArcanismo || 0 : 0;
    const feromancia = extra ? Math.min(geral, total - extra - laGastoNaEscola('feromancia')) : geral;
    return { geral, feromancia };
}

function atualizarProdutoCaos() {
    const quadro = document.getElementById('magia-produto-caos');
    const bonus = getBonusProdutoCaos();
    quadro.hidden = bonus === 0;
    quadro.querySelector('b').textContent = `${bonus > 0 ? '+' : ''}${bonus}`;
}

// ========== Custo, DT e Teste de Fé ==========
const lerNumero = campo => parseInt(document.querySelector(`[data-field="${campo}"]`)?.value, 10) || 0;

/** Quantas vezes o aprimoramento marcado foi pego. */
const vezesDe = li => Number(li.dataset.vezes) || 1;

/** PM e FÉ dos aprimoramentos e poderes marcados em `onde`. A marca vale só na mesa: não é salva. */
function maisDosMarcados(card, onde = '') {
    const mais = { pm: 0, fe: 0 };
    card.querySelectorAll(`${onde} .apr-item:has(:checked) .apr-custo`).forEach(el => {
        for (const [, sinal, n, un] of lerTexto(el).matchAll(/([-−]?)\s*(\d+)\s*(PM|F[EÉ])/gi)) mais[/pm/i.test(un) ? 'pm' : 'fe'] += (sinal ? -n : +n) * vezesDe(el.closest('.apr-item'));
    });
    return mais;
}

/** Inertidão do alvo com o LA da magia: a anotada pelo jogador ou, sem ela, tamanho + nível. */
function inertidaoDoAlvo(card) {
    const nivel = parseInt(card.dataset.nivelAlvo, 10) || getNivelPersonagem();
    const campo = card.querySelector('.carta-inertidao');
    const calculada = Number(card.querySelector('.carta-quem :checked').value) + nivel;
    campo.placeholder = calculada;
    escrever(card.querySelector('.carta-nivel b'), nivel);
    card.querySelector('.carta-quem').classList.toggle('anotada', !!campo.value);
    escrever(card.querySelector('.carta-quem .carta-la'), `LA ${laDaMagia(card)}`);
    return (campo.value ? Math.max(0, Number(campo.value)) : calculada) + laDaMagia(card);
}

/** O custo com o PM a mais do Alquebrado: 1 por conjuração, e só se ela gasta PM. */
function custoDaMagia(card, bonus) {
    const partes = custoSemCondicao(card, bonus);
    if (!getEfeitoAtivo('custo-pm:mais1')) return partes;
    const pm = partes.find(([n, un]) => (un ? un === 'PM' && n > 0 : comPmAMais(n) !== n));
    if (pm) pm[0] = pm[1] ? pm[0] + 1 : comPmAMais(pm[0]);
    return partes;
}

/** O que a magia gasta agora, em partes: [número, unidade]. Custo escrito em outro formato sai como está, em uma parte só. */
function custoSemCondicao(card, bonus) {
    const mais = maisDosMarcados(card), { tipo } = card.dataset;
    const escrito = lerCampo(card.querySelector('.magic-custo')).trim();
    const final = base => Math.max(1, base + bonus.custo);
    // Truque no Arcanismo (livro, "Custo em PM"): a magia gasta 1 PM. O catálogo escreve "0 PM".
    const truque = tipo === 'arcanismo' && [...card.querySelectorAll('.apr-item:has(:checked) .apr-custo')].some(el => /^(truque|0 PM)$/i.test(lerTexto(el).trim()));
    if (escrito) {
        const base = truque ? 1 : pmDaMagia(card), un = escrito.match(/^[-−+]?\d+\s*(PM|F[EÉ])$/i)?.[1].toUpperCase().replace('FE', 'FÉ');
        if (!un) return [[base > 0 ? escrito.replace(/\d+/, final(base)) : escrito, ''], [mais.pm, 'PM'], [mais.fe, 'FÉ']];
        const outro = un === 'PM' ? 'FÉ' : 'PM', somar = { PM: mais.pm, FÉ: mais.fe };
        return [[(base > 0 ? final(base) : 0) + somar[un], un], [somar[outro], outro]];
    }
    if (tipo === 'feromancia') return [[final(Math.floor(inertidaoDoAlvo(card) / 3)) + mais.pm, 'PM'], [mais.fe, 'FÉ']];
    if (tipo === 'teurgia') return [[Math.max(0, laDaMagia(card) + mais.fe), 'FÉ'], [mais.pm, 'PM']];
    return [[final(truque ? 1 : laDaMagia(card) * 2) + mais.pm, 'PM'], [mais.fe, 'FÉ']];
}

/** Número grande com a unidade embaixo; o resto em linhas menores. */
function pintarCusto(card, partes) {
    const el = card.querySelector('.magic-custo');
    if (emEdicao(el)) return;
    const cor = un => (un ? ` data-recurso="${un === 'PM' ? 'pm' : 'fe'}"` : '');
    const [[n, un] = ['', ''], ...resto] = partes;
    const linhas = [n !== '' && (un ? `<b class="recurso"${cor(un)}>${n}</b> <small>${un}</small>` : `<small class="custo-livre">${escapeHtml(n)}</small>`),
        ...resto.filter(([v]) => v).map(([v, u]) => ` <small class="recurso"${cor(u)}>${v > 0 ? '+' : '−'}${Math.abs(v)} ${u}</small>`)];
    const html = linhas.filter(Boolean).join('');
    if (el.innerHTML !== html) el.innerHTML = html;
}

/** O anel do Arcanismo gira 45 graus por PM que os aprimoramentos marcados põem; os que não custam PM giram um passo cada. */
function girarAnel(card) {
    const passos = maisDosMarcados(card).pm || card.querySelectorAll('.apr-item :checked').length;
    card.style.setProperty('--volta', `${passos * 45}deg`);
}

/** Teste de Fé (livro, "Gastando Fé"): um dado do tamanho da Fé máxima, que precisa sair menor que a Fé atual. */
function atualizarTesteDeFe(card) {
    const max = lerNumero('fe-total'), chance = Math.min(max, lerNumero('fe-atual') - 1), chave = `${chance}/${max}`;
    const teste = card.querySelector('.carta-teste');
    if (teste.dataset.fe === chave) return;
    teste.dataset.fe = chave;
    teste.hidden = !max;
    teste.innerHTML = `<b>Teste de Fé.</b> ${chance > 0 ? `Com ${chance + 1} de Fé, ela atende se o ${enfeitarLinha('d' + max)} cair em ${chance} ou menos.` : 'Com a Fé que você tem agora, ela não atende.'}`;
    card.querySelector('.carta-anel').outerHTML = anel('teurgia', max, chance);
}

const pmDaMagia = card => parseInt(lerCampo(card.querySelector('.magic-custo')).match(/\d+/)?.[0], 10) || 0;

/** Todas as magias da ficha, com os números escritos no cartão. */
export function getMagiasDaFicha() {
    return Array.from(document.querySelectorAll('[data-magic-sheet] .magic-card'), card => ({
        nome: nomeDaMagia(card), livro: card.dataset.livro || nomeDaMagia(card), la: laEscrito(card), custo: pmDaMagia(card), arcana: card.dataset.tipo === 'arcanismo',
    }));
}

/** Magias de Arcanismo da ficha, para os poderes que pedem a escolha de uma. */
export function getMagiasArcanas() {
    return getMagiasDaFicha().filter(m => m.arcana && m.nome);
}

// ========== Poderes usados ao conjurar ==========
let poderesDaFicha = [];
/** Nomes dos poderes na aba Habilidades (efeitos-passivos-ui.js). */
export function setPoderesDaFicha(nomes) {
    if (nomes.join('\n') === poderesDaFicha.join('\n')) return;
    poderesDaFicha = nomes;
    atualizarMagiasAuto();
}

const linhaDoPoder = ({ nome, custo, texto, pontos }, ficha) => `<li class="apr-item" data-poder="${escapeHtml(nome)}"><label>
        <input type="checkbox" aria-label="${escapeHtml(nome)}"><i class="apr-marca" aria-hidden="true"></i>
        <span class="apr-custo" data-texto="${custo || ''}">${custo ? enfeitarLinha(custo) : 'sem custo'}</span>
    </label><div class="apr-texto"><b>${escapeHtml(nome)}.</b> ${enfeitarLinha(texto)}${pontos ? ` <label class="apr-pontos">Pontos <input type="number" min="1" max="${pontos(ficha)}" value="1" inputmode="numeric"> de ${pontos(ficha)}</label>` : ''}</div></li>`;

/** Lista, no cartão, os poderes da ficha que cabem nesta magia. As marcas ficam quando a lista muda. */
function listarPoderes(card, apr, ficha) {
    const caixa = card.querySelector('.carta-poderes');
    const textos = Object.values(apr.textos).join(' '), { resistencia, execucao, alcance, duracao } = apr.campos;
    const magia = {
        tipo: card.dataset.tipo, ...rolagensDoTexto(textos),
        resistencia: resistencia !== 'nenhuma' && pedeResistencia(card.dataset.tipo, resistencia, [textos, ...lerAprimoramentos(card).map(a => a.descricao)].join(' ')),
        execucao, alcance, duracao,
    };
    const html = poderesDaConjuracao(poderesDaFicha, magia, ficha).map(p => linhaDoPoder(p, ficha)).join('');
    if (caixa._html !== html) {
        const antes = new Map(poderesMarcados(card).map(p => [p.nome, p.pontos]));
        caixa._html = html;
        caixa.innerHTML = html && `<h4>Dos seus poderes</h4><ol class="aprimoramentos-list">${html}</ol>`;
        caixa.querySelectorAll('.apr-item').forEach(li => {
            if (!antes.has(li.dataset.poder)) return;
            li.querySelector('[type="checkbox"]').checked = true;
            const pontos = li.querySelector('[type="number"]');
            if (pontos) pontos.value = Math.min(antes.get(li.dataset.poder), pontos.max);
        });
    }
    return magia;
}

const poderesMarcados = card => Array.from(card.querySelectorAll('.carta-poderes .apr-item:has(:checked)'), li => ({
    nome: li.dataset.poder, pontos: parseInt(li.querySelector('[type="number"]')?.value, 10) || 0,
}));

const CAMPOS_DA_MAGIA = ['execucao', 'alcance', 'area', 'alvo', 'duracao', 'resistencia'];

/** O que está escrito no cartão com os aprimoramentos marcados: { campos (todos), mudam (só os trocados), textos, dano, cura, dt }. */
function comAprimoramentos(card, info, partes, ficha) {
    const campos = Object.fromEntries(CAMPOS_DA_MAGIA.map(c => [c, lerCampo(info(c)).trim()]));
    const textos = Object.fromEntries(Object.entries(partes).map(([parte, el]) => [parte, lerTexto(el)]));
    const linhas = [...card.querySelectorAll('.magic-aprimoramentos .apr-item')];
    linhas.forEach(li => acertarVezes(li, ficha.nivel));
    const marcados = linhas.filter(li => li.querySelector(':checked')).map(li => ({ texto: lerTexto(li.querySelector('.apr-desc')), vezes: vezesDe(li) }));
    const { campos: mudam, ...resto } = aplicarAprimoramentos(marcados, { campos, textos }, ficha.sab);
    return { ...resto, mudam, campos: { ...campos, ...mudam } };
}

/** Cada cartão mostra o valor final: o que está escrito, o que os poderes mudam sempre e o que foi marcado para esta conjuração.
 *  Um cartão não depende dos outros: o que se mexe dentro de um refaz só a conta dele. `brilha`: o que mudar dá um lampejo. */
function atualizarMagiasAuto(cards = document.querySelectorAll('[data-magic-sheet] .magic-card'), brilha = false) {
    const doAtaque = getBonusAtaque('magia'); // soma também o que vale para todo dano (Mutação Deísta)
    const dt = lerNumero('dt-sab');
    const ficha = { nivel: getNivelPersonagem(), sab: getAtributoComBonus('SAB') };
    cards.forEach(card => {
        const nome = nomeDaMagia(card), bonus = getBonusMagia(nome);
        const info = chave => card.querySelector(`[data-info-key="${chave}"] .magic-info-value`);
        const parte = nome => card.querySelector(`.magic-desc-${nome}`);
        const partes = card.dataset.tipo === 'feromancia' ? { efeito: parte('efeito'), sucesso: parte('sucesso'), fracasso: parte('fracasso') } : { efeito: parte('unica') };
        const foto = brilha && fotografar([...CAMPOS_DA_MAGIA.map(info), ...Object.values(partes)]);
        const apr = comAprimoramentos(card, info, partes, ficha);
        const magia = listarPoderes(card, apr, ficha);
        const usados = somaDaConjuracao(poderesMarcados(card), ficha);
        pintarCusto(card, custoDaMagia(card, bonus));
        const la = card.querySelector('[data-visor="la"]');
        if (la !== document.activeElement) la.value = laDaMagia(card);
        const execucao = usados.execucao || (bonus.execucao && execucaoMaisRapida(magia.execucao, bonus.execucao)) || apr.mudam.execucao;
        pintarCampo(info('execucao'), execucao);
        // Feromancia é sempre por toque: o livro nem escreve o alcance
        const alcance = usados.alcance || (usados.passoDeAlcance && alcanceMaior(magia.alcance)) || magia.alcance || (magia.tipo === 'feromancia' ? 'toque' : '');
        pintarCampo(info('alcance'), (bonus.alcance && alcanceDobrado(alcance)) || alcance);
        ['area', 'alvo', 'duracao'].forEach(c => pintarCampo(info(c), apr.mudam[c]));
        pintarCampo(info('resistencia'), magia.resistencia && dt ? [apr.campos.resistencia, `DT ${dt + bonus.dt + usados.dt + apr.dt}`].filter(Boolean).join(', ') : apr.mudam.resistencia);
        info('resistencia').title = magia.resistencia && bonus.dt ? `DT de Sabedoria ${dt} ${bonus.dt > 0 ? '+' : '−'} ${Math.abs(bonus.dt)} de ${origensDe([`magia-dt:${nome}`, 'magia-dt:todas']).join(' e ')}` : '';
        esconderVazios(card);
        const resumo = ['alcance', 'alvo', 'duracao'].map(c => info(c).textContent).filter(Boolean).join(', ');
        escrever(card.querySelector('.carta-resumo'), magia.tipo === 'teurgia' ? resumo.replace(/^./, l => l.toUpperCase()) : resumo && `, ${resumo}`);
        if (magia.tipo === 'teurgia') atualizarTesteDeFe(card);
        if (magia.tipo === 'arcanismo') girarAnel(card);
        if (magia.tipo === 'feromancia') {
            // só os aprimoramentos sobem a DT (livro, "Produto-caos"); o PM dos poderes, não
            const produto = inertidaoDoAlvo(card) + maisDosMarcados(card, '.magic-aprimoramentos').pm + usados.pontos;
            card.querySelectorAll('.carta-dt').forEach(b => escrever(b, produto));
            card.style.setProperty('--caos', tremor(produto).toFixed(2));
        }
        const soma = {
            dano: { ...apr.dano, dados: doAtaque.dados + bonus.dado + usados.dadoDano, fixo: doAtaque.dano + bonus.dano + usados.dano + apr.dano.fixo },
            cura: { ...apr.cura, dados: getDadosCuraMagia() + bonus.dado + usados.dadoCura, fixo: getBonusDanoMagia() + bonus.dano + usados.cura + apr.cura.fixo },
            teste: bonus.teste,
        };
        Object.entries(partes).forEach(([nome, el]) => pintarTexto(el, somarNoTextoDaMagia(apr.textos[nome], soma)));
        if (foto) lampejar(foto);
    });
}

function bindLaOverflowWatcher() {
    const laAtualInput = document.querySelector('[data-field="la-atual"]');
    const laTotalInput = document.querySelector('[data-field="la-total"]');
    if (laAtualInput) laAtualInput.addEventListener('input', verificarLaOverflow);
    if (laTotalInput) laTotalInput.addEventListener('input', verificarLaOverflow);
    verificarLaOverflow();
}

// ========== Tabs ==========
function getTabAtiva() {
    const btn = document.querySelector('.magic-tab-btn.active');
    return btn ? btn.dataset.magicTab : 'arcanismo';
}

function ativarTab(tab) {
    document.getElementById('tab-magias').dataset.escola = tab;
    document.querySelectorAll('.magic-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.magicTab === tab);
    });
    document.querySelectorAll('.magic-sheet').forEach(sheet => {
        const isActive = sheet.dataset.magicSheet === tab;
        sheet.style.display = isActive ? 'block' : 'none';
    });
}

function initTabs() {
    document.querySelectorAll('.magic-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => ativarTab(btn.dataset.magicTab));
    });
    // Garante que arcanismo está ativado por padrão
    const algumAtivo = document.querySelector('.magic-tab-btn.active');
    ativarTab(algumAtivo ? algumAtivo.dataset.magicTab : 'arcanismo');
}

// ========== Graus ==========
function grauToKey(grau) {
    return grau === 'S' || grau === 's' ? 'grauS' : `grau${grau}`;
}

function atualizarVisibilidadeGraus(sheet) {
    if (!sheet) return;
    ['grau1', 'grau2', 'grau3', 'grau4', 'grauS'].forEach(grauKey => {
        const grauDiv = sheet.querySelector(`.${grauKey}`);
        if (!grauDiv) return;
        const temMagias = grauDiv.querySelectorAll('.magic-card').length > 0;
        grauDiv.style.display = temMagias ? '' : 'none';
    });
}

function atualizarVisibilidadeTodosGraus() {
    document.querySelectorAll('.magic-sheet').forEach(atualizarVisibilidadeGraus);
}

// ========== Nível do personagem ==========
function getNivelPersonagem() {
    const input = document.querySelector('#secao-radar .level-input');
    return input ? parseInt(input.value, 10) || 1 : 1;
}

// ========== Aprimoramentos ==========
function aprimoramentoVisivel(requisito, nivel) {
    if (!requisito) return true;
    const r = requisito.toLowerCase();
    if (r.includes('grau 4')) return nivel >= 15;
    if (r.includes('grau 3')) return nivel >= 10;
    if (r.includes('grau 2')) return nivel >= 5;
    if (r.includes('grau 1')) return true;
    return true;
}

/** O aprimoramento que pode ser pego mais de uma vez ganha "− 2 de 4 +"; o limite pode mudar com o nível e com o texto. */
function acertarVezes(li, nivel) {
    const grau = 1 + [5, 10, 15].filter(n => nivel >= n).length;
    const max = vezesPermitidas(lerTexto(li.querySelector('.apr-desc')), grau);
    let seletor = li.querySelector('.apr-vezes');
    if (max === 1) { seletor?.remove(); delete li.dataset.vezes; return; }
    if (!seletor) {
        li.querySelector('label').insertAdjacentHTML('afterend', `<div class="apr-vezes" role="group" aria-label="Quantas vezes">
            <button type="button" aria-label="Uma vez a menos">−</button><span aria-live="polite"></span><button type="button" aria-label="Uma vez a mais">+</button></div>`);
        seletor = li.querySelector('.apr-vezes');
    }
    const n = li.querySelector('input').checked ? Math.min(vezesDe(li), max) : 0;
    if (n) li.dataset.vezes = n; else delete li.dataset.vezes;
    const [menos, conta, mais] = seletor.children;
    escrever(conta, max < 99 ? `${n} de ${max}` : `${n}×`);
    menos.setAttribute('aria-disabled', n === 0);
    mais.setAttribute('aria-disabled', n === max);
}

/** Põe a descrição formatada na tela; o texto como o jogador escreveu fica em data-texto, de onde se edita e salva. */
function mostrarTexto(el, texto) {
    if (!el) return;
    el.dataset.texto = texto;
    el.classList.add('texto-formatado');
    pintarTexto(el, texto);
}
function pintarTexto(el, texto) {
    if (el.pintado === texto || emEdicao(el)) return;
    el.pintado = texto;
    el.innerHTML = formatarDescricao(texto);
}
const lerTexto = el => el?.dataset.texto || '';

/** A bolinha e o custo marcam o aprimoramento; o clique no texto edita a linha. */
function linhaDoAprimoramento({ custo, descricao, requisito }) {
    const campo = (classe, texto, pintado, vazio) => `<span class="${classe}" tabindex="0" data-vazio="${vazio}" data-texto="${escapeHtml(texto || '')}">${pintado}</span>`;
    return `<li class="apr-item" style="${aprimoramentoVisivel(requisito, getNivelPersonagem()) ? '' : 'display:none;'}"><label>
            <input type="checkbox"><i class="apr-marca" aria-hidden="true"></i>
            ${campo('apr-custo', custo, enfeitarLinha((custo || '').replace(/\bFE\b/g, 'FÉ')), '+1 PM').replace(' tabindex="0"', '')}
        </label><div class="apr-texto">${campo('apr-desc', descricao, enfeitarLinha(descricao || ''), 'O que ele muda')} ${campo('apr-req', requisito, escapeHtml(requisito || ''), 'Requisito, se houver')}</div>
        <button type="button" class="apr-tirar material-symbols-outlined" title="Tirar aprimoramento" aria-label="Tirar aprimoramento">close</button></li>`;
}

function renderAprimoramentos(aprimoramentos) {
    if (!aprimoramentos?.length) return '';
    return `<h4>Aprimoramentos</h4><ol class="aprimoramentos-list">${aprimoramentos.map(linhaDoAprimoramento).join('')}</ol>`;
}

const lerAprimoramentos = card => Array.from(card.querySelectorAll('.magic-aprimoramentos .apr-item'), item => ({
    custo: lerTexto(item.querySelector('.apr-custo')),
    descricao: lerTexto(item.querySelector('.apr-desc')),
    requisito: lerTexto(item.querySelector('.apr-req')),
})).filter(apr => apr.custo || apr.descricao);

// ========== Ícone ==========
/** O selo do cartão: o ícone da magia ou, sem ele, o símbolo da Deusa; vazio, o CSS põe o do tipo. */
function mostrarSelo(card) {
    const { icone, deusa } = card.dataset;
    const id = iconeValido(icone) ? icone : SIMBOLO_DEUSA[deusa];
    card.querySelector('.carta-selo').innerHTML = id ? svgIcone(id) : '';
}

/** Ícone da magia no livro, para as fichas salvas antes de haver ícones. */
function iconeDoLivro(nome, tipo) {
    const n = normalizarMagia(nome);
    return magiasLoader.getData().find(m => m.tipo === tipo && normalizarMagia(m.nome) === n)?.icone || '';
}

// ========== Deusa (Teurgia) ==========
const DEUSAS = ['Agni', 'Thalasya', 'Gaya', 'Zephyra', 'Nixya', 'Aurorya'];
export const SIMBOLO_DEUSA = { agni: 'burning-passion', thalasya: 'water-drop', gaya: 'crystal-cluster', zephyra: 'feathered-wing', nixya: 'moon', aurorya: 'sun' };

/** Cores e gravura vêm do CSS pelo data-deusa; nome desconhecido fica com o cartão básico de Teurgia. */
function aplicarDeusa(card, divindade) {
    const deusa = normalizarMagia(divindade);
    card.dataset.deusa = Object.hasOwn(SIMBOLO_DEUSA, deusa) ? deusa : '';
    mostrarSelo(card);
    card.querySelector('.carta-de-quem').firstChild.data = divindade ? 'Magia de ' : 'Teurgia';
    card.querySelector('[data-info-key="divindade"] .magic-info-value').textContent = divindade;
}

// ========== Construção do card ==========
const TAMANHOS = [['Minúsculo', 'tam-minusculo'], ['Pequeno', 'tam-pequeno'], ['Médio', 'tam-medio'], ['Grande', 'tam-grande'], ['Enorme', 'tam-enorme'], ['Colossal', 'tam-colossal']];
const TIPOS = { arcanismo: 'Arcanismo', feromancia: 'Feromancia', teurgia: 'Teurgia' };
export const nomeDoGrau = grau => (/^s$/i.test(grau) ? 'grau especial' : `${escapeHtml(String(grau))}º grau`);
/** A forma é desenhada na medida do cartão: abrir, fechar, trocar de aba ou de largura desenha de novo. */
const aoMudarDeTamanho = new ResizeObserver(medidas => pintarCartas(medidas.map(({ target }) => target.closest('.magic-card'))));

// `id`: id gravado na ficha (a magia mantém o mesmo cartão aberto/fechado ao recarregar).
// `abertoLegado`: estado de fichas antigas, que não tinham id.
function criarCardMagia(magiaData, tipo, grau, nomeForcado = '', { id, abertoLegado } = {}) {
    const cardId = id || `magia_${Date.now()}_${cardMagiaCounter++}`;
    const collapsed = !cartaoAberto('magia:' + cardId, false, abertoLegado);
    const card = document.createElement('article');
    card.className = `magic-card magic-card--${tipo}`;
    card.dataset.cardId = cardId;
    card.dataset.tipo = tipo;
    card.dataset.grau = grau;

    const isFeromancia = tipo === 'feromancia';
    const isTeurgia = tipo === 'teurgia';

    // Dados iniciais
    const nome = magiaData ? (magiaData.nome || '') : (nomeForcado || '');
    const la = magiaData ? (magiaData.la ?? magiaData.fe ?? 1) : 1;
    const custo = magiaData ? (magiaData.custo || '') : '';
    const execucao = magiaData ? (magiaData.execucao || '') : '';
    const alcance = magiaData ? (magiaData.alcance || '') : '';
    const area = magiaData ? (magiaData.area || '') : '';
    const alvo = magiaData ? (magiaData.alvo || '') : '';
    const duracao = magiaData ? (magiaData.duracao || '') : '';
    const resistencia = magiaData ? (magiaData.resistencia || '') : '';
    const divindade = magiaData ? (magiaData.divindade || '') : '';

    // Descrições
    let descricao = '';
    let descSucesso = '';
    let descFracasso = '';
    if (isFeromancia) {
        descricao = magiaData ? (magiaData.descricao_geral || '') : '';
        descSucesso = magiaData ? (magiaData.descricao_sucesso || '') : '';
        descFracasso = magiaData ? (magiaData.descricao_fracasso || '') : '';
    } else {
        descricao = magiaData ? (magiaData.descricao || '') : '';
    }

    const aprimoramentos = magiaData ? (magiaData.aprimoramentos || []) : [];

    // O que tem data-edita vira campo de texto com um clique (editarCampo); vazio, mostra a dica de data-vazio
    const edita = (campo, vazio) => `data-edita="${campo}" data-vazio="${vazio}" tabindex="0"`;
    function infoField(label, value, dataKey) {
        return `<div class="magic-info-field" data-info-key="${dataKey}">
            <span class="magic-info-label">${label}</span>
            <span class="magic-info-value" ${edita(dataKey, 'escreva')}>${escapeHtml(value || '')}</span>
        </div>`;
    }

    const infoHTML = `
        <div class="magic-info">
            ${infoField('Execução', execucao, 'execucao')}
            ${infoField('Alcance', alcance, 'alcance')}
            ${infoField('Área', area, 'area')}
            ${infoField('Alvo', alvo, 'alvo')}
            ${infoField('Duração', duracao, 'duracao')}
            ${infoField('Resistência', resistencia, 'resistencia')}
            <button type="button" class="carta-mais material-symbols-outlined" title="Preencher outro campo" aria-label="Preencher outro campo">add</button>
        </div>`;

    const descHTML = isFeromancia
        ? `<div class="magic-desc magic-desc--feromancia">
            <div class="magic-desc-efeito" ${edita('efeito', 'O que a magia faz')}></div>
            <div class="carta-fenda">
                <section class="carta-sucesso"><h4>Sucesso</h4><div class="magic-desc-sucesso" ${edita('sucesso', 'O que acontece no sucesso')}></div></section>
                <div class="carta-miolo" title="DT do teste de Magia (Produto-caos)"><b class="carta-dt"></b><small>DT</small></div>
                <section class="carta-fracasso"><h4>Fracasso</h4><div class="magic-desc-fracasso" ${edita('fracasso', 'O que acontece no fracasso')}></div></section>
            </div>
           </div>`
        : `<div class="magic-desc"><div class="magic-desc-unica" ${edita('descricao', 'O que a magia faz')}></div></div>`;

    // Só para a hora da conjuração: nada daqui é salvo
    const alvoHTML = isFeromancia ? `<div class="carta-quem">
            <fieldset><legend>Quem você toca</legend>${TAMANHOS.map(([rotulo, chave]) => `<label title="${rotulo}">
                <input type="radio" name="alvo-${escapeHtml(cardId)}" value="${INERTIDAO_TAMANHO[chave]}" ${chave === 'tam-medio' ? 'checked' : ''}><i style="--g:${INERTIDAO_TAMANHO[chave]}" aria-hidden="true"></i><span>${rotulo}</span></label>`).join('')}
            </fieldset>
            <div class="carta-nivel"><span>Nível</span><button type="button" aria-label="Diminuir nível">−</button><b></b><button type="button" aria-label="Aumentar nível">+</button></div>
            <label class="carta-base"><span>ou a Inertidão da criatura</span><input type="number" class="carta-inertidao" min="0" max="999" inputmode="numeric"><small>+ <span class="carta-la"></span></small></label>
        </div>` : '';

    const aprHTML = renderAprimoramentos(aprimoramentos);

    // texto na letra do cartão, com a lista do sistema transparente por cima
    const escolha = (campo, rotulo, texto, opcoes = '') => `<span class="carta-escolha">${texto}<select data-escolhe="${campo}" aria-label="${rotulo}">${opcoes}</select></span>`;
    const opcao = (valor, texto, atual) => `<option value="${escapeHtml(valor)}" ${valor === atual ? 'selected' : ''}>${escapeHtml(texto)}</option>`;
    const grauEscolhido = String(grau).toUpperCase();
    const seletorDeGrau = escolha('grau', 'Grau', `<span class="carta-grau">${nomeDoGrau(grau)}</span>`, ['1', '2', '3', '4', 'S'].map(g => opcao(g, g === 'S' ? 'Grau especial' : `${g}º grau`, grauEscolhido)).join(''));
    const deusas = [...new Set([...DEUSAS, divindade])].filter(d => d || !divindade);
    const deQuem = isTeurgia ? `Magia de <span data-info-key="divindade"><span class="magic-info-value">${escapeHtml(divindade)}</span></span>`
        : isFeromancia ? 'Feromancia' : 'Arcanismo';
    card.innerHTML = `<div class="carta-corpo">
        ${isFeromancia ? '<canvas class="carta-caos" aria-hidden="true"></canvas>'.repeat(2) + '<canvas aria-hidden="true"></canvas>' : ''}
        ${tipo === 'arcanismo' ? ESBOCO : ''}
        <div class="magic-card-header">
            <button type="button" class="carta-selo" title="Trocar ícone" aria-label="Escolher o ícone da magia"></button>
            <div class="carta-titulo">
                <h3 class="magic-nome" ${edita('nome', 'Nome da magia')}>${escapeHtml(nome)}</h3>
                <p class="carta-sub"><span class="carta-aberta">${isTeurgia ? escolha('deusa', 'Deusa', `<span class="carta-de-quem">${deQuem}</span>`, deusas.map(d => opcao(d, d || 'Sem Deusa', divindade)).join('')) : deQuem}, ${seletorDeGrau}${isTeurgia ? `<span class="carta-onde">, ${escolha('fonte', 'Fonte armazenada', '<span class="magic-fonte-badge"></span>')}</span>` : ', '}</span><span class="carta-la-campo">${isTeurgia ? '' : '<span class="carta-la">LA</span>'}<input type="number" class="magic-la-input" value="${escapeHtml(String(la))}" min="0" title="Limite Arcano" aria-label="Limite Arcano"></span><span class="carta-resumo"></span></p>
            </div>
            ${isFeromancia ? '<div class="carta-dtc" title="DT do teste de Magia (Produto-caos)"><b class="carta-dt"></b><small>DT</small></div>' : ''}
            <div class="carta-custo">${isTeurgia ? '<i class="carta-gravura" aria-hidden="true"></i>' : tipo === 'arcanismo' ? simbolo(grau) : ''}${isFeromancia ? '' : anel(tipo)}<div class="magic-custo" ${edita('custo', 'auto')} data-texto="${escapeHtml(custo)}"></div></div>
            <button class="btn-magic-minimize" type="button" title="Abrir ou fechar">
                <span class="material-symbols-outlined">expand_less</span>
            </button>
        </div>
        <div class="carta-acoes">
            ${tipo === 'arcanismo' ? `<button class="btn-magic-grimorio" type="button" title="No Grimório Arcano: gasta o LA do grimório, não o seu" aria-label="Guardar no Grimório Arcano" aria-pressed="false" hidden>
                <span class="material-symbols-outlined">auto_stories</span>
            </button>` : ''}
        </div>
        <div class="magic-card-body">
            ${infoHTML}
            ${descHTML}
            ${alvoHTML}
            ${isTeurgia ? '<p class="carta-teste" hidden></p>' : ''}
            <div class="magic-aprimoramentos">${aprHTML}</div>
            <button type="button" class="carta-novo-apr"><span class="material-symbols-outlined" aria-hidden="true">add</span>Aprimoramento</button>
            <div class="carta-poderes"></div>
        </div>
    </div><svg class="carta-fio" aria-hidden="true"></svg>`;
    card.dataset.icone = iconeValido(magiaData?.icone) ? magiaData.icone : iconeDoLivro(nome, tipo);
    if (isTeurgia) { aplicarDeusa(card, divindade); anexarFonteBadge(card, ''); } else mostrarSelo(card);
    const selo = card.querySelector('.carta-selo');
    selo.addEventListener('click', () => abrirPaleta(selo, '', null, card.dataset.icone, icone => {
        card.dataset.icone = icone;
        mostrarSelo(card);
        notifyFichaChanged();
    }));
    mostrarTexto(card.querySelector('.magic-desc-efeito, .magic-desc-unica'), descricao);
    mostrarTexto(card.querySelector('.magic-desc-sucesso'), descSucesso);
    mostrarTexto(card.querySelector('.magic-desc-fracasso'), descFracasso);

    // Minimizar
    setupCardMinimize(card, '.btn-magic-minimize', '.magic-card-body', collapsed, {
        animar: (definir, fechar) => dobrar(card, definir, fechar),
        onUserToggle: (minimizado) => lembrarCartao('magia:' + cardId, !minimizado),
    });

    // Alvo e aprimoramentos refazem a conta e param aqui: a ficha não fica "não salva" por causa deles
    const corpo = card.querySelector('.magic-card-body');
    ['input', 'change'].forEach(ev => corpo.addEventListener(ev, e => { e.stopPropagation(); atualizarMagiasAuto([card], !!e.target.closest('.apr-item')); }));
    card.querySelectorAll('.carta-nivel button').forEach((btn, i) => btn.addEventListener('click', () => {
        const nivel = Number(card.querySelector('.carta-nivel b').textContent) + (i ? 1 : -1);
        card.dataset.nivelAlvo = Math.max(1, nivel);
        atualizarMagiasAuto([card]);
    }));
    const folha = card.querySelector('.carta-corpo');
    aoMudarDeTamanho.observe(folha);

    // LA input -> atualiza total
    const laInput = card.querySelector('.magic-la-input');
    laInput.addEventListener('input', () => atualizarLaAtual([card]));
    let vezes = null; // a Magia Favorita multiplica o LA: o valor de quando a edição começou desfaz a conta
    criarVisor(laInput, {
        nome: 'la', classe: 'magic-la-input',
        aoSair() { vezes = null; atualizarMagiasAuto([card]); },
        aoEditar(v) {
            vezes ??= laDaMagia(card) / laEscrito(card) || 1;
            laInput.value = v && Math.round(Number(v) / vezes);
            laInput.dispatchEvent(new Event('input', { bubbles: true }));
        },
    });

    card.querySelector('.btn-magic-grimorio')?.addEventListener('click', () => {
        if (card.dataset.noGrimorio) delete card.dataset.noGrimorio; else card.dataset.noGrimorio = '1';
        atualizarLaAtual();
        notifyFichaChanged();
    });

    ligarEdicao(card);

    // Remover
    criarBotaoExcluir(card, 'magia', () => {
        const snap = snapshotMagia(card);
        // apagar a magia montada limpa as opções do Magnum Opus; senão ela voltaria na mesma hora
        const dono = card.dataset.dependeDe && document.querySelector(`.card-power[data-card-id="${CSS.escape(card.dataset.dependeDe)}"]`);
        const opcoesDoDono = dono?.dataset.escolha;
        if (dono) dono.dataset.escolha = '';
        // Release Fonte capacity if linked
        if (card.dataset.fonteId && card.dataset.fonteFe) {
            removeSpellFromFonte(card.dataset.fonteId, parseInt(card.dataset.fonteFe, 10) || 0, card);
        }
        const sheetEl = card.closest('.magic-sheet');
        esquecerCartao('magia:' + cardId);
        card.remove();
        atualizarLaAtual();
        if (sheetEl) atualizarVisibilidadeGraus(sheetEl);
        offerUndo('Magia removida', () => {
            lembrarCartao('magia:' + cardId, !snap.collapsed);
            if (dono) dono.dataset.escolha = opcoesDoDono;
            inserirMagiaSalva(snap, snap.tipo, { religarFonte: true });
            atualizarLaAtual();
            if (snap.tipo) ativarTab(snap.tipo);
            document.dispatchEvent(new Event('ficha:changed', { bubbles: true }));
        });
        document.dispatchEvent(new Event('ficha:changed', { bubbles: true }));
    });

    const linhaDoExcluir = card.querySelector('.combat-card__acoes');
    card.querySelector('.carta-acoes').append(linhaDoExcluir.firstElementChild);
    linhaDoExcluir.remove();

    return card;
}

// ========== Edição no próprio cartão ==========
/** Área, resistência e outros sem nada escrito ficam escondidos; numa magia ainda em branco, ou pelo "+", aparecem para preencher. */
function esconderVazios(card) {
    const info = card.querySelector('.magic-info'), campos = [...info.querySelectorAll('.magic-info-value')];
    campos.forEach(el => { if (!emEdicao(el)) el.parentElement.classList.toggle('vazio', !el.textContent); });
    const semNada = ['execucao', 'alvo', 'duracao'].every(c => info.querySelector(`[data-info-key="${c}"]`).classList.contains('vazio'));
    info.classList.toggle('em-branco', semNada);
    info.querySelector('.carta-mais').hidden = semNada || !campos.some(el => el.parentElement.classList.contains('vazio'));
}

function ligarEdicao(card) {
    card.addEventListener('click', e => {
        if (e.target.closest('a') || !getSelection().isCollapsed) return; // seguir link ou selecionar texto não é editar
        const el = e.target.closest('[data-edita]'), apr = e.target.closest('.apr-texto > span, .apr-item.editando .apr-custo');
        const ponto = { x: e.clientX, y: e.clientY };
        if (el) editarCampo(card, el, ponto);
        else if (apr) { editarAprimoramento(card, apr, ponto); if (e.target.closest('label')) e.preventDefault(); }
    });
    card.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || emEdicao(e.target)) return;
        if (e.target.matches('[data-edita]')) editarCampo(card, e.target);
        else if (e.target.matches('.apr-texto > span')) editarAprimoramento(card, e.target);
        else return;
        e.preventDefault();
    });

    const info = card.querySelector('.magic-info');
    card.querySelector('.carta-mais').addEventListener('click', () => {
        info.classList.add('completa');
        editarCampo(card, info.querySelector('.vazio .magic-info-value'));
    });
    info.addEventListener('focusout', e => { if (!info.contains(e.relatedTarget)) info.classList.remove('completa'); });

    card.querySelector('.carta-novo-apr').addEventListener('click', () => {
        const caixa = card.querySelector('.magic-aprimoramentos'), lista = caixa.querySelector('ol');
        if (lista) lista.insertAdjacentHTML('beforeend', linhaDoAprimoramento({}));
        else caixa.innerHTML = renderAprimoramentos([{}]);
        editarAprimoramento(card, caixa.querySelector('.apr-item:last-child .apr-custo'));
    });
    const lista = card.querySelector('.magic-aprimoramentos');
    lista.addEventListener('pointerdown', e => { if (e.target.closest('.apr-tirar')) e.preventDefault(); }); // o foco fica na linha até o clique
    lista.addEventListener('click', e => {
        const passo = e.target.closest('.apr-vezes button');
        if (passo) {
            if (passo.getAttribute('aria-disabled') === 'true') return;
            const linha = passo.closest('.apr-item'), marca = linha.querySelector('input');
            const n = (marca.checked ? vezesDe(linha) : 0) + (passo.nextElementSibling ? -1 : 1);
            marca.checked = n > 0;
            linha.dataset.vezes = n;
            atualizarMagiasAuto([card], true);
            return;
        }
        const li = e.target.closest('.apr-tirar')?.closest('.apr-item');
        if (!li) return;
        const antes = lerAprimoramentos(card);
        li.querySelectorAll('[data-texto]').forEach(el => { el.dataset.texto = ''; });
        document.activeElement.blur(); // linha sem nada escrito sai sozinha
        notifyFichaChanged();
        offerUndo('Aprimoramento removido', () => {
            lista.innerHTML = renderAprimoramentos(antes);
            atualizarMagiasAuto([card]);
            notifyFichaChanged();
        });
    });

    card.addEventListener('focusin', e => { if (e.target.dataset.escolhe === 'fonte') listarFontes(card, e.target); });
    card.addEventListener('change', e => {
        const { escolhe } = e.target.dataset, { value } = e.target;
        if (escolhe === 'grau') mudarDeGrau(card, value);
        else if (escolhe === 'deusa') aplicarDeusa(card, value);
        else if (escolhe !== 'fonte') return;
        if (card.dataset.tipo === 'teurgia') religarFonte(card, escolhe === 'fonte' ? value : card.dataset.fonteId);
        atualizarMagiasAuto([card]);
        notifyFichaChanged();
    });
}

/** O campo clicado mostra o texto como foi escrito e aceita edição ali mesmo. Cada tecla já conta como mudança da ficha. */
function editarCampo(card, el, ponto) {
    if (document.body.classList.contains('mode-readonly')) return;
    if (card.dataset.collapsed === 'true') { card.querySelector('.btn-magic-minimize').click(); return; }
    const campo = el.dataset.edita, emFe = campo === 'custo' && card.dataset.tipo === 'teurgia';
    const linhas = !!el.closest('.magic-desc');
    if (campo === 'nome') card.nomeAntes ??= nomeDaMagia(card);
    editarNoLugar(el, [{ el, linhas, texto: lerCampo(el) || (emFe ? String(laEscrito(card)) : '') }], {
        ponto: campo === 'custo' ? null : ponto,
        aoDigitar(_, texto) {
            // na Teurgia o número é o custo em Fé, guardado no LA; qualquer outro texto é um custo escrito
            const soFe = emFe && /^\d*$/.test(texto);
            if (soFe) card.querySelector('.magic-la-input').value = texto || 0;
            if (campo !== 'nome') el.dataset.texto = soFe ? '' : texto;
            notifyFichaChanged();
        },
        aoSair() {
            if (linhas) { delete el.pintado; mostrarTexto(el, lerTexto(el)); }
            else if (campo === 'nome') renomear(card, el.textContent = el.textContent.trim().replace(/\s+/g, ' '));
            else if (campo !== 'custo') escreverCampo(el, lerCampo(el));
            if (!['nome', 'custo'].includes(campo)) { atualizarMagiasAuto([card]); return; }
            // nome (Magia Favorita) e custo em Fé mexem no LA que a magia ocupa
            if (card.dataset.tipo === 'teurgia') religarFonte(card, card.dataset.fonteId);
            atualizarLaAtual();
            pintarCartas([card]); // o desenho da Feromancia nasce do nome
        },
    });
}

/**
 * Os poderes que escolheram esta magia seguem o nome novo. Sem nome, ela continua atendendo pelo antigo.
 * shortcut: a escolha é salva pelo nome, então duas magias de nome igual dividem o poder; salvar o id do cartão se isso aparecer.
 */
function renomear(card, nome) {
    const antes = card.nomeAntes;
    if (!nome) return;
    delete card.nomeAntes;
    if (!antes || antes === nome) return;
    card.dataset.livro ??= antes; // a Magia Favorita reconhece a magia pelo nome do livro
    document.dispatchEvent(new CustomEvent('magia:renomeada', { detail: { antes, nome } }));
    notifyFichaChanged();
}

/** A linha inteira do aprimoramento abre de uma vez: custo, texto e requisito. Sem custo e sem texto, ela sai. */
function editarAprimoramento(card, foco, ponto) {
    if (document.body.classList.contains('mode-readonly')) return;
    const li = foco.closest('.apr-item');
    li.classList.add('editando');
    editarNoLugar(li, Array.from(li.querySelectorAll('[data-texto]'), el => ({ el, texto: lerTexto(el) })), {
        foco, ponto,
        aoDigitar(el, texto) { el.dataset.texto = texto; atualizarMagiasAuto([card]); notifyFichaChanged(); },
        aoSair() {
            const [custo, descricao, requisito] = Array.from(li.querySelectorAll('[data-texto]'), lerTexto), marcado = li.querySelector('input').checked;
            if (custo || descricao) {
                li.insertAdjacentHTML('afterend', linhaDoAprimoramento({ custo, descricao, requisito }));
                li.nextElementSibling.querySelector('input').checked = marcado;
                li.nextElementSibling.dataset.vezes = vezesDe(li);
            }
            li.remove();
            const caixa = card.querySelector('.magic-aprimoramentos');
            if (!caixa.querySelector('li')) caixa.innerHTML = '';
            atualizarMagiasAuto([card]);
        },
    });
}

function mudarDeGrau(card, grau) {
    card.dataset.grau = grau;
    card.querySelector('.carta-grau').textContent = nomeDoGrau(grau);
    if (card.dataset.tipo === 'arcanismo') card.querySelector('.carta-simbolo').outerHTML = simbolo(grau);
    const sheet = card.closest('.magic-sheet'), lugar = sheet.querySelector(`.${grauToKey(grau)}`);
    (lugar.querySelector(`.card-${card.dataset.tipo}`) || lugar).append(card);
    atualizarVisibilidadeGraus(sheet);
    card.scrollIntoView({ block: 'nearest' });
}

function listarFontes(card, select) {
    select.innerHTML = '<option value="">Sem Fonte</option>' + getFontes().map(f =>
        `<option value="${escapeHtml(f.id)}">${escapeHtml(f.displayName)}${f.deusa ? ', ' + escapeHtml(f.deusa) : ''} (${f.usedLa}/${f.laMax})</option>`).join('');
    select.value = card.dataset.fonteId || '';
}

/** Guarda a magia na Fonte `nova` com o nome, o grau e a Fé que ela tem agora, e a tira da que a guardava. */
function religarFonte(card, nova = '') {
    const { fonteId: velha, fonteFe } = card.dataset;
    if (!velha && !nova) return;
    if (velha) removeSpellFromFonte(velha, parseInt(fonteFe, 10) || 1, card);
    card.dataset.fonteId = nova;
    card.dataset.fonteFe = laEscrito(card) || 1;
    if (nova) {
        addSpellToFonte(nova, Number(card.dataset.fonteFe), card.dataset.grau, nomeDaMagia(card), card);
        const deusa = lerCampo(card.querySelector('[data-info-key="divindade"] .magic-info-value'));
        if (nova !== velha && deusa) setFonteDeusa(nova, deusa);
    }
    anexarFonteBadge(card, nova);
}

/** Magia escrita do zero: já nasce aberta e, sem nome, pedindo um. */
function abrirEmBranco(card) {
    card.querySelector('.btn-magic-minimize').click();
    const nome = card.querySelector('.magic-nome');
    if (!nome.textContent) editarCampo(card, nome);
}

// ========== Autocomplete ==========
function criarAutocompleteMagias(inputEl) {
    let dropdown = document.querySelector('.autocomplete-magias-dropdown');
    if (!dropdown) {
        dropdown = document.createElement('div');
        dropdown.className = 'autocomplete-magias-dropdown';
        dropdown.setAttribute('role', 'listbox');
        dropdown.setAttribute('aria-label', 'Magias encontradas');
        const container = inputEl.closest('.magic-container-searcher');
        if (container) {
            container.style.position = 'relative';
            container.appendChild(dropdown);
        }
    }
    return dropdown;
}

function fecharAutocompleteMagias() {
    const dropdown = document.querySelector('.autocomplete-magias-dropdown');
    if (dropdown) dropdown.style.display = 'none';
}

function mostrarAutocompleteMagias(inputEl, query) {
    const dropdown = criarAutocompleteMagias(inputEl);
    if (!query || query.trim() === '') {
        fecharAutocompleteMagias();
        return;
    }
    if (magiasLoader.isLoading() || magiasLoader.hasError()) {
        fecharAutocompleteMagias();
        return;
    }

    const resultados = buscarPorNome(magiasLoader.getData(), query);
    if (resultados.length === 0) {
        fecharAutocompleteMagias();
        return;
    }

    dropdown.innerHTML = '';
    resultados.forEach(m => {
        const item = document.createElement('div');
        const teurgia = m.tipo === 'teurgia';
        item.className = `achado achado--${m.tipo}`;
        if (teurgia) item.dataset.deusa = normalizarMagia(m.divindade);
        item.setAttribute('role', 'option');
        // na Teurgia o número é o custo em Fé, como no cartão
        item.innerHTML = `
            <span class="achado-custo${teurgia ? ' achado-custo--fe' : ''}"><b>${Number(m.la ?? m.fe) || 0}</b><small>${teurgia ? 'FÉ' : 'LA'}</small></span>
            <span class="achado-selo">${iconeValido(m.icone) ? svgIcone(m.icone) : ''}</span>
            <span class="achado-texto">
                <strong>${marcarTrecho(m.nome, query)}</strong>
                <small>${teurgia && m.divindade ? `Teurgia de ${escapeHtml(m.divindade)}` : TIPOS[m.tipo]}, ${nomeDoGrau(m.grau || 1)}</small>
            </span>`;
        item.addEventListener('mousedown', e => e.preventDefault());
        item.addEventListener('click', () => {
            fecharAutocompleteMagias();
            adicionarMagia(inputEl, m);
        });
        dropdown.appendChild(item);
    });

    dropdown.style.display = 'block';
    dropdown.scrollTop = 0;
}

function setupAutocompleteKeyboardMagias(inputEl) {
    let currentIndex = -1;
    const marcar = items => items.forEach((item, i) => {
        item.classList.toggle('achado--ativo', i === currentIndex);
        item.setAttribute('aria-selected', i === currentIndex);
        if (i === currentIndex) item.scrollIntoView({ block: 'nearest' });
    });
    inputEl.addEventListener('input', () => { currentIndex = -1; }); // a lista mudou
    inputEl.addEventListener('keydown', (e) => {
        const dropdown = document.querySelector('.autocomplete-magias-dropdown');
        const visible = dropdown && dropdown.style.display === 'block';
        const items = visible ? dropdown.querySelectorAll('.achado') : [];

        if (visible && items.length) {
            if (e.key === 'ArrowDown' || e.key === 'Tab') {
                e.preventDefault();
                currentIndex = (currentIndex + 1) % items.length;
                marcar(items);
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                currentIndex = (Math.max(currentIndex, 0) - 1 + items.length) % items.length;
                marcar(items);
                return;
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                if (currentIndex >= 0 && items[currentIndex]) {
                    items[currentIndex].click();
                    return;
                }
            }
            if (e.key === 'Escape') {
                fecharAutocompleteMagias();
                currentIndex = -1;
                return;
            }
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            document.getElementById('btn-add-magic')?.click();
        }
    });

    document.addEventListener('click', (e) => {
        const dropdown = document.querySelector('.autocomplete-magias-dropdown');
        if (!inputEl.contains(e.target) && !dropdown?.contains(e.target)) {
            fecharAutocompleteMagias();
            currentIndex = -1;
        }
    });
}

// ========== Fonte Badge on Teurgia card ==========
function anexarFonteBadge(card, fonteId) {
    const fonte = getFontes().find(f => f.id === fonteId);
    card.querySelector('.magic-fonte-badge').textContent = fonte ? `em ${fonte.displayName}` : 'sem Fonte';
}

// ========== Fonte Selection for Teurgia ==========
export function getFontesNoInventario() {
    const ids = new Set();
    for (const card of document.querySelectorAll('.item-card[data-card-id]')) {
        if (card.querySelector('.item-categoria-select')?.value === 'fonte') ids.add(card.dataset.cardId);
    }
    return getFontes().filter(fonte => ids.has(fonte.id));
}

// ========== Adição de Magia ==========
export function getMagiasCatalogo() {
    return magiasLoader.getData();
}

/** Teurgia espera o jogador escolher a Fonte no livro; as outras entram na hora. Devolve a promessa do cartão, ou de null. */
export async function adicionarMagiaCatalogo(magiaBD, { exigirFonteCompativel = false } = {}) {
    if (!magiaBD) return null;
    const magia = { ...magiaBD };
    const tipo = (magia.tipo || '').toLowerCase();
    if (!['arcanismo', 'feromancia', 'teurgia'].includes(tipo)) {
        alert('Erro: magia má catalogada');
        return null;
    }

    const grau = magia.grau || 1;
    const grauKey = grauToKey(grau);

    if (tipo === 'teurgia') {
        const spellDeusa = magia.divindade || '';
        const fonteId = await escolherFonte({ nome: magia.nome, grau, fe: magia.fe || magia.la || 1, divindade: spellDeusa, icone: magia.icone }, getFontesNoInventario(), exigirFonteCompativel);
        if (fonteId === null) return null;
        magia._selectedFonteId = fonteId;
        if (spellDeusa) setFonteDeusa(fonteId, spellDeusa);
    }

    const sheet = document.querySelector(`[data-magic-sheet="${tipo}"]`);
    if (!sheet) {
        alert('Erro: sheet não encontrada para o tipo ' + tipo);
        return null;
    }

    const grauDiv = sheet.querySelector(`.${grauKey}`);
    if (!grauDiv) {
        alert('Erro: grau não encontrado');
        return null;
    }

    const card = criarCardMagia(magia, tipo, String(grau));

    if (magia._selectedFonteId) {
        card.dataset.fonteId = magia._selectedFonteId;
        const fe = magia.fe || magia.la || 1;
        card.dataset.fonteFe = fe;
        addSpellToFonte(magia._selectedFonteId, fe, grau, magia.nome || '', card);
        anexarFonteBadge(card, magia._selectedFonteId);
    }

    const innerContainer = grauDiv.querySelector(`.card-${tipo}`) || grauDiv;
    innerContainer.appendChild(card);
    atualizarVisibilidadeGraus(sheet);
    atualizarLaAtual();
    ativarTab(tipo);
    notifyFichaChanged();
    return card;
}

async function adicionarMagia(inputEl, magiaPronta = null) {
    const nome = (magiaPronta?.nome || inputEl.value).trim();

    const magiaNorm = normalizarMagia(nome);
    const magiaBD = magiaPronta
        || ((!magiasLoader.hasError() && !magiasLoader.isLoading() && nome !== '')
            ? magiasLoader.getData().find(m => normalizarMagia(m.nome) === magiaNorm)
            : null);

    if (magiaBD) {
        const card = await adicionarMagiaCatalogo(magiaBD);
        if (!card) return;
    } else {
        // Não encontrada no JSON: adiciona na tab ativa com dados vazios
        const tabAtiva = getTabAtiva();
        const grau = '1';
        const grauKey = grauToKey(grau);

        // Teurgia vazia também exige Fonte
        if (tabAtiva === 'teurgia') {
            const fonteId = await escolherFonte({ nome, grau, fe: 1, divindade: '' }, getFontesNoInventario());
            if (fonteId === null) return;
            const sheet = document.querySelector('[data-magic-sheet="teurgia"]');
            if (!sheet) return;
            const grauDiv = sheet.querySelector(`.${grauKey}`);
            if (!grauDiv) return;
            const card = criarCardMagia(null, 'teurgia', grau, nome);
            card.dataset.fonteId = fonteId;
            card.dataset.fonteFe = 1;
            addSpellToFonte(fonteId, 1, grau, nome || 'Magia vazia', card);
            anexarFonteBadge(card, fonteId);
            (grauDiv.querySelector('.card-teurgia') || grauDiv).appendChild(card);
            atualizarVisibilidadeGraus(sheet);
            atualizarLaAtual();
            ativarTab('teurgia');
            inputEl.value = '';
            fecharAutocompleteMagias();
            abrirEmBranco(card);
            return;
        }

        const sheet = document.querySelector(`[data-magic-sheet="${tabAtiva}"]`);
        if (!sheet) return;

        const grauDiv = sheet.querySelector(`.${grauKey}`);
        if (!grauDiv) return;

        const card = criarCardMagia(null, tabAtiva, grau, nome);

        const innerContainer = grauDiv.querySelector(`.card-${tabAtiva}`) || grauDiv;
        innerContainer.appendChild(card);

        atualizarVisibilidadeGraus(sheet);
        atualizarLaAtual();
        inputEl.value = '';
        fecharAutocompleteMagias();
        abrirEmBranco(card);
        return;
    }

    inputEl.value = '';
    fecharAutocompleteMagias();
    inputEl.focus();
}

// ========== Magia montada por um poder (Magnum Opus) ==========
const magiasGuardadas = new Map(); // poder → a magia que saiu com ele, para o desfazer devolver nome e edições

/**
 * Deixa na ficha a magia que as opções do poder pedem, e tira a de poder que saiu. A ligação é pelo id do cartão:
 * mudar o nome da magia não a solta. As edições do jogador só são refeitas quando as opções mudam; o nome, nunca.
 */
export function sincronizarMagiaDoPoder(poder, notificar = true) {
    const receita = poder?.receita.length ? JSON.stringify(poder.receita) : '';
    let atual = null;
    let mudou = false;
    document.querySelectorAll('.magic-card[data-depende-de]').forEach(card => {
        if (receita && !atual && card.dataset.dependeDe === poder.id) { atual = card; return; }
        magiasGuardadas.set(card.dataset.dependeDe, snapshotMagia(card));
        esquecerCartao('magia:' + card.dataset.cardId);
        card.remove();
        mudou = true;
    });
    if (receita && atual?.dataset.receita !== receita) {
        const antes = atual ? snapshotMagia(atual) : magiasGuardadas.get(poder.id);
        const nova = antes?.receita === receita ? antes
            : { nome: 'Magnum Opus', grau: '1', icone: 'quill-ink', ...antes, ...montarMagnumOpus(poder.receita), receita, dependeDe: poder.id };
        const card = inserirMagiaSalva(nova, 'arcanismo');
        atual?.replaceWith(card);
        mudou = true;
    }
    if (!mudou) return;
    atualizarVisibilidadeTodosGraus();
    atualizarLaAtual();
    if (notificar) notifyFichaChanged();
}

// ========== Inicialização ==========
let laPorPoder = '';

export async function initMagias() {
    await magiasLoader.load();

    const inputBusca = document.querySelector('.magic-searchbox input');
    if (!inputBusca) return console.error('[Magias] .magic-searchbox input não encontrado');

    const btnAdicionar = document.getElementById('btn-add-magic');
    if (!btnAdicionar) return console.error('[Magias] #btn-add-magic não encontrado');

    // Tabs
    initTabs();

    // Oculta todos os graus inicialmente
    atualizarVisibilidadeTodosGraus();

    // LA overflow watcher
    bindLaOverflowWatcher();
    document.querySelector('[data-field="dt-sab"]')?.addEventListener('input', () => atualizarMagiasAuto());
    document.addEventListener('incrementos:mudou', () => {
        atualizarProdutoCaos();
        // o total escrito à mão só é refeito quando um poder muda o que as magias ocupam
        const ocupado = JSON.stringify([getLaDoGrimorio(), ...getMagiasArcanas().map(m => getBonusMagia(m.nome).la)]);
        if (ocupado !== laPorPoder && (/[1-9]/.test(ocupado) || /[1-9]/.test(laPorPoder))) atualizarLaAtual();
        else { atualizarMagiasAuto(); verificarLaOverflow(); }
        laPorPoder = ocupado;
    });

    // Nível, Fé e tamanho mudam em outras abas: a conta é refeita quando esta aparece
    let largura = 0; // abrir um cartão só muda a altura, e a conta não depende dela
    new ResizeObserver(([{ contentRect: { width } }]) => {
        if (width === largura) return;
        largura = width;
        if (width && !isHydrating()) atualizarMagiasAuto();
    }).observe(document.querySelector('.magics-container'));
    document.addEventListener('ficha:tema-mudou', () => pintarCartas(document.querySelectorAll('.magic-card--feromancia')));

    // Autocomplete
    inputBusca.addEventListener('input', (e) => mostrarAutocompleteMagias(inputBusca, e.target.value));
    inputBusca.addEventListener('blur', () => setTimeout(fecharAutocompleteMagias, 200));
    setupAutocompleteKeyboardMagias(inputBusca);

    // Adicionar
    btnAdicionar.addEventListener('click', () => adicionarMagia(inputBusca));

    bindEmptyHint(document.querySelector('.magics-container'), '.magic-card', 'Nenhuma magia ainda.');

    // Atualiza LA atual se cards já existirem (caso de carregamento de estado salvo)
    atualizarLaAtual();

    // Listener para mudanças manuais no la-total
    const laTotalInput = document.querySelector('[data-field="la-total"]');
    if (laTotalInput) {
        laTotalInput.addEventListener('input', verificarLaOverflow);
    }

    // Garante grau 1 visível se tiver magias estáticas no HTML
    atualizarVisibilidadeTodosGraus();

    // Recalc when Fonte cascade-removes spells
    document.addEventListener('magias:recalc-la', () => {
        atualizarLaAtual();
        atualizarVisibilidadeTodosGraus();
    });

    console.log('[Magias] Inicializado com sucesso');
}

/** Marcas do cartão (as dos poderes e o ícone); só vão para a ficha salva quando existem. */
const MARCAS_DA_MAGIA = ['noGrimorio', 'dependeDe', 'receita', 'icone', 'livro'];
function marcasDaMagia(card) {
    return Object.fromEntries(MARCAS_DA_MAGIA.filter(m => card.dataset[m]).map(m => [m, card.dataset[m]]));
}

export function getMagiasState() {
    return Object.fromEntries(Array.from(document.querySelectorAll('.magic-sheet'), sheet => [
        sheet.dataset.magicSheet,
        Array.from(sheet.querySelectorAll('.magic-card'), card => {
            const { tipo, collapsed, ...magia } = snapshotMagia(card);
            return magia;
        }),
    ]));
}

function snapshotMagia(card) {
    const tipo = card.dataset.tipo;
    const grau = card.dataset.grau || '1';
    const la = parseInt(card.querySelector('.magic-la-input')?.value, 10) || 1;
    const nome = nomeDaMagia(card); // no meio da edição vai o nome de antes, que é o dos poderes; o novo é salvo ao sair
    const custo = lerCampo(card.querySelector('.magic-custo'));
    const getInfo = key => lerCampo(card.querySelector(`[data-info-key="${key}"] .magic-info-value`));
    const descFerom = card.querySelector('.magic-desc--feromancia');
    let descricao = '';
    let descricao_sucesso = '';
    let descricao_fracasso = '';
    if (descFerom) {
        descricao = lerTexto(descFerom.querySelector('.magic-desc-efeito'));
        descricao_sucesso = lerTexto(descFerom.querySelector('.magic-desc-sucesso'));
        descricao_fracasso = lerTexto(descFerom.querySelector('.magic-desc-fracasso'));
    } else {
        descricao = lerTexto(card.querySelector('.magic-desc-unica'));
    }
    return {
        tipo, grau, la, nome, custo, descricao, descricao_sucesso, descricao_fracasso,
        aprimoramentos: lerAprimoramentos(card),
        execucao: getInfo('execucao'), alcance: getInfo('alcance'),
        area: getInfo('area'), alvo: getInfo('alvo'),
        duracao: getInfo('duracao'), resistencia: getInfo('resistencia'),
        divindade: getInfo('divindade'),
        fonteId: card.dataset.fonteId || null,
        fonteFe: card.dataset.fonteFe ? parseInt(card.dataset.fonteFe, 10) : null,
        id: card.dataset.cardId,
        ...marcasDaMagia(card),
        collapsed: card.dataset.collapsed === 'true', // só para o desfazer; não vai para a ficha
    };
}

function inserirMagiaSalva(m, tipo, { religarFonte = false } = {}) {
    const sheet = document.querySelector(`[data-magic-sheet="${tipo}"]`);
    if (!sheet || !m) return null;
    const nome = normalizarMagia(m.livro || m.nome);
    const livro = magiasLoader.getData().find(l => l.tipo === tipo && normalizarMagia(l.nome) === nome) || {};
    const descricao = comFormatoDoLivro(m.descricao, livro.descricao || livro.descricao_geral);
    const magiaData = {
        nome: m.nome, custo: m.custo, la: m.la, fe: m.la,
        execucao: m.execucao, alcance: m.alcance, area: m.area,
        alvo: m.alvo, duracao: m.duracao, resistencia: m.resistencia,
        divindade: m.divindade, descricao, icone: m.icone,
        descricao_geral: descricao,
        descricao_sucesso: comFormatoDoLivro(m.descricao_sucesso, livro.descricao_sucesso),
        descricao_fracasso: comFormatoDoLivro(m.descricao_fracasso, livro.descricao_fracasso),
        aprimoramentos: (m.aprimoramentos || []).map(a => ({
            ...a, descricao: livro.aprimoramentos?.map(l => comFormatoDoLivro(a.descricao, l.descricao)).find(t => t !== a.descricao) ?? a.descricao,
        })),
        tipo, grau: m.grau,
    };
    const grauKey = grauToKey(m.grau);
    const grauDiv = sheet.querySelector(`.${grauKey}`);
    if (!grauDiv) return null;
    // Fichas antigas (sem id): o estado vinha no próprio cartão e, sem ele, abria.
    const abertoLegado = m.id ? undefined : m.collapsed !== true;
    const card = criarCardMagia(magiaData, tipo, String(m.grau), '', { id: m.id, abertoLegado });
    MARCAS_DA_MAGIA.forEach(marca => { if (m[marca]) card.dataset[marca] = m[marca]; });
    if (m.fonteId) {
        card.dataset.fonteId = m.fonteId;
        card.dataset.fonteFe = m.fonteFe || 1;
        anexarFonteBadge(card, m.fonteId);
        if (religarFonte) {
            addSpellToFonte(m.fonteId, parseInt(m.fonteFe, 10) || 1, m.grau, m.nome || '', card);
        }
    }
    const innerContainer = grauDiv.querySelector(`.card-${tipo}`) || grauDiv;
    innerContainer.appendChild(card);
    atualizarVisibilidadeGraus(sheet);
    return card;
}

export function setMagiasState(data) {
    if (!data) return;
    document.querySelectorAll('.magic-sheet').forEach(sheet => {
        const tipo = sheet.dataset.magicSheet;
        if (!data[tipo]) return;
        sheet.querySelectorAll('.magic-card').forEach(c => c.remove());
        data[tipo].forEach(m => inserirMagiaSalva(m, tipo));
    });
    atualizarLaAtual();
}
