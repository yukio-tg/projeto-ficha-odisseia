// ui/magia-forma.js — A forma de cada tipo de cartão de magia. O conteúdo do cartão é sempre o mesmo (ui/magias.js).
//   Arcanismo:  folha técnica, com as quinas cavadas a compasso e um fio duplo. O símbolo de cada grau fica em magia-simbolo.js.
//   Feromancia: couro rasgado; os anéis em volta da DT são diferentes para cada nome de magia, e a metade rasgada treme com a DT.
//   Teurgia:    folha de livro, com moldura; as marcas em volta do custo são o Teste de Fé.
'use strict';

import { ELEMENTOS, sinal } from './magia-simbolo.js';
import { rad, ruido, sorte, suave } from './magia-tinta.js';

const fechado = card => card.dataset.collapsed === 'true';
const p2 = n => Math.round(n * 10) / 10;
const caminhoDe = pts => 'M' + pts.map(([x, y]) => `${p2(x)} ${p2(y)}`).join('L') + 'Z';

/** Pontos do contorno. `i` recolhe a linha para dentro, para o fio duplo do Arcanismo. */
function contorno(forma, w, h, { fechada, i = 0 } = {}) {
    const pts = [];
    if (forma === 'arcanismo') { // quinas cavadas a compasso
        const r = (fechada ? 9 : 17) + i;
        for (const [cx, cy, a0] of [[0, 0, 90], [w, 0, 180], [w, h, 270], [0, h, 0]]) for (let a = 0; a <= 90; a += 6) {
            const g = rad(a0 - a), x = cx + Math.cos(g) * r, y = cy + Math.sin(g) * r;
            pts.push([Math.min(w - i, Math.max(i, x)), Math.min(h - i, Math.max(i, y))]);
        }
        return pts;
    }
    const r = (fechada ? 7 : 11) - i / 2;
    for (const [cx, cy, a0] of [[i + r, i + r, 180], [w - i - r, i + r, 270], [w - i - r, h - i - r, 0], [i + r, h - i - r, 90]]) for (let a = 0; a <= 90; a += 10) pts.push([cx + Math.cos(rad(a0 + a)) * r, cy + Math.sin(rad(a0 + a)) * r]);
    return pts;
}

/** Recorta o cartão e traça o fio da beira. */
function medirFolha(card, corpo, w, h) {
    const svg = card.querySelector('.carta-fio'), fechada = fechado(card);
    const forma = card.dataset.tipo, pts = contorno(forma, w, h, { fechada }), d = caminhoDe(pts), g = [`<path class="beira" d="${d}"/>`];
    if (forma === 'arcanismo') {
        g.push(`<path class="dentro" d="${caminhoDe(contorno(forma, w, h, { fechada, i: fechada ? 3.5 : 5 }))}"/>`);
        if (!fechada) for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) g.push(`<circle class="ponto" cx="${x}" cy="${y}" r="5.5"/>`);
    }
    if (forma === 'teurgia') g.push(`<path class="dentro" d="${caminhoDe(contorno(forma, w, h, { i: fechada ? 4 : 7 }))}"/>`);
    return () => {
        corpo.style.clipPath = `path('${d}')`;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = g.join('');
    };
}

// ───────────────────────── O anel do custo ─────────────────────────
/** O anel em volta do custo. Arcanismo: um segredo de cofre, com um sinal a cada 45 graus. Teurgia: as marcas do Teste de Fé. */
export function anel(tipo, total = 0, acesas = 0) {
    const g = [], pol = (a, r) => `${p2(50 + Math.cos(rad(a)) * r)} ${p2(50 + Math.sin(rad(a)) * r)}`;
    if (tipo === 'arcanismo') {
        g.push('<circle cx="50" cy="50" r="48.5"/><circle cx="50" cy="50" r="35.5"/>', ...ELEMENTOS.map((nome, k) => `<path transform="rotate(${k * 45} 50 50)" d="${sinal(nome, 50, 8, 3.7)}"/>`));
        for (let a = 0; a < 360; a += 7.5) if (a % 45 > 7.5 && a % 45 < 37.5) g.push(`<path d="M${pol(a, 48.5)}L${pol(a, a % 45 === 22.5 ? 41 : 45)}"/>`);
    } else for (let k = 0; k < total; k++) g.push(`<path class="${k < acesas ? 'acesa' : 'apagada'}" d="M${pol(-90 + (k + .5) * 360 / total, 38)}L${pol(-90 + (k + .5) * 360 / total, 47)}"/>`);
    return `<svg class="carta-anel" viewBox="0 0 100 100" aria-hidden="true">${g.join('')}</svg>`;
}

