// A forma de cada tipo de cartão. O conteúdo é sempre o mesmo.
export function sorte(semente) {
    let s = 2166136261;
    for (const c of String(semente)) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
    return () => { s = Math.imul(s ^ s >>> 15, s | 1); s ^= s + Math.imul(s ^ s >>> 7, s | 61); return ((s ^ s >>> 14) >>> 0) / 4294967296; };
}
/** Ruído suave de uma dimensão, de -1 a 1. */
export function ruido(rnd) {
    const v = Array.from({ length: 256 }, () => rnd() * 2 - 1);
    return x => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f); return v[i & 255] * (1 - t) + v[i + 1 & 255] * t; };
}
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const p2 = n => Math.round(n * 10) / 10, rad = g => g * Math.PI / 180;
const caminhoDe = pts => 'M' + pts.map(([x, y]) => `${p2(x)} ${p2(y)}`).join('L') + 'Z';

/** Pontos do contorno. `i` recolhe a linha para dentro, para o fio duplo do Arcanismo. */
export function contorno(forma, w, h, { fechada, i = 0 } = {}) {
    const pts = [];
    if (forma === 'arcanismo') { // quinas cavadas a compasso
        const r = (fechada ? 9 : 17) + i;
        for (const [cx, cy, a0] of [[0, 0, 90], [w, 0, 180], [w, h, 270], [0, h, 0]]) for (let a = 0; a <= 90; a += 6) {
            const g = rad(a0 - a), x = cx + Math.cos(g) * r, y = cy + Math.sin(g) * r;
            pts.push([Math.min(w - i, Math.max(i, x)), Math.min(h - i, Math.max(i, y))]);
        }
        return pts;
    }
    if (forma === 'teurgia') { // folha de livro sagrado: canto redondo e moldura
        const r = (fechada ? 7 : 11) - i / 2;
        for (const [cx, cy, a0] of [[i + r, i + r, 180], [w - i - r, i + r, 270], [w - i - r, h - i - r, 0], [i + r, h - i - r, 90]]) for (let a = 0; a <= 90; a += 10) pts.push([cx + Math.cos(rad(a0 + a)) * r, cy + Math.sin(rad(a0 + a)) * r]);
        return pts;
    }
    const q = fechada ? 5 : 8;
    return [[q, 0], [w - q, 0], [w, q], [w, h - q], [w - q, h], [q, h], [0, h - q], [0, q]];
}

/** Recorta o cartão e traça o fio da beira. */
export function pintarForma(card) {
    const corpo = card.querySelector('.corpo'), svg = card.querySelector('.fio'), w = corpo.offsetWidth, h = corpo.offsetHeight, fechada = card.classList.contains('fechada');
    if (!w || !h) return;
    const forma = card.dataset.forma, pts = contorno(forma, w, h, { fechada }), d = caminhoDe(pts), g = [`<path class="beira" d="${d}"/>`];
    corpo.style.clipPath = `path('${d}')`;
    if (forma === 'arcanismo') {
        g.push(`<path class="dentro" d="${caminhoDe(contorno(forma, w, h, { fechada, i: fechada ? 3.5 : 5 }))}"/>`);
        const b = card.querySelector('.anel')?.getBoundingClientRect(), z = corpo.getBoundingClientRect();
        if (b) {
            const x = b.left + b.width / 2 - z.left, y = b.top + b.height / 2 - z.top, R = 152, volta = a0 => 'M' + [0, 1, 2, 3, 4, 5, 6, 7].map(k => `${p2(x + Math.cos(rad(a0 + k * 135)) * R)} ${p2(y + Math.sin(rad(a0 + k * 135)) * R)}`).join('L') + 'Z';
            corpo.querySelector('.esfera').innerHTML = [R, R + 6, R + 58, R + 61].map(r => `<circle cx="${p2(x)}" cy="${p2(y)}" r="${r}"/>`).join('') + `<path d="${volta(22.5)}"/>`;
        }
        if (!fechada) for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) g.push(`<circle class="ponto" cx="${x}" cy="${y}" r="5.5"/>`);
    }
    if (forma === 'teurgia') g.push(`<path class="dentro" d="${caminhoDe(contorno(forma, w, h, { i: fechada ? 4 : 7 }))}"/>`);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = g.join('');
}

