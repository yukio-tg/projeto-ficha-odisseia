// carga.js — tela de carregamento da ficha (#ficha-carga, em ficha.html).
// A ficha só aparece quando tudo já está na página:
//   1. 'dados'    — documento lido e escrito nos campos (deserializeSheet + cabeçalho + retrato);
//   2. 'calculos' — rodada final dos cálculos de wireCalculations (timer de 600 ms);
//   3. as fontes (incluindo os ícones Material Symbols, que sem a fonte aparecem como texto);
//   4. o retrato (ou 6 s, se a imagem não responder);
//   5. o fim da hidratação (restaurações agendadas, como a dos efeitos passivos).
// Depois disso, dois quadros de pintura e a tela some.

import { isHydrating } from '../core/state.js';

const ETAPAS = ['dados', 'calculos'];
const feitas = new Set();
const DICAS = ['Desenrolando o pergaminho…', 'Afiando as armas…', 'Contando moedas e poções…', 'Despertando os poderes…'];
let liberada = false;
let falhou = false;

const el = () => document.getElementById('ficha-carga');

function progresso(p) {
    const barra = el()?.querySelector('.fc-barra i');
    if (!barra) return;
    const atual = parseFloat(barra.style.width) || 0;
    if (p > atual) barra.style.width = Math.min(100, p) + '%';
}

// A barra anda sozinha devagar (até 85%) enquanto espera; as etapas a empurram.
let passo = 0;
const relogio = setInterval(() => {
    if (liberada || falhou) { clearInterval(relogio); return; }
    const barra = el()?.querySelector('.fc-barra i');
    if (!barra) return;
    const atual = parseFloat(barra.style.width) || 0;
    progresso(atual + (85 - atual) * 0.06);
    if (++passo % 12 === 0) {
        const dica = el()?.querySelector('.fc-dica');
        if (dica) dica.textContent = DICAS[(passo / 12) % DICAS.length];
    }
}, 150);

// Se demorar demais, a ficha continua escondida e a pessoa pode tentar de novo.
const aviso = setTimeout(() => {
    if (liberada) return;
    const dica = el()?.querySelector('.fc-dica');
    if (dica) dica.textContent = 'Está demorando mais que o normal…';
    const acoes = el()?.querySelector('.fc-acoes');
    if (acoes) acoes.hidden = false;
}, 20000);

document.addEventListener('click', (e) => {
    if (e.target.closest('#ficha-carga .fc-recarregar')) location.reload();
});

function esperarRetrato() {
    const img = document.getElementById('retrato-img');
    const src = img?.getAttribute('src');
    if (!img || !src || img.complete) return Promise.resolve();
    return new Promise((ok) => {
        const fim = () => ok();
        img.addEventListener('load', fim, { once: true });
        img.addEventListener('error', fim, { once: true });
        setTimeout(fim, 6000);
    });
}

const quadro = () => new Promise((ok) => requestAnimationFrame(() => ok()));

async function talvezLiberar() {
    if (liberada || falhou || !ETAPAS.every((e) => feitas.has(e))) return;
    liberada = true;
    progresso(92);
    try { await document.fonts.ready; } catch { /* sem a API: segue */ }
    await esperarRetrato();
    for (let k = 0; k < 180 && isHydrating(); k++) await quadro(); // até ~3 s
    await quadro(); await quadro();
    clearTimeout(aviso);
    progresso(100);
    const tela = el();
    try { sessionStorage.removeItem('odisseia-carga'); } catch { /* ignora */ }
    document.documentElement.classList.remove('ficha-carregando');
    document.dispatchEvent(new Event('ficha:visivel'));
    if (!tela) return;
    setTimeout(() => {
        tela.classList.add('is-saindo');
        setTimeout(() => tela.remove(), 500);
    }, 150);
}

/** Marca uma etapa como pronta. Quando todas estiverem, a ficha aparece. */
export function marcarEtapa(nome) {
    feitas.add(nome);
    progresso(nome === 'dados' ? 55 : 80);
    talvezLiberar();
}

/** Algo deu errado: a ficha não aparece pela metade; mostra o erro e as saídas. */
export function falhaNaCarga(msg) {
    if (liberada) return;
    falhou = true;
    clearTimeout(aviso);
    const tela = el();
    if (!tela) return;
    tela.querySelector('.fc-dica').textContent = msg || 'Não foi possível abrir a ficha.';
    tela.querySelector('.fc-acoes').hidden = false;
}