// ───────────────────────── FEROMANCIA: anéis de tinta, uma digital por magia ─────────────────────────
function contornoPele(w, h, rnd, fundo = 9) {
    const n1 = ruido(rnd), n2 = ruido(rnd), pts = [], r = Math.min(20, h * .24), reta = [w - 2 * r, h - 2 * r, w - 2 * r, h - 2 * r];
    const canto = [[w - r, r, -90], [w - r, h - r, 0], [r, h - r, 90], [r, r, 180]], ini = [[r, 0, 1, 0], [w, r, 0, 1], [w - r, h, -1, 0], [0, h - r, 0, -1]];
    let s = 0;
    const poe = (x, y, nx, ny) => { const ruina = fundo > 6 ? suave(w * .5, w, x) : 0, e = 2 + fundo * (1 + ruina * 1.5) * (n1(s / 46) * .5 + .5) + (1.7 + 2.6 * ruina) * n2(s / 8); pts.push([x + nx * e, y + ny * e]); s += 4; };
    for (let l = 0; l < 4; l++) {
        const [x, y, dx, dy] = ini[l], [cx, cy, a0] = canto[l];
        for (let t = 0; t < reta[l]; t += 4) poe(x + dx * t, y + dy * t, -dy, dx);
        for (let a = 0; a < 90; a += 14) { const c = Math.cos(rad(a0 + a)), q = Math.sin(rad(a0 + a)); poe(cx + c * r, cy + q * r, -c, -q); }
    }
    return pts;
}

const cor = (el, v) => getComputedStyle(el).getPropertyValue(v).trim();
const recorte = pts => `polygon(${pts.map(([x, y]) => `${p2(x)}px ${p2(y)}px`).join(',')})`;

function medirPele(card, corpo, w, h) {
    const aberta = !fechado(card), nome = card.querySelector('.magic-nome').textContent, borda = contornoPele(w, h, sorte(nome + 'borda'), aberta ? 9 : 5);
    const foco = card.querySelector(aberta ? '.carta-miolo' : '.carta-selo'), a = corpo.getBoundingClientRect(), b = foco.getBoundingClientRect(), z = a.width / w || 1;
    const dados = {
        nome, w, h, borda, aberta, q: Math.min(2, Math.max(1.5, devicePixelRatio)), miolo: foco.offsetWidth / 2 + 3,
        cx: (b.left + b.width / 2 - a.left) / z, cy: (b.top + b.height / 2 - a.top) / z,
        tinta: cor(card, '--linha'), rubro: cor(card, '--ferida'), corte: cor(card, '--corte'),
    };
    return () => {
        corpo.style.clipPath = recorte(borda);
        pedirTinta(card, dados);
    };
}

// A pintura vem do segundo plano. Uma por vez em cada cartão: redimensionando a janela, só a última medida é pintada.
let pintor = null, pedidos = 0;
const esperando = new Map(); // id do pedido → [cartão, medidas]
function pedirTinta(card, dados) {
    // abriu ou fechou: a tinta do outro tamanho sai, e a nova surge quando fica pronta
    if (card.tinta?.aberta !== dados.aberta) card.classList.add('sem-tinta');
    if (card.pintando) { card.depois = dados; return; }
    if (!pintor) {
        pintor = new Worker(new URL('./magia-tinta-worker.js', import.meta.url), { type: 'module' });
        pintor.onmessage = ({ data: { id, imagens } }) => {
            const [card, dados] = esperando.get(id), proximo = card.depois;
            esperando.delete(id);
            card.pintando = false;
            card.depois = null;
            if (proximo) { imagens.forEach(i => i.close()); pedirTinta(card, proximo); return; }
            // abrindo, a tinta espera a folha parar: mandar a imagem para a placa de vídeo no meio engasga o movimento
            const mostrar = () => mostrarTinta(card, dados, imagens);
            if (card.dobra) card.aoParar = mostrar; else mostrar();
        };
    }
    card.pintando = true;
    esperando.set(++pedidos, [card, dados]);
    pintor.postMessage({ id: pedidos, ...dados });
}
function mostrarTinta(card, { w, h, cx, cy, aberta }, [folha, ...caos]) {
    const por = (canvas, imagem, x, largura) => {
        canvas.style.cssText = `width: ${largura}px; height: ${h}px; left: ${x}px; transform-origin: 0 ${p2(cy)}px`; // presa na costura: o tremor cresce para longe dela
        canvas.getContext('bitmaprenderer').transferFromImageBitmap(imagem || null); // sem imagem, devolve a memória
    };
    por(card.querySelector('canvas:not(.carta-caos)'), folha, 0, w);
    card.querySelectorAll('.carta-caos').forEach((c, k) => por(c, caos[k], cx, w - cx));
    card.tinta = { aberta };
    card.classList.remove('sem-tinta');
}