/** O anel em volta do custo. Arcanismo: o brasão da classe a régua. Teurgia: as marcas do Teste de Fé. */
export function anel(tipo, total = 20, acesas = 11) {
    const g = [], pol = (a, r) => `${p2(50 + Math.cos(rad(a)) * r)} ${p2(50 + Math.sin(rad(a)) * r)}`;
    if (tipo === 'arcanismo') {
        for (const r of [48.5, 36]) g.push(`<circle cx="50" cy="50" r="${r}"/>`);
        for (let a = 0; a < 360; a += 7.5) g.push(`<path d="M${pol(a, 48.5)}L${pol(a, a % 45 ? 44.5 : 39)}"/>`);
    } else for (let k = 0; k < total; k++) g.push(`<path class="${k < acesas ? 'acesa' : 'apagada'}" d="M${pol(-90 + (k + .5) * 360 / total, 38)}L${pol(-90 + (k + .5) * 360 / total, 47)}"/>`);
    return `<svg class="anel" viewBox="0 0 100 100" aria-hidden="true">${g.join('')}</svg>`;
}

// ───────────────────────── FEROMANCIA: a onda na água, uma digital por magia ─────────────────────────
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

/** Anéis de tinta flutuando em volta de (cx, cy). À direita da costura a mesma onda se rasga. */
function aneis({ cx, cy, alcance, miolo, rnd, caos, costura }) {
    const forma = ruido(rnd), campoX = ruido(rnd), campoY = ruido(rnd), quebra = ruido(rnd), linhas = [];
    const olhos = Array.from({ length: 3 }, () => { const a = rnd() * 6.28, d = 90 + rnd() * 170; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * .8, 16 + rnd() * 22]; });
    let R = miolo, k = 0;
    while (R < alcance) {
        const passos = Math.max(90, Math.round(R * 2.1)), pts = [];
        for (let i = 0; i <= passos; i++) {
            const t = i / passos * 6.2832, c = Math.cos(t), s = Math.sin(t);
            const amp = Math.min(1, (R - miolo) / 90);
            const r = R * (1 + amp * (.09 * forma(4 + c * 1.6 + R / 210) + .07 * forma(40 + s * 2.1 - R / 260)));
            let x = cx + c * r, y = cy + s * r * .94;
            // gotas vizinhas empurram os anéis: a mesma conta da marmorização
            for (const [ox, oy, or] of olhos) { const dx = x - ox, dy = y - oy, q = Math.sqrt(1 + or * or / (dx * dx + dy * dy + 40)); x = ox + dx * q; y = oy + dy * q; }
            x += amp * 7 * campoX(y / 60 + 9); y += amp * 7 * campoY(x / 70 + 3);
            const f = costura == null ? 0 : suave(costura - 2, costura + 46, x) * caos;
            if (f) {
                const v = quebra(y / 21) * 26 + quebra(y / 7.5 + 80) * 9;
                y += f * (quebra(x / 24 + 30) * 24 + (Math.floor(x / 37) % 2 ? 9 : -8));
                x += f * v;
            }
            pts.push(x, y);
        }
        linhas.push({ pts, largura: [1, 3.1, .8, 1.7, 4.2, .9, 2.3][k % 7] * (.8 + rnd() * .4), r: R });
        R += 6.2 + rnd() * 5.4 + (k % 7 === 4 ? 3 : 0);
        k++;
    }
    return linhas;
}

export const cor = (el, v) => getComputedStyle(el).getPropertyValue(v).trim();
export function tela(canvas, w, h) {
    const q = Math.min(3, Math.max(2, devicePixelRatio)), ctx = canvas.getContext('2d');
    canvas.width = w * q; canvas.height = h * q; canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.scale(q, q); ctx.lineJoin = ctx.lineCap = 'round';
    return ctx;
}
const caminho = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };
const recorte = pts => `polygon(${pts.map(([x, y]) => `${p2(x)}px ${p2(y)}px`).join(',')})`;

