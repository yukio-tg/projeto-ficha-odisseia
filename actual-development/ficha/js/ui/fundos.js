// fundos.js — Fundos decorativos atrás da ficha, escolhidos numa aba do painel de cores.
// Cada padrão é um ladrilho SVG usado como máscara: a cor vem do tema (--gold2),
// então qualquer tema pinta o desenho sozinho. Para criar um tipo novo, basta incluir
// um item em PADROES. Além deles, imagens por link no fundo da página, no pergaminho,
// no pergaminho da aba Magias e no vidro do cabeçalho e da barra lateral.

const CHAVE = 'odisseia-fundo-v1';
const INTENSIDADE_PADRAO = 16;
const IMAGEM_INT_PADRAO = 35;
const MAGIA_INT_PADRAO = 60;

// Só http(s). O href normalizado já vem com aspas e quebras de linha codificadas, então cabe em url("...").
function linkSeguro(texto) {
    try {
        const u = new URL(String(texto).trim());
        return /^https?:$/.test(u.protocol) ? u.href : null;
    } catch { return null; }
}
const urlCss = href => `url("${href}")`;

const estrela = (x, y, s) =>
    `<path fill="#000" stroke="none" d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z"/>`;
const ponto = (x, y, r) => `<circle fill="#000" stroke="none" cx="${x}" cy="${y}" r="${r}"/>`;
const rombo = (x, y, r) => `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z"/>`;

const FOLHA = (x, y, a) =>
    `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0C5-9 17-9 24 0C17 9 5 9 0 0Z"/><path d="M3 0H21" stroke-opacity=".6"/></g>`;


// ── Fundos pintados (sem SVG): desenhados num canvas, uma vez, e usados como máscara ──
const sorteio = (semente) => () => (semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296;
const novoCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
// Borra o desenho pronto numa passada só: ctx.filter ligado em cada forma custa centenas de
// borrões de tela cheia e derrubava o processo da GPU ao abrir a ficha.
function borrar(c, px) {
    const b = novoCanvas(c.width, c.height), g = b.getContext('2d');
    g.filter = `blur(${px}px)`;
    g.drawImage(c, 0, 0);
    return b;
}

// Contorno irregular e suave (curvas pelos pontos médios), como uma mancha de tinta.
function mancha(g, cx, cy, raio, pontos, irregular, r) {
    const p = Array.from({ length: pontos }, (_, i) => {
        const a = (i / pontos) * Math.PI * 2, d = raio * (1 - irregular + r() * 2 * irregular);
        return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.82];
    });
    g.beginPath();
    g.moveTo((p[0][0] + p[pontos - 1][0]) / 2, (p[0][1] + p[pontos - 1][1]) / 2);
    p.forEach((q, i) => { const n = p[(i + 1) % pontos]; g.quadraticCurveTo(q[0], q[1], (q[0] + n[0]) / 2, (q[1] + n[1]) / 2); });
    g.closePath();
}

function aquarela() {
    const W = 1600, H = 1000, c = novoCanvas(W, H), g = c.getContext('2d'), r = sorteio(11);
    for (let i = 0; i < 11; i++) {
        const cx = r() * W, cy = r() * H, raio = 140 + r() * 260, pontos = 9 + Math.floor(r() * 6);
        for (let k = 0; k < 9; k++) {                       // camadas translúcidas somam a densidade
            mancha(g, cx + (r() - .5) * 30, cy + (r() - .5) * 30, raio * (.78 + r() * .22), pontos, .22, r);
            g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.04})`;
            g.fill();
        }
        mancha(g, cx, cy, raio * .98, pontos, .2, r);       // borda mais carregada, onde a água seca
        g.strokeStyle = 'rgba(0,0,0,.16)';
        g.lineWidth = 2.5;
        g.stroke();
        for (let k = 0; k < 14; k++) {                      // respingos
            const a = r() * Math.PI * 2, d = raio * (1.05 + r() * .5);
            g.beginPath();
            g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + r() * 5, 0, 7);
            g.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.15})`;
            g.fill();
        }
    }
    return borrar(c, 2.5);
}

