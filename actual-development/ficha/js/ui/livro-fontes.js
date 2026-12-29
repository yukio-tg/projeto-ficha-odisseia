// ui/livro-fontes.js — A Fonte é um livro: a magia de Teurgia é uma folha solta que se espreme entre as páginas dele.
// O livro abre no lugar do alert, prompt e confirm do navegador. Estilo em css/livro-fontes.css.
'use strict';

import { escapeHtml, normalizar } from '../core/utils.js';
import { enfeitarLinha } from '../core/descricao.js';
import { validateSpellForFonte } from '../core/item-effects.js';
import { fontesCompativeis } from '../core/grimorio-acesso.js';
import { iconeValido, svgIcone } from '../config/icones-poder.js';
import { SIMBOLO_DEUSA, nomeDoGrau } from './magias.js';

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const fe = n => enfeitarLinha(`${n} FÉ`);
const simbolo = deusa => svgIcone(SIMBOLO_DEUSA[normalizar(deusa)] || 'secret-book');
const estampa = deusa => `<i class="carta-gravura estampa" data-deusa="${escapeHtml(normalizar(deusa))}" aria-hidden="true"></i>`;
const ordemDoGrau = grau => (/^s$/i.test(grau) ? 5 : Number(grau) || 1);
const botoes = (ok, cancelar) => `<div class="livro-botoes"><button type="button" class="livro-cancelar">${cancelar}</button><button type="submit" class="livro-ok">${ok}</button></div>`;

function folhaSolta({ nome, grau, fe: custo, divindade, icone }) {
    const deusa = normalizar(divindade);
    return `<div class="folha-solta folha--teurgia" data-deusa="${escapeHtml(deusa)}" aria-hidden="true">
        <span class="folha-selo">${svgIcone(iconeValido(icone) ? icone : SIMBOLO_DEUSA[deusa] || 'teurgista')}</span>
        <span class="folha-titulo"><b>${escapeHtml(nome || 'Magia sem nome')}</b><i>${divindade ? `Magia de ${escapeHtml(divindade)}` : 'Teurgia'}, ${nomeDoGrau(grau)}</i></span>
        <span class="folha-custo"><i class="carta-gravura"></i><b>${custo}</b><small>FÉ</small></span>
    </div>`;
}

/**
 * Abre o livro e devolve a promessa da resposta: `resposta()` se confirmou, null se fechou.
 * `aoAbrir(livro)` liga o que for próprio de cada uso.
 */
function abrirLivro({ esquerda, direita, folha = '', resposta, aoAbrir }) {
    return new Promise(resolver => {
        const livro = document.createElement('dialog');
        livro.className = 'livro folha--teurgia';
        livro.setAttribute('aria-labelledby', 'livro-titulo');
        livro.innerHTML = `<form class="livro-capa"><div class="livro-miolo">${folha}<div class="livro-paginas">
            <section class="livro-pagina livro-esquerda">${esquerda}</section>
            <section class="livro-pagina livro-direita">${direita}</section>
        </div></div></form>`;
        let valor = null, guardando = false;
        livro.addEventListener('close', () => { livro.remove(); resolver(valor); });
        livro.addEventListener('cancel', e => { if (guardando) e.preventDefault(); });
        livro.addEventListener('pointerdown', e => { if (e.target === livro && !guardando) livro.close(); });
        livro.addEventListener('click', e => { if (e.target.closest('.livro-cancelar') && !guardando) livro.close(); });
        livro.querySelector('form').addEventListener('submit', async e => {
            e.preventDefault();
            if (guardando) return;
            guardando = true;
            valor = resposta(livro);
            if (folha) await espremer(livro);
            livro.close();
        });
        document.body.append(livro);
        aoAbrir?.(livro);
        livro.showModal();
    });
}