export function pintarPele(card) {
    const corpo = card.querySelector('.corpo'), canvas = card.querySelector('canvas'), w = corpo.offsetWidth, h = corpo.offsetHeight;
    if (!w || !h) return;
    const nome = card.dataset.nome, borda = contornoPele(w, h, sorte(nome + 'borda'), card.classList.contains('fechada') ? 5 : 9);
    const foco = card.querySelector('.miolo'), a = corpo.getBoundingClientRect(), b = foco.getBoundingClientRect(), z = a.width / w || 1;
    const cx = (b.left + b.width / 2 - a.left) / z, cy = (b.top + b.height / 2 - a.top) / z, miolo = foco.offsetWidth / 2 + 3;
    const aberta = !card.classList.contains('fechada');
    const linhas = aneis({ cx, cy, miolo, alcance: aberta ? Math.max(330, Math.min(w, 620) * .74) : 190, rnd: sorte(nome), caos: aberta ? 1 : 0, costura: aberta ? cx : null });
    if (!card.classList.contains('so-tinta')) corpo.style.clipPath = recorte(borda);
    // quatro garras abertas no couro, do lado em que a magia volta contra quem conjura
    const rg = sorte(nome + 'garra'), garras = [], escala = Math.min(1, w / 760);
    for (let k = 0; aberta && w > 480 && k < 4; k++) {
        const x0 = w - 128 - (k * 36 + rg() * 10) * escala, y0 = -20, L = w < 760 ? [66, 92, 84, 58][k] : [170, 236, 206, 128][k], larg = [8.5, 14, 12, 7][k] * (.45 + escala * .55), n = ruido(rg), faz = f => {
            const ida = [], volta = [];
            for (let i = 0; i <= 90; i++) {
                const t = i / 90, x = x0 - L * .5 * t - L * .16 * t * t + 2.4 * n(t * 26 + 90), y = y0 + L * t, e = f * larg * Math.pow(1 - t, .55) * (.72 + .5 * n(t * 15) + .28 * n(t * 48 + 9));
                ida.push([x - Math.abs(e), y]); volta.unshift([x + Math.abs(e) * (.8 + .5 * n(t * 21 + 40)), y + 1]);
            }
            return [...ida, ...volta];
        };
        garras.push({ corte: faz(1), largo: faz(1.7), grad: [x0, 0, x0 - L * .66, L] });
    }
    const ctx = tela(canvas, w, h), tinta = cor(card, '--linha'), rubro = cor(card, '--ferida'), corteCor = cor(card, '--corte');

    const desenha = (onda = null) => {
        ctx.clearRect(0, 0, w, h);
        const g = ctx.createLinearGradient(cx - 6, 0, cx + 26, 0);
        g.addColorStop(0, tinta); g.addColorStop(1, aberta ? rubro : tinta);
        ctx.strokeStyle = g;
        for (const { pts, largura, r } of linhas) {
            ctx.globalAlpha = aberta ? Math.max(.09, .92 - Math.max(0, r - 74) / 120) : Math.max(.07, .8 - r / 95);
            ctx.lineWidth = largura;
            ctx.beginPath();
            for (let i = 0; i < pts.length; i += 2) {
                let x = pts[i], y = pts[i + 1];
                if (onda) { const dx = x - onda.x, dy = y - onda.y, d = Math.hypot(dx, dy) + .01, f = 7 * Math.sin(d / 11 - onda.t * 13) * Math.exp(-Math.abs(d - onda.t * 150) / 46) * Math.exp(-onda.t * 1.7); x += dx / d * f; y += dy / d * f; }
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (const { corte, largo, grad } of garras) {
            // carne levantada em volta, depois o corte fundo
            ctx.save(); ctx.filter = 'blur(4px)'; ctx.globalAlpha = .7; ctx.fillStyle = corteCor; caminho(ctx, largo); ctx.fill(); ctx.restore();
            ctx.save(); ctx.translate(2.4, 1.6); ctx.globalAlpha = .6; ctx.fillStyle = rubro; caminho(ctx, corte); ctx.fill(); ctx.restore();
            const c = ctx.createLinearGradient(...grad); c.addColorStop(0, '#040202'); c.addColorStop(1, corteCor);
            ctx.fillStyle = c; caminho(ctx, corte); ctx.fill();
        }
        if (card.classList.contains('so-tinta')) return;
        // beirada da pele: escura por dentro, um fio claro na quina
        ctx.save(); caminho(ctx, borda); ctx.clip();
        for (const [l, alfa] of [[34, .2], [18, .26], [8, .4]]) { ctx.lineWidth = l; ctx.strokeStyle = `rgb(8 2 2 / ${alfa})`; caminho(ctx, borda); ctx.stroke(); }
        ctx.lineWidth = 1.4; ctx.globalAlpha = .28; ctx.strokeStyle = tinta; caminho(ctx, borda); ctx.stroke();
        ctx.restore();
    };
    desenha();

    // o toque: a água responde onde o dedo encosta
    card.tocar = (x, y) => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        cancelAnimationFrame(card.quadro);
        const t0 = performance.now();
        const passo = t => { const s = (t - t0) / 1000; if (s > 2.4) return desenha(); desenha({ x, y, t: s }); card.quadro = requestAnimationFrame(passo); };
        card.quadro = requestAnimationFrame(passo);
    };
}

