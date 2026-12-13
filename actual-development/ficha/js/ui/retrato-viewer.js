// ui/retrato-viewer.js
// Clicar no retrato abre a imagem inteira num pop-up com Editar, Trocar imagem e Remover.
// "Editar" mostra o quadro da moldura: tipo de moldura (6), arredondamento, zoom e foco
// (arrasta-se a imagem para escolher o que fica enquadrado). O estado vive em
// ui/retrato-estado.js (getRetrato/setRetrato).
// Trocar e remover passam pelo campo #retrato-url, como se o jogador tivesse digitado nele.

import { getRetrato, setRetrato } from './retrato-estado.js';
import { enquadrar, moldura, tipoMoldura, MOLDURAS, ZOOM_MIN, ZOOM_MAX } from '../core/retrato-estado.js';

const NOMES_MOLDURA = {
    nenhuma: 'Sem moldura', classica: 'Clássica', dupla: 'Filigrana',
    contas: 'Folhagem', reliquia: 'Relíquia', arcana: 'Arcana',
};
// os mesmos 4 cantos do #retrato-area, para os ornamentos das molduras
const CANTOS = ['tl', 'tr', 'bl', 'br'].map(c => `<span class="portrait-corner portrait-corner-${c}" aria-hidden="true"></span>`).join('');

let img = null;
let painel = null;       // overlay aberto (ou null)
let edicao = null;       // { z, fx, fy, r, m } em edição (ou null)
let quadro = null;       // elemento .rv-quadro
let arrasto = null;
let observador = null;
let desarmar = null;     // timer do "Confirmar remoção"

export function initRetratoViewer() {
    img = document.getElementById('retrato-img');
    if (!img) return;
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Abrir retrato');
    img.addEventListener('click', abrir);
    img.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); }
    });
}

const visivel = () => img && img.style.display !== 'none' && img.getAttribute('src');
const $ = sel => painel.querySelector(sel);

function abrir() {
    if (painel || !visivel()) return; // sem imagem não há o que abrir
    painel = document.createElement('div');
    painel.className = 'retrato-visualizador';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-label', 'Retrato do personagem');
    painel.innerHTML =
        `<div class="rv-palco"><div class="rv-quadro moldura-retrato"><img class="rv-img" alt="Retrato" draggable="false">${CANTOS}</div></div>` +
        `<div class="rv-barra">` +
        `<button type="button" class="rv-btn rv-editar">Editar</button>` +
        `<button type="button" class="rv-btn rv-trocar">Trocar imagem</button>` +
        `<button type="button" class="rv-btn rv-remover">Remover</button>` +
        `<button type="button" class="rv-btn rv-fechar">Fechar</button></div>` +
        `<form class="rv-troca" hidden>` +
        `<input type="text" class="rv-url" inputmode="url" spellcheck="false" placeholder="Cole o link da nova imagem" aria-label="Link da nova imagem">` +
        `<button type="button" class="rv-btn rv-troca-cancelar">Cancelar</button>` +
        `<button type="submit" class="rv-btn rv-concluir">Aplicar</button></form>` +
        `<div class="rv-edicao" hidden>` +
        `<div class="rv-molduras" role="radiogroup" aria-label="Moldura">` +
        MOLDURAS.map(m =>
            `<button type="button" class="rv-moldura" role="radio" aria-checked="false" data-m="${m}">` +
            `<span class="rv-amostra moldura-retrato" data-moldura="${m}">${CANTOS}</span>${NOMES_MOLDURA[m]}</button>`).join('') +
        `</div>` +
        `<div class="rv-controles">` +
        `<label class="rv-campo">Arredondamento <input type="range" class="rv-raio" min="0" max="100" step="1"><output class="rv-raio-valor"></output></label>` +
        `<label class="rv-campo">Zoom <input type="range" class="rv-zoom" min="${ZOOM_MIN}" max="${ZOOM_MAX}" step="0.05"><output class="rv-zoom-valor"></output></label>` +
        `</div>` +
        `<p class="rv-dica">Arraste a imagem para escolher o foco.</p>` +
        `<div class="rv-acoes"><button type="button" class="rv-btn rv-cancelar">Cancelar</button>` +
        `<button type="button" class="rv-btn rv-concluir">Concluir</button></div></div>`;
    document.body.appendChild(painel);
    quadro = $('.rv-quadro');
    $('.rv-img').src = img.src;

    painel.addEventListener('click', onClick);
    painel.addEventListener('input', onInput);
    painel.addEventListener('submit', onSubmit);
    painel.addEventListener('pointerdown', onPointerDown);
    painel.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('keydown', onKeyDown, true);
    // A imagem sumiu (link falhou, retrato removido): fecha. Trocou de link: acompanha.
    observador = new MutationObserver(() => {
        if (!visivel()) return fechar();
        if ($('.rv-img').src !== img.src) $('.rv-img').src = img.src;
    });
    observador.observe(img, { attributes: true, attributeFilter: ['style', 'src'] });
    $('.rv-editar').focus();
}