function folha(g, x, y, comp, larg, ang, r) {
    const l1 = larg * (.8 + r() * .4), l2 = larg * (.8 + r() * .4), curva = (r() - .5) * comp * .3;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const contorno = (e) => {
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(comp * .22 * e, -l1 * e, comp * .7 * e, -l1 * .8 * e + curva, comp * e, curva * .5);
        g.bezierCurveTo(comp * .7 * e, l2 * .8 * e + curva, comp * .22 * e, l2 * e, 0, 0);
    };
    const gr = g.createLinearGradient(0, 0, comp, 0);
    gr.addColorStop(0, 'rgba(0,0,0,.8)');
    gr.addColorStop(1, `rgba(0,0,0,${0.35 + r() * 0.2})`);
    contorno(1); g.fillStyle = gr; g.fill();
    g.globalCompositeOperation = 'destination-out';          // nervuras: abrem a tinta
    g.strokeStyle = 'rgba(0,0,0,.55)';
    g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(comp * .5, curva, comp, curva * .5); g.stroke();
    g.lineWidth = .8;
    for (let t = .2; t < .85; t += .16) {
        const px = comp * t, py = curva * t * .9;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + comp * .12, py - larg * .55); g.moveTo(px, py); g.lineTo(px + comp * .12, py + larg * .55); g.stroke();
    }
    g.restore();
}

function folhagem() {
    const W = 1600, H = 1000, c = novoCanvas(W, H), g = c.getContext('2d'), r = sorteio(5);
    for (let v = 0; v < 22; v++) {
        let x = r() * W, y = r() * H, dir = r() * Math.PI * 2, esc = .6 + r() * .9;
        const passos = 5 + Math.floor(r() * 6);
        for (let i = 0; i < passos; i++) {
            const passo = (48 + r() * 30) * esc, giro = (r() - .5) * .7;
            const nx = x + Math.cos(dir) * passo, ny = y + Math.sin(dir) * passo;
            g.save();
            g.strokeStyle = 'rgba(0,0,0,.55)';
            g.lineWidth = 2.4 * esc;
            g.lineCap = 'round';
            g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(dir + giro) * passo * .6, y + Math.sin(dir + giro) * passo * .6, nx, ny); g.stroke();
            g.restore();
            for (const lado of [-1, 1]) {
                if (r() < .22) continue;
                const comp = (46 + r() * 58) * esc;
                folha(g, nx, ny, comp, comp * (.2 + r() * .12), dir + lado * (.55 + r() * .7), r);
            }
            x = nx; y = ny; dir += giro;
        }
        folha(g, x, y, (55 + r() * 40) * esc, 16 * esc, dir + (r() - .5) * .4, r);   // folha da ponta
    }
    for (let i = 0; i < 40; i++) {                                                   // bagas e folhas soltas
        g.beginPath(); g.arc(r() * W, r() * H, 2 + r() * 3.5, 0, 7); g.fillStyle = `rgba(0,0,0,${0.25 + r() * .3})`; g.fill();
    }
    return borrar(c, .5);
}

const rasterCache = {};
async function imagemRaster(p) {
    if (!rasterCache[p.id]) {
        const blob = await new Promise(res => p.gerar().toBlob(res));
        rasterCache[p.id] = `url("${URL.createObjectURL(blob)}")`;
    }
    return rasterCache[p.id];
}