/** A página levanta, a folha desce para baixo dela e o livro se fecha sobre as duas. */
async function espremer(livro) {
    if (semMovimento.matches) return;
    const folha = livro.querySelector('.folha-solta'), tempo = { duration: 560, easing: 'cubic-bezier(.5, 0, .25, 1)', fill: 'forwards' };
    livro.querySelector('.livro-direita').animate({ transform: ['none', 'rotateY(-13deg)', 'rotateY(-13deg)', 'none'], offset: [0, .25, .7, 1] }, tempo);
    await folha.animate({ transform: 'translateY(calc(var(--espia) + 12px))' }, tempo).finished;
    await livro.animate({ opacity: 0 }, { duration: 150, fill: 'forwards' }).finished;
}

/** Trocar de Fonte vira a página: a de antes sai girando na costura. */
function virarPagina(pagina) {
    if (semMovimento.matches) return;
    const antiga = pagina.cloneNode(true);
    antiga.classList.add('virando');
    antiga.inert = true;
    pagina.after(antiga);
    antiga.animate({ transform: ['none', 'rotateY(-90deg)'] }, { duration: 240, easing: 'ease-in' }).onfinish = () => antiga.remove();
}

/** As folhas do livro vistas de lado, uma por ponto de Fé: escritas, a que entra agora, as livres e as que passam do limite. */
function folhasDoLivro({ usedLa, laMax }, custo) {
    // shortcut: acima de 60 folhas a linha não cabe na página; trocar por uma barra se alguma Fonte passar disso
    return `<div class="livro-folhas" aria-hidden="true">${Array.from({ length: Math.min(60, Math.max(laMax, usedLa + custo)) }, (_, i) =>
        `<i class="${i < usedLa ? 'escrita' : i < usedLa + custo ? 'nova' : ''}${i >= laMax ? ' sobra' : ''}"></i>`).join('')}</div>`;
}

const linha = ({ nome, fe: custo }, nova = false) => `<li${nova ? ' class="nova"' : ''}><span>${escapeHtml(nome || 'Magia sem nome')}</span>${fe(custo)}</li>`;

function paginaDaFonte({ fonte, motivo }, magia) {
    // a magia nova se espreme depois das do mesmo grau
    const linhas = fonte.spells.map(s => ({ html: linha(s), ordem: ordemDoGrau(s.grau) })), ordem = ordemDoGrau(magia.grau);
    linhas.splice(linhas.findLastIndex(l => l.ordem <= ordem) + 1, 0, { html: linha(magia, true) });
    const total = fonte.usedLa + magia.fe, sobra = total - fonte.laMax;
    const aviso = [motivo && `${motivo}.`, sobra > 0 && `Cabem ${fonte.laMax} de Fé nela, e ficará com ${total}.`].filter(Boolean).join(' ');
    return `<i class="carta-gravura" data-deusa="${escapeHtml(normalizar(fonte.deusa))}" aria-hidden="true"></i>
        <h3>${escapeHtml(fonte.displayName)}</h3>
        <ol class="livro-linhas" tabindex="0" aria-label="Magias nesta Fonte">${linhas.map(l => l.html).join('')}</ol>
        <div class="livro-pe">${folhasDoLivro(fonte, magia.fe)}
            <p class="${aviso ? 'livro-aviso' : ''}" role="status">${escapeHtml(aviso) || `Com ela, ${total} de ${fonte.laMax} folhas de Fé escritas.`}</p>
            ${botoes(aviso ? 'Guardar mesmo assim' : 'Guardar nesta Fonte', 'Cancelar')}</div>`;
}

/**
 * Pergunta em que Fonte a magia vai ficar.
 * @param {{nome: string, grau: string|number, fe: number, divindade: string, icone?: string}} magia
 * @param {object[]} disponiveis  as Fontes do inventário (getFontes).
 * @param {boolean} soCompativeis  o Grimório só oferece as que comportam a magia.
 * @returns {Promise<string|null>} id da Fonte, ou null se desistiu.
 */