function fechar() {
    if (!painel) return;
    observador?.disconnect();
    clearTimeout(desarmar);
    document.removeEventListener('keydown', onKeyDown, true);
    painel.remove();
    painel = quadro = edicao = arrasto = null;
    img?.focus({ preventScroll: true });
}

/** Mostra só um dos três rodapés: a barra de ações, a troca de link ou a edição. */
function modo(qual) {
    $('.rv-barra').hidden = qual !== 'barra';
    $('.rv-troca').hidden = qual !== 'troca';
    $('.rv-edicao').hidden = qual !== 'edicao';
    painel.classList.toggle('editando', qual === 'edicao');
}

// ── Trocar e remover ────────────────────────────────────────────

const campoUrl = () => document.getElementById('retrato-url');

/** Escreve no campo do link e avisa a ficha (o portrait.js troca a imagem e o autosave grava). */
function definirUrl(url) {
    const campo = campoUrl();
    if (!campo) return;
    campo.value = url;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
}

function abrirTroca() {
    modo('troca');
    const url = $('.rv-url');
    url.value = campoUrl()?.value || '';
    url.focus();
    url.select();
}

function onSubmit(e) {
    e.preventDefault();
    const url = $('.rv-url').value.trim();
    if (!url) return $('.rv-url').focus();
    // imagem nova: o enquadramento antigo não vale para ela; moldura e arredondamento ficam
    if (url !== campoUrl()?.value) setRetrato({ ...getRetrato(), z: 1, fx: 50, fy: 50 });
    definirUrl(url);
    modo('barra');
    $('.rv-trocar').focus();
}

// Remover pede um segundo clique em até 4 s
function remover(btn) {
    if (!btn.classList.contains('armado')) {
        btn.classList.add('armado');
        btn.textContent = 'Confirmar remoção';
        desarmar = setTimeout(() => {
            btn.classList.remove('armado');
            btn.textContent = 'Remover';
        }, 4000);
        return;
    }
    clearTimeout(desarmar);
    definirUrl(''); // o portrait.js esconde a imagem e o observador fecha o pop-up
}

// ── Edição ──────────────────────────────────────────────────────

function entrarEdicao() {
    edicao = { ...getRetrato() };
    edicao.m = tipoMoldura(edicao.m);
    modo('edicao');
    $('.rv-zoom').value = String(edicao.z);
    $('.rv-raio').value = String(edicao.r);
    painel.querySelectorAll('.rv-amostra').forEach(a => { a.style.backgroundImage = `url("${img.src}")`; });
    dimensionarQuadro();
    pintar();
    $(`.rv-moldura[data-m="${edicao.m}"]`).focus();
}

function sairEdicao() {
    edicao = null;
    modo('barra');
    quadro.removeAttribute('style');
    pintar();
    $('.rv-editar').focus();
}

// O quadro da edição tem a proporção da moldura do card, ampliada para caber na tela.
function dimensionarQuadro() {
    const area = document.getElementById('retrato-area');
    const proporcao = area && area.clientHeight ? area.clientWidth / area.clientHeight : 3 / 4;
    const maxL = window.innerWidth * 0.9;
    const maxA = window.innerHeight * 0.5;
    const largura = Math.min(maxL, maxA * proporcao);
    quadro.style.width = `${largura}px`;
    quadro.style.height = `${largura / proporcao}px`;
}

function pintar() {
    const el = $('.rv-img');
    if (!edicao) { // visualização: imagem inteira, sem corte nem moldura
        delete quadro.dataset.moldura;
        el.style.transform = el.style.transformOrigin = el.style.objectPosition = '';
        return;
    }
    const { z, fx, fy, r, m } = edicao;
    const raio = `${r / 2}%`;
    quadro.dataset.moldura = m;
    quadro.style.setProperty('--retrato-raio', raio);
    el.style.objectPosition = el.style.transformOrigin = `${fx}% ${fy}%`;
    el.style.transform = `scale(${z})`;
    painel.querySelectorAll('.rv-moldura').forEach(b => {
        b.setAttribute('aria-checked', String(b.dataset.m === m));
        b.tabIndex = b.dataset.m === m ? 0 : -1;
        const amostra = b.querySelector('.rv-amostra');
        amostra.style.setProperty('--retrato-raio', raio);
        amostra.style.backgroundPosition = `${fx}% ${fy}%`; // mesmo foco da moldura grande (sem o zoom)
    });
    $('.rv-zoom-valor').textContent = `${z.toFixed(2).replace('.', ',')}×`;
    $('.rv-raio-valor').textContent = `${Math.round(r)}%`;
}