/** Quanto a metade rasgada treme, de 0 a 1: quieta até a DT 10, no máximo a partir da 45. */
export const tremor = dt => Math.min(1, Math.max(0, (dt - 10) / 35));

/** Mede o cartão e devolve a pintura, ou nada se ele está fora da tela ou já está pintado assim. */
function medir(card) {
    const corpo = card.querySelector('.carta-corpo'), w = corpo.offsetWidth, h = corpo.offsetHeight, pele = card.dataset.tipo === 'feromancia';
    if (!w || !h) return null;
    const feita = [w, h, fechado(card), pele && [card.querySelector('.magic-nome').textContent, cor(card, '--linha'), cor(card, '--ferida'), cor(card, '--corte')]].join();
    if (card.feita === feita) return null;
    card.feita = feita;
    return (pele ? medirPele : medirFolha)(card, corpo, w, h);
}

/** Desenha a forma dos cartões no tamanho atual. Mede todos antes de pintar o primeiro: alternar os dois refaz o layout a cada cartão. */
export function pintarCartas(cards) {
    Array.from(cards, medir).forEach(pinta => pinta?.());
}

// ───────────────────────── Abrir e fechar ─────────────────────────
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
/**
 * A folha se desdobra do lugar em que estava, e as outras vão para o lugar novo. Só transform e opacity: a placa de
 * vídeo move o que já está desenhado. A janela é o cartão, que corta; o conteúdo anda ao contrário dela e parece parado.
 * `definir(fechada)` troca o estado na hora. Fechando, a troca de verdade fica para o fim: até lá é a folha aberta que encolhe.
 */
export function dobrar(card, definir, fechar) {
    card.dobra?.(); // clicou de novo no meio: a anterior termina já
    if (semMovimento.matches) { definir(fechar); return; }
    const todos = [card, ...Array.from(card.closest('.magic-sheet').querySelectorAll('h2, .magic-card')).filter(el => el !== card)];
    const medidas = () => todos.map(el => el.getBoundingClientRect());
    const antes = medidas();
    definir(fechar);
    const depois = medidas();
    if (fechar) definir(false);
    const [aberta, fechada] = fechar ? [antes[0], depois[0]] : [depois[0], antes[0]];
    const tempo = { duration: fechar ? 260 : 340, easing: 'cubic-bezier(.3, .75, .2, 1)', fill: 'both' };
    const mover = (el, x, y) => { const longe = { transform: `translate(${x}px, ${y}px)` }, casa = { transform: 'none' }; return el.animate(fechar ? [casa, longe] : [longe, casa], tempo); };
    const naTela = r => r.height && r.bottom > 0 && r.top < innerHeight;
    const esquerda = fechada.left - aberta.left, direita = fechada.right - aberta.right;
    const x = Math.abs(esquerda) > Math.abs(direita) ? esquerda : direita, y = fechada.bottom - aberta.bottom;
    const janela = mover(card, x, y), animacoes = [janela];
    for (const el of card.querySelectorAll('.carta-corpo, .carta-fio')) animacoes.push(mover(el, -x, fechada.top - aberta.top - y));
    for (const el of card.querySelectorAll('.magic-card-header, .magic-card-body, .carta-acoes')) animacoes.push(el.animate({ opacity: fechar ? [1, 0] : [0, 1] }, { ...tempo, duration: tempo.duration * (fechar ? .6 : .9), easing: 'ease' }));
    todos.forEach((el, i) => {
        const dx = depois[i].left - antes[i].left, dy = depois[i].top - antes[i].top, s = fechar ? 1 : -1;
        if (!i || !(dx || dy) || !(naTela(antes[i]) || naTela(depois[i]))) return;
        if (!dx) { animacoes.push(mover(el, 0, s * dy)); return; }
        // quem troca de coluna some de um lugar e surge no outro: deslizando na diagonal, as cartas se atropelam
        const la = { transform: `translate(${s * dx}px, ${s * dy}px)` }, aqui = { transform: 'none' }, [de, ate] = fechar ? [aqui, la] : [la, aqui];
        animacoes.push(el.animate([{ ...de, opacity: 1 }, { ...de, opacity: 0, offset: .4 }, { ...ate, opacity: 0, offset: .41 }, { ...ate, opacity: 1 }], { ...tempo, easing: 'linear' }));
    });
    card.classList.add('dobrando');
    card.dobra = janela.onfinish = () => {
        card.dobra = janela.onfinish = null;
        if (fechar) definir(true);
        card.classList.remove('dobrando');
        animacoes.forEach(a => a.cancel());
        card.aoParar?.();
        card.aoParar = null;
        if (fechar) card.querySelector('.magic-card-header').animate({ opacity: [0, 1] }, 140);
    };
}