export function escolherFonte(magia, disponiveis, soCompativeis = false) {
    const cabem = fontesCompativeis(disponiveis, { grau: magia.grau, la: magia.fe, divindade: magia.divindade });
    const opcoes = [...cabem, ...(soCompativeis ? [] : disponiveis.filter(f => !cabem.includes(f)))].map(fonte => {
        const { valid, reason } = validateSpellForFonte(fonte.id, magia.grau, magia.divindade);
        return { fonte, motivo: valid ? '' : reason };
    });
    const folha = folhaSolta(magia), nome = escapeHtml(magia.nome || 'a magia');
    if (!opcoes.length) {
        return abrirLivro({
            folha: folha.replace('folha-solta', 'folha-solta torta'),
            esquerda: estampa(magia.divindade),
            direita: `<h2 id="livro-titulo">${disponiveis.length ? 'Nenhuma Fonte serve' : 'Falta uma Fonte'}</h2>
                <p class="livro-branco">${disponiveis.length ? `Suas Fontes não têm o grau, a Deusa ou o espaço que ${nome} pede.` : `Toda magia de Teurgia mora em uma Fonte, o livro que conta os feitos das Deusas. Coloque uma no inventário e adicione ${nome} de novo.`}</p>
                <div class="livro-pe">${botoes('Abrir o inventário', 'Cancelar')}</div>`,
            resposta: () => 'inventario',
        }).then(foi => { if (foi) document.querySelector('#tabs li[data-tab="inventario"]').click(); return null; });
    }
    const escolhida = livro => opcoes[livro.querySelector('[name="fonte"]:checked').value];
    return abrirLivro({
        folha,
        esquerda: `<h2 id="livro-titulo">Onde ela cabe?</h2>
            <p>Toda magia de Teurgia mora em uma Fonte. Escolha a que vai receber ${nome}.</p>
            <div class="livro-fontes" role="radiogroup" aria-label="Suas Fontes">${opcoes.map(({ fonte, motivo }, i) => `<label>
                <input type="radio" name="fonte" value="${i}" ${i ? '' : 'checked autofocus'}>
                ${simbolo(fonte.deusa)}
                <span><b>${escapeHtml(fonte.displayName)}</b><small>${fonte.deusa ? `de ${escapeHtml(fonte.deusa)}, ` : ''}até ${nomeDoGrau(fonte.grauMax)}</small></span>
                <span class="livro-uso${motivo || fonte.usedLa + magia.fe > fonte.laMax ? ' nao-cabe' : ''}">${motivo ? 'não serve' : `${fonte.usedLa} de ${fonte.laMax}`}</span>
            </label>`).join('')}</div>`,
        direita: '',
        resposta: livro => escolhida(livro).fonte.id,
        aoAbrir(livro) {
            const pagina = livro.querySelector('.livro-direita'), solta = livro.querySelector('.folha-solta');
            const mostrar = () => {
                const opcao = escolhida(livro);
                pagina.innerHTML = paginaDaFonte(opcao, magia);
                pagina.querySelector('.nova').scrollIntoView({ block: 'nearest' });
                solta.classList.toggle('torta', !cabem.includes(opcao.fonte));
            };
            livro.addEventListener('change', () => { virarPagina(pagina); mostrar(); });
            mostrar();
        },
    });
}

/** A Fonte saiu do inventário com magias dentro: elas saem junto? Fechar o livro as deixa na ficha. */
export function perguntarMagiasDaFonte({ displayName, deusa }, magias) {
    const uma = magias.length === 1;
    return abrirLivro({
        esquerda: estampa(deusa),
        direita: `<h2 id="livro-titulo">A Fonte se foi</h2>
            <p>${escapeHtml(displayName)} saiu do inventário com ${uma ? 'uma magia' : `${magias.length} magias`} entre as páginas. ${uma ? 'Ela sai' : 'Elas saem'} da ficha também?</p>
            <ol class="livro-linhas" tabindex="0" aria-label="Magias que estavam na Fonte">${magias.map(m => linha(m)).join('')}</ol>
            <div class="livro-pe">${botoes('Tirar da ficha', 'Deixar sem Fonte')}</div>`,
        resposta: () => true,
    });
}