const PADROES = [
    { id: 'liso', nome: 'Liso' },
    {
        id: 'constelacoes', nome: 'Constelações', w: 320, h: 320,
        svg: `<polyline stroke-opacity=".55" points="40,60 110,34 170,92 128,150 66,128"/>
            <polyline stroke-opacity=".55" points="210,200 260,172 292,232 240,284 192,262"/>
            <polyline stroke-opacity=".4" points="250,50 300,110"/>
            ${[[40, 60, 2.6], [110, 34, 2.2], [128, 150, 2.4], [66, 128, 2], [210, 200, 2.2], [260, 172, 2.6], [240, 284, 2.2], [192, 262, 2],
              [250, 50, 1.6], [300, 110, 1.4], [30, 230, 1.6], [100, 262, 1.2], [150, 300, 1.6], [200, 120, 1.2], [292, 300, 1.4], [20, 300, 1.2]].map(p => ponto(...p)).join('')}
            ${estrela(170, 92, 9)}${estrela(292, 232, 8)}${estrela(70, 210, 5)}${estrela(210, 20, 5)}`,
    },
    {
        id: 'brocado', nome: 'Brocado real', w: 100, h: 100,
        svg: `<path d="M50 0C50 20 30 25 0 50C30 75 50 80 50 100C50 80 70 75 100 50C70 25 50 20 50 0Z"/>
            <path d="M50 30C50 40 43 46 36 50C43 54 50 60 50 70C50 60 57 54 64 50C57 46 50 40 50 30Z" stroke-opacity=".7"/>
            ${rombo(50, 50, 4.5)}${rombo(0, 0, 6)}${rombo(100, 0, 6)}${rombo(0, 100, 6)}${rombo(100, 100, 6)}`,
    },
    {
        id: 'folhas', nome: 'Folhas', w: 160, h: 160,
        svg: `<g id="v"><path d="M18 142C44 104 36 66 76 38C98 22 126 24 142 8"/>
            ${FOLHA(30, 122, -120)}${FOLHA(37, 100, -10)}${FOLHA(40, 84, 175)}${FOLHA(52, 66, -35)}${FOLHA(66, 52, 160)}${FOLHA(86, 32, -50)}${FOLHA(104, 22, 150)}${FOLHA(128, 14, -20)}
            ${ponto(26, 138, 2)}${ponto(60, 90, 1.8)}</g>
            <use href="#v" transform="rotate(180 80 80)"/>`,
    },
    {
        id: 'escamas', nome: 'Escamas', w: 80, h: 40,
        svg: [[20, [20, 60]], [40, [0, 40, 80]]].map(([y, cxs]) => cxs.map(cx => [20, 14, 8].map(r =>
            `<path d="M${cx - r} ${y}A${r} ${r} 0 0 1 ${cx + r} ${y}"/>`).join('')).join('')).join(''),
    },
    {
        id: 'quadrifolio', nome: 'Quadrifólio', w: 80, h: 80,
        svg: `<circle cx="40" cy="28" r="12"/><circle cx="52" cy="40" r="12"/><circle cx="40" cy="52" r="12"/><circle cx="28" cy="40" r="12"/>
            ${ponto(40, 40, 2.4)}${rombo(0, 0, 7)}${rombo(80, 0, 7)}${rombo(0, 80, 7)}${rombo(80, 80, 7)}`,
    },
    {
        id: 'estrela', nome: 'Estrela de oito pontas', w: 80, h: 80,
        svg: `<rect x="16" y="16" width="48" height="48"/><rect x="16" y="16" width="48" height="48" transform="rotate(45 40 40)"/>
            <circle cx="40" cy="40" r="9" stroke-opacity=".7"/>${rombo(0, 0, 9)}${rombo(80, 0, 9)}${rombo(0, 80, 9)}${rombo(80, 80, 9)}`,
    },
    {
        id: 'colmeia', nome: 'Colmeia', w: 24.2487, h: 42,
        svg: `<polygon points="12.12,0 24.25,7 24.25,21 12.12,28 0,21 0,7"/>
            <polygon points="0,21 12.12,28 12.12,42 0,49 -12.12,42 -12.12,28"/>
            <polygon points="24.25,21 36.37,28 36.37,42 24.25,49 12.12,42 12.12,28"/>${ponto(12.12, 14, 1.3)}${ponto(0, 35, 1.3)}${ponto(24.25, 35, 1.3)}`,
    },
    {
        id: 'mares', nome: 'Marés', w: 60, h: 16,
        svg: `<path d="M0 8Q15-2 30 8T60 8"/>`,
    },
    {
        id: 'losangos', nome: 'Losangos', w: 44, h: 44,
        svg: `<path d="M0 0L44 44M44 0L0 44" stroke-opacity=".7"/>${ponto(22, 22, 1.8)}${ponto(0, 0, 1.8)}${ponto(44, 0, 1.8)}${ponto(0, 44, 1.8)}${ponto(44, 44, 1.8)}`,
    },
    { id: 'aquarela', nome: 'Aquarela', gerar: aquarela },
    { id: 'folhagem', nome: 'Folhagem pintada', gerar: folhagem },
];

