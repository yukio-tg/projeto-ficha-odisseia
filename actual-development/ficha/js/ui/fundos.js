// fundos.js — Fundos decorativos atrás da ficha, escolhidos numa aba do painel de cores.
// Cada padrão é um ladrilho SVG usado como máscara: a cor vem do tema (--gold2),
// então qualquer tema pinta o desenho sozinho. Para criar um tipo novo, basta incluir
// um item em PADROES.

const CHAVE = 'odisseia-fundo-v1';
const INTENSIDADE_PADRAO = 16;

const estrela = (x, y, s) =>
    `<path fill="#000" stroke="none" d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z"/>`;
const ponto = (x, y, r) => `<circle fill="#000" stroke="none" cx="${x}" cy="${y}" r="${r}"/>`;
const rombo = (x, y, r) => `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z"/>`;

const FOLHA = (x, y, a) =>
    `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0C5-9 17-9 24 0C17 9 5 9 0 0Z"/><path d="M3 0H21" stroke-opacity=".6"/></g>`;


// ── Fundos pintados (sem SVG): desenhados num canvas, uma vez, e usados como máscara ──
const sorteio = (semente) => () => (semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296;
const novoCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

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
    g.filter = 'blur(2.5px)';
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
    return c;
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
    g.filter = 'blur(.5px)';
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
    return c;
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

function ler() {
    try {
        const s = JSON.parse(localStorage.getItem(CHAVE) || 'null');
        if (s && PADROES.some(p => p.id === s.id)) return { id: s.id, int: Math.min(40, Math.max(0, Number(s.int) || 0)) };
    } catch (e) { /* sem localStorage */ }
    return { id: 'liso', int: INTENSIDADE_PADRAO };
}

function gravar(s) {
    try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) { /* sem localStorage */ }
}

let ultimoPedido = 0;
async function aplicar(s) {
    const raiz = document.documentElement, pedido = ++ultimoPedido;
    const p = PADROES.find(x => x.id === s.id);
    raiz.dataset.fundo = p.id;
    raiz.style.setProperty('--fundo-int', s.int / 100);
    if (p.id === 'liso') return;
    const img = await imagem(p);
    if (pedido !== ultimoPedido) return;      // escolheu outro enquanto este pintava
    raiz.style.setProperty('--fundo-img', img);
    raiz.style.setProperty('--fundo-tam', tamanho(p));
}

export function initFundos() {
    const estado = ler();
    aplicar(estado);

    const painel = document.getElementById('theme-panel');
    const botao = document.getElementById('theme-btn');
    if (!painel || !botao) return;

    const vTemas = document.getElementById('cp-themes');
    const vRgb = document.getElementById('cp-rgb');

    const vFundos = document.createElement('div');
    vFundos.className = 'cp-view';
    vFundos.id = 'cp-fundos';
    vFundos.hidden = true;
    vFundos.innerHTML = `<div class="cp-title">Fundos</div><div class="cp-grid" id="fundo-grid"></div>
        <label class="fundo-int"><span>Intensidade</span><input type="range" id="fundo-int" min="0" max="40" step="1"><output id="fundo-int-val"></output></label>`;
    painel.append(vFundos);

    const abas = document.createElement('div');
    abas.className = 'cp-abas';
    abas.setAttribute('role', 'tablist');
    abas.innerHTML = '<button type="button" role="tab" data-aba="cores">Cores</button><button type="button" role="tab" data-aba="fundos">Fundos</button>';
    painel.prepend(abas);

    const grade = vFundos.querySelector('#fundo-grid');
    PADROES.forEach(p => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'theme-card fundo-card';
        b.dataset.id = p.id;
        b.innerHTML = `<span class="fundo-thumb${p.id === 'liso' ? ' fundo-thumb--liso' : ''}"></span><span class="theme-name">${p.nome}</span>`;
        if (p.id !== 'liso') {
            const t = b.firstElementChild.style;
            t.setProperty('--tam', tamanho(p, .6));
            imagem(p).then(img => t.setProperty('--img', img));
        }
        b.addEventListener('click', () => { estado.id = p.id; gravar(estado); aplicar(estado); marcar(); });
        grade.append(b);
    });

    const slider = vFundos.querySelector('#fundo-int');
    const valor = vFundos.querySelector('#fundo-int-val');
    slider.addEventListener('input', () => { estado.int = Number(slider.value); gravar(estado); aplicar(estado); marcar(); });

    function marcar() {
        grade.querySelectorAll('.fundo-card').forEach(c => c.classList.toggle('active', c.dataset.id === estado.id));
        slider.value = estado.int;
        valor.textContent = estado.int + '%';
        slider.disabled = estado.id === 'liso';
    }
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
        if (f) { vTemas.hidden = true; vRgb.hidden = true; }
        else if (vTemas.hidden && vRgb.hidden) vTemas.hidden = false;
    }
    abas.addEventListener('click', e => { const b = e.target.closest('button'); if (b) mostrar(b.dataset.aba); });
    // O painel do tema volta para "Temas" a cada abertura; devolve a aba escolhida.
    botao.addEventListener('click', () => mostrar(aba));
    mostrar('cores');
}