function atualizar(mudanca) {
    const e = { ...edicao, ...mudanca };
    edicao = { ...enquadrar(e), r: moldura(e.r), m: tipoMoldura(e.m) };
    $('.rv-zoom').value = String(edicao.z);
    pintar();
}

// ── Eventos ─────────────────────────────────────────────────────

function onClick(e) {
    const t = e.target;
    if (t.closest('.rv-fechar') || (!edicao && t.classList.contains('rv-palco'))) return fechar();
    if (t.closest('.rv-editar')) return entrarEdicao();
    if (t.closest('.rv-trocar')) return abrirTroca();
    if (t.closest('.rv-remover')) return remover(t.closest('.rv-remover'));
    if (t.closest('.rv-troca-cancelar')) { modo('barra'); return $('.rv-trocar').focus(); }
    const opcao = t.closest('.rv-moldura');
    if (opcao) return atualizar({ m: opcao.dataset.m });
    if (t.closest('.rv-cancelar')) return sairEdicao();
    if (edicao && t.closest('.rv-acoes .rv-concluir')) {
        setRetrato(edicao);
        sairEdicao();
    }
}

function onInput(e) {
    if (!edicao) return;
    if (e.target.matches('.rv-zoom')) atualizar({ z: Number(e.target.value) });
    if (e.target.matches('.rv-raio')) atualizar({ r: Number(e.target.value) });
}

function onWheel(e) {
    if (!edicao || !e.target.closest('.rv-quadro')) return;
    e.preventDefault();
    atualizar({ z: edicao.z - e.deltaY * 0.002 });
}

function onPointerDown(e) {
    if (!edicao || !e.target.closest('.rv-quadro')) return;
    e.preventDefault();
    // Quanto a imagem passa da moldura em cada eixo (cover × zoom): é esse o curso do arrasto.
    // Arrastar a sobra inteira leva o foco de uma borda da imagem à outra.
    const el = $('.rv-img');
    const L = quadro.clientWidth, A = quadro.clientHeight;
    const iw = el.naturalWidth || L, ih = el.naturalHeight || A;
    const capa = Math.max(L / iw, A / ih) * edicao.z;
    arrasto = { px: e.clientX, py: e.clientY, fx: edicao.fx, fy: edicao.fy, sobraX: iw * capa - L, sobraY: ih * capa - A };
    try { quadro.setPointerCapture(e.pointerId); } catch { /* sem ponteiro ativo (teste sintético) */ }
    quadro.addEventListener('pointermove', onArrastar);
    quadro.addEventListener('pointerup', fimArrasto);
    quadro.addEventListener('pointercancel', fimArrasto);
}

function onArrastar(e) {
    if (!arrasto) return;
    // a imagem acompanha o dedo: arrastar para a direita mostra o que está à esquerda
    const passo = (d, sobra) => (sobra > 0.5 ? (-d / sobra) * 100 : 0);
    atualizar({
        fx: arrasto.fx + passo(e.clientX - arrasto.px, arrasto.sobraX),
        fy: arrasto.fy + passo(e.clientY - arrasto.py, arrasto.sobraY),
    });
}

function fimArrasto() {
    arrasto = null;
    quadro?.removeEventListener('pointermove', onArrastar);
    quadro?.removeEventListener('pointerup', fimArrasto);
    quadro?.removeEventListener('pointercancel', fimArrasto);
}

function onKeyDown(e) {
    // setas trocam a moldura dentro do grupo, como num radio
    const opcao = e.target.closest?.('.rv-moldura');
    if (opcao && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const passo = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
        const i = (MOLDURAS.indexOf(opcao.dataset.m) + passo + MOLDURAS.length) % MOLDURAS.length;
        atualizar({ m: MOLDURAS[i] });
        $(`.rv-moldura[data-m="${MOLDURAS[i]}"]`).focus();
        return;
    }
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation(); // não deixa o Esc chegar a outros painéis
    if (edicao) return sairEdicao();
    if (!$('.rv-troca').hidden) { modo('barra'); return $('.rv-trocar').focus(); }
    fechar();
}