const tamanho = (p, k = 1) => p.gerar ? 'cover' : `${p.w * k}px ${p.h * k}px`;
const imagem = async (p) => p.gerar ? imagemRaster(p) : urlDoPadrao(p);

function urlDoPadrao(p) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.w}" height="${p.h}" viewBox="0 0 ${p.w} ${p.h}">`
        + `<g fill="none" stroke="#000" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${p.svg}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// ── Estado ─────────────────────────────────────────────────────────────
// pagina: o que fica atrás da ficha (padrão desenhado ou imagem por link)
// pergaminho: imagem por link pintada na folha, por baixo do papel
// magia: imagem por link no lugar da página arcana, o pergaminho próprio da aba Magias
// vidro: imagem por link, borrada e vista através de vidro no cabeçalho e na barra lateral
// Toda imagem é só por link (aceita GIF animado): só o link vai para a ficha.
// Cada imagem pode cobrir o espaço ('cobrir') ou repetir no tamanho original ('repetir').
// Como o tema: a fonte de verdade é a ficha (campo `fundo` no Firestore), igual para todos
// que a abrem; o localStorage, por ficha, só evita o fundo piscar ao carregar.
const limitar = (v, min, max, padrao) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(max, Math.max(min, Number(v))) : padrao);
const modo = m => (m === 'repetir' ? 'repetir' : 'cobrir');

let chaveCache = CHAVE;   // por ficha: `${CHAVE}-${sheetId}`; sem ficha (mock), a chave antiga
let estado = null;
let marcar = () => {};    // redesenha o painel; troca quando o painel existe
let salvarNaFicha = null; // (fundo) → void; só para quem edita a ficha
let timerSalvar = null;

function ler() {
    let s = null;
    try {
        s = JSON.parse(localStorage.getItem(chaveCache) || 'null');
        localStorage.removeItem('odisseia-vidro-v1');   // versão com upload: a imagem enviada não é mais usada
    } catch (e) { /* sem localStorage */ }
    return normalizar(s);
}

// Qualquer valor (cache, Firestore, versões antigas) → estado válido; inválido volta ao padrão.
function normalizar(s) {
    // primeira versão: { id: 'imagem', img, imgInt } era a imagem do pergaminho
    const antigoPerg = s?.id === 'imagem' && !s.v ? linkSeguro(s.img) : null;
    const pgImg = linkSeguro(s?.paginaImg);
    const id = PADROES.some(p => p.id === s?.id) || (s?.id === 'imagem' && pgImg) ? s.id : 'liso';
    return {
        v: 2,
        id,
        int: limitar(s?.int, 0, 40, INTENSIDADE_PADRAO),
        paginaImg: pgImg,
        paginaImgInt: limitar(s?.paginaImgInt, 0, 100, 100),
        paginaModo: modo(s?.paginaModo),
        pergImg: linkSeguro(s?.pergImg) || antigoPerg,
        pergInt: limitar(s?.pergInt ?? (antigoPerg ? s.imgInt : undefined), 0, 100, IMAGEM_INT_PADRAO),
        pergModo: modo(s?.pergModo),
        magiaImg: linkSeguro(s?.magiaImg),
        magiaInt: limitar(s?.magiaInt, 0, 100, MAGIA_INT_PADRAO),
        magiaModo: modo(s?.magiaModo),
        vidroImg: linkSeguro(s?.vidroImg),
        vidroBlur: limitar(s?.vidroBlur, 0, 40, 14),
        vidroModo: modo(s?.vidroModo),
    };
}

function gravar(s) {
    try { localStorage.setItem(chaveCache, JSON.stringify(s)); } catch (e) { /* sem localStorage */ }
}

function aplicarEstado() { aplicarPagina(estado); aplicarPergaminho(estado); aplicarMagia(estado); aplicarVidro(estado); marcar(); }

/** Escolha feita aqui: aplica, guarda no cache e grava na ficha (o slider gera muitos eventos: espera parar). */
function mudou() {
    gravar(estado);
    aplicarEstado();
    if (!salvarNaFicha) return;
    clearTimeout(timerSalvar);
    timerSalvar = setTimeout(() => { timerSalvar = null; salvarNaFicha({ ...estado }); }, 600);
}

/**
 * Fundo vindo da ficha (ao carregar e em tempo real). `null` = a ficha não tem fundo: liso.
 * @param {object|null} fundo  valor do campo `fundo`.
 */
export function aplicarFundoDaFicha(fundo) {
    if (timerSalvar) return;   // uma escolha daqui ainda vai ser gravada: o eco antigo não a desfaz
    const novo = normalizar(fundo);
    if (JSON.stringify(novo) === JSON.stringify(estado)) return;
    estado = novo;
    gravar(estado);
    aplicarEstado();
}

/** Liga a gravação na ficha (chamado quando a permissão de edição é confirmada). */
export function setFundoSaveFn(fn) { salvarNaFicha = fn; }

const raiz = document.documentElement;
const marcarModo = (attr, m) => { if (m === 'repetir') raiz.setAttribute(attr, ''); else raiz.removeAttribute(attr); };

let ultimoPedido = 0;
async function aplicarPagina(s) {
    const pedido = ++ultimoPedido;
    marcarModo('data-fundo-repetir', s.paginaModo);
    if (s.id === 'imagem') {
        raiz.dataset.fundo = 'imagem';
        raiz.style.setProperty('--fundo-int', s.paginaImgInt / 100);
        raiz.style.setProperty('--fundo-img', urlCss(s.paginaImg));
        return;
    }
    const p = PADROES.find(x => x.id === s.id);
    raiz.dataset.fundo = p.id;
    raiz.style.setProperty('--fundo-int', s.int / 100);
    if (p.id === 'liso') return;
    const img = await imagem(p);
    if (pedido !== ultimoPedido) return;      // escolheu outro enquanto este pintava
    raiz.style.setProperty('--fundo-img', img);
    raiz.style.setProperty('--fundo-tam', tamanho(p));
}

function aplicarPergaminho(s) {
    marcarModo('data-perg-repetir', s.pergModo);
    if (!s.pergImg) { delete raiz.dataset.pergaminho; return; }
    raiz.dataset.pergaminho = '';
    raiz.style.setProperty('--perg-img', urlCss(s.pergImg));
    raiz.style.setProperty('--perg-int', s.pergInt / 100);
}

function aplicarMagia(s) {
    marcarModo('data-magia-repetir', s.magiaModo);
    if (!s.magiaImg) { delete raiz.dataset.magiaImg; return; }
    raiz.dataset.magiaImg = '';
    raiz.style.setProperty('--magia-img', urlCss(s.magiaImg));
    raiz.style.setProperty('--magia-int', s.magiaInt / 100);
}

// A página arcana só é baixada e desenhada na primeira vez que aparece (aba Magias aberta, sem imagem escolhida).
function ligarPaginaArcana() {
    const folha = document.querySelector('.pagina-arcana');
    if (!folha) return;
    const olho = new ResizeObserver(() => {
        if (!folha.clientWidth) return;
        olho.disconnect();
        import('./arcano/pagina.js').then(m => m.montarPaginaArcana(folha)).catch(e => console.warn('[Fundo] Página arcana:', e));
    });
    olho.observe(folha);
}

// O vidro é uma camada (.vidro-camada) dentro do cabeçalho e da barra lateral; o borrão é CSS,
// então um GIF continua animado (css/fundos.css).
function aplicarVidro(s) {
    marcarModo('data-vidro-repetir', s.vidroModo);
    raiz.style.setProperty('--vidro-blur', s.vidroBlur + 'px');
    if (!s.vidroImg) { delete raiz.dataset.vidro; return; }
    raiz.dataset.vidro = '';
    raiz.style.setProperty('--vidro-img', urlCss(s.vidroImg));
}

const carregarImg = src => new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });

// Campo "link de imagem": valida, confere se carrega e só então chama usar(href).
function formLink(form, atual, usar) {
    const campo = form.querySelector('input');
    const erro = form.querySelector('.fundo-erro');
    const aviso = msg => { erro.textContent = msg; erro.hidden = !msg; };
    campo.value = atual || '';
    campo.addEventListener('input', () => aviso(''));
    form.addEventListener('submit', e => {
        e.preventDefault();
        const href = linkSeguro(campo.value);
        if (!href) { aviso('Cole um link de imagem começando com http:// ou https://.'); return; }
        carregarImg(href).then(() => { aviso(''); usar(href); }, () => aviso('Não foi possível carregar uma imagem desse link.'));
    });
    return { limpar: () => { campo.value = ''; aviso(''); } };
}

const htmlLink = id => `<form class="fundo-url" novalidate>
        <label for="${id}">Imagem por link</label>
        <div class="fundo-url-linha"><input type="url" id="${id}" placeholder="https://… (aceita GIF)" spellcheck="false" autocomplete="off">
        <button type="submit" class="cp-btn">Usar</button></div>
        <p class="fundo-erro" role="alert" hidden></p>
    </form>`;
const htmlSlider = (id, rotulo, max) =>
    `<label class="fundo-int"><span>${rotulo}</span><input type="range" id="${id}" min="0" max="${max}" step="1"><output></output></label>`;
const htmlModo = nome => `<div class="fundo-modo" role="radiogroup" aria-label="Como a imagem ocupa o espaço" data-modo="${nome}">
        <button type="button" role="radio" data-v="cobrir" title="A imagem cresce até cobrir todo o espaço">Cobrir</button>
        <button type="button" role="radio" data-v="repetir" title="A imagem fica no tamanho original e se repete">Repetir</button>
    </div>`;
const htmlPrevia = '<div class="fundo-previa" hidden><span class="fundo-thumb fundo-thumb--img"></span><button type="button" class="cp-btn fundo-remover">Remover</button></div>';

export function initFundos(sheetId = null) {
    chaveCache = sheetId ? `${CHAVE}-${sheetId}` : CHAVE;
    estado = ler();
    aplicarEstado();
    ligarPaginaArcana();
    document.querySelectorAll('.sidebar, .sheet-header').forEach(el => {
        if (!el.querySelector(':scope > .vidro-camada')) el.insertAdjacentHTML('afterbegin', '<span class="vidro-camada" aria-hidden="true"></span>');
    });

    const painel = document.getElementById('theme-panel');
    const botao = document.getElementById('theme-btn');
    if (!painel || !botao) return;

    const vTemas = document.getElementById('cp-themes');
    const vRgb = document.getElementById('cp-rgb');

    const vFundos = document.createElement('div');
    vFundos.className = 'cp-view';
    vFundos.id = 'cp-fundos';
    vFundos.hidden = true;
    vFundos.innerHTML = `
        <section class="fundo-secao" id="fundo-pagina">
            <div class="cp-title">Fundo da página</div>
            <p class="fundo-desc">O que aparece atrás da ficha, nas laterais da tela.</p>
            <div class="cp-grid" id="fundo-grid"></div>
            ${htmlLink('fundo-pagina-url')}
            ${htmlModo('paginaModo')}
            ${htmlSlider('fundo-int', 'Intensidade', 40)}
        </section>
        <section class="fundo-secao" id="fundo-perg">
            <div class="cp-title">Fundo do pergaminho</div>
            <p class="fundo-desc">Uma imagem por baixo do papel da ficha. A intensidade diz quanto dela atravessa o pergaminho. A aba Magias tem o seu próprio, logo abaixo.</p>
            ${htmlPrevia}
            ${htmlLink('fundo-perg-url')}
            ${htmlModo('pergModo')}
            ${htmlSlider('fundo-perg-int', 'Intensidade', 100)}
        </section>
        <section class="fundo-secao" id="fundo-magia">
            <div class="cp-title">Pergaminho de magia</div>
            <p class="fundo-desc">O fundo da aba Magias, na cor de Fundo do tema. Sem imagem, é o diário do arcanista, com letras que brilham perto do mouse.</p>
            ${htmlPrevia}
            ${htmlLink('fundo-magia-url')}
            ${htmlModo('magiaModo')}
            ${htmlSlider('fundo-magia-int', 'Intensidade', 100)}
        </section>
        <section class="fundo-secao" id="fundo-vidro">
            <div class="cp-title">Cabeçalho e barra lateral</div>
            <p class="fundo-desc">Uma imagem atrás do cabeçalho e da barra lateral, vista através de vidro.</p>
            ${htmlPrevia}
            ${htmlLink('fundo-vidro-url')}
            ${htmlModo('vidroModo')}
            ${htmlSlider('fundo-vidro-blur', 'Borrão', 40)}
        </section>`;
    painel.append(vFundos);

    const abas = document.createElement('div');
    abas.className = 'cp-abas';
    abas.setAttribute('role', 'tablist');
    abas.innerHTML = '<button type="button" role="tab" data-aba="cores">Cores</button><button type="button" role="tab" data-aba="fundos">Fundos</button>';
    painel.prepend(abas);

    const aplicarTudo = mudou;

    // ── Fundo da página ──
    const miniaturasPintadas = [];
    const grade = vFundos.querySelector('#fundo-grid');
    const escolher = id => { estado.id = id; aplicarTudo(); };
    PADROES.forEach(p => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'theme-card fundo-card';
        b.dataset.id = p.id;
        b.innerHTML = `<span class="fundo-thumb${p.id === 'liso' ? ' fundo-thumb--liso' : ''}"></span><span class="theme-name">${p.nome}</span>`;
        if (p.id !== 'liso') {
            const t = b.firstElementChild.style;
            t.setProperty('--tam', tamanho(p, .6));
            // os pintados (canvas) só são desenhados quando a aba Fundos abre
            if (p.gerar) miniaturasPintadas.push(() => imagem(p).then(img => t.setProperty('--img', img)));
            else imagem(p).then(img => t.setProperty('--img', img));
        }
        b.addEventListener('click', () => escolher(p.id));
        grade.append(b);
    });
    const cartaoImg = document.createElement('button');
    cartaoImg.type = 'button';
    cartaoImg.className = 'theme-card fundo-card';
    cartaoImg.dataset.id = 'imagem';
    cartaoImg.innerHTML = '<span class="fundo-thumb fundo-thumb--img"></span><span class="theme-name">Imagem</span>';
    cartaoImg.addEventListener('click', () => escolher('imagem'));
    grade.append(cartaoImg);
    formLink(vFundos.querySelector('#fundo-pagina .fundo-url'), estado.paginaImg, href => { estado.paginaImg = href; escolher('imagem'); });
    const slPag = vFundos.querySelector('#fundo-int');
    slPag.addEventListener('input', () => { estado[estado.id === 'imagem' ? 'paginaImgInt' : 'int'] = Number(slPag.value); aplicarTudo(); });

    // ── Pergaminhos e vidro: link, prévia com Remover e slider ──
    const secPerg = vFundos.querySelector('#fundo-perg');
    const secMagia = vFundos.querySelector('#fundo-magia');
    const secVidro = vFundos.querySelector('#fundo-vidro');
    [[secPerg, 'pergImg'], [secMagia, 'magiaImg'], [secVidro, 'vidroImg']].forEach(([sec, chave]) => {
        const link = formLink(sec.querySelector('.fundo-url'), estado[chave], href => { estado[chave] = href; aplicarTudo(); });
        sec.querySelector('.fundo-remover').addEventListener('click', () => { estado[chave] = null; link.limpar(); aplicarTudo(); });
    });
    const slPerg = secPerg.querySelector('#fundo-perg-int');
    slPerg.addEventListener('input', () => { estado.pergInt = Number(slPerg.value); aplicarTudo(); });
    const slMagia = secMagia.querySelector('#fundo-magia-int');
    slMagia.addEventListener('input', () => { estado.magiaInt = Number(slMagia.value); aplicarTudo(); });
    const slVidro = secVidro.querySelector('#fundo-vidro-blur');
    slVidro.addEventListener('input', () => { estado.vidroBlur = Number(slVidro.value); aplicarTudo(); });

    // ── Cobrir / Repetir ──
    vFundos.querySelectorAll('.fundo-modo').forEach(g => g.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        estado[g.dataset.modo] = b.dataset.v;
        aplicarTudo();
    }));

    const slider = (el, v, ativo) => { el.value = v; el.nextElementSibling.textContent = v + (el.id === 'fundo-vidro-blur' ? 'px' : '%'); el.disabled = !ativo; };
    const previa = (sec, src) => {
        const pv = sec.querySelector('.fundo-previa');
        pv.hidden = !src;
        if (src) pv.firstElementChild.style.backgroundImage = urlCss(src);
    };
    marcar = () => {
        // fundo vindo da ficha (outra pessoa mudou): os campos de link mostram o atual
        [['fundo-pagina-url', 'paginaImg'], ['fundo-perg-url', 'pergImg'], ['fundo-magia-url', 'magiaImg'], ['fundo-vidro-url', 'vidroImg']].forEach(([id, chave]) => {
            const campo = vFundos.querySelector('#' + id);
            if (document.activeElement !== campo) campo.value = estado[chave] || '';
        });
        grade.querySelectorAll('.fundo-card').forEach(c => c.classList.toggle('active', c.dataset.id === estado.id));
        cartaoImg.hidden = !estado.paginaImg;
        if (estado.paginaImg) cartaoImg.firstElementChild.style.backgroundImage = urlCss(estado.paginaImg);
        const img = estado.id === 'imagem';
        slPag.max = img ? 100 : 40;
        slider(slPag, img ? estado.paginaImgInt : estado.int, estado.id !== 'liso');
        previa(secPerg, estado.pergImg);
        slider(slPerg, estado.pergInt, !!estado.pergImg);
        previa(secMagia, estado.magiaImg);
        slider(slMagia, estado.magiaInt, !!estado.magiaImg);
        previa(secVidro, estado.vidroImg);
        slider(slVidro, estado.vidroBlur, !!estado.vidroImg);
        const ativos = { paginaModo: img, pergModo: !!estado.pergImg, magiaModo: !!estado.magiaImg, vidroModo: !!estado.vidroImg };
        vFundos.querySelectorAll('.fundo-modo').forEach(g => {
            g.classList.toggle('inativo', !ativos[g.dataset.modo]);
            g.querySelectorAll('button').forEach(b => {
                const on = b.dataset.v === estado[g.dataset.modo];
                b.classList.toggle('active', on);
                b.setAttribute('aria-checked', String(on));
            });
        });
    };
    marcar();

    let aba = 'cores';
    function mostrar(nome) {
        aba = nome;
        const f = nome === 'fundos';
        abas.querySelectorAll('button').forEach(b => {
            b.classList.toggle('active', b.dataset.aba === nome);
            b.setAttribute('aria-selected', String(b.dataset.aba === nome));
        });
        vFundos.hidden = !f;
        if (f) { vTemas.hidden = true; vRgb.hidden = true; miniaturasPintadas.splice(0).forEach(gerar => gerar()); }
        else if (vTemas.hidden && vRgb.hidden) vTemas.hidden = false;
    }
    abas.addEventListener('click', e => { const b = e.target.closest('button'); if (b) mostrar(b.dataset.aba); });
    // O painel do tema volta para "Temas" a cada abertura; devolve a aba escolhida.
    botao.addEventListener('click', () => mostrar(aba));
    mostrar('cores');
}
