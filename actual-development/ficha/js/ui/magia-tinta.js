// ui/magia-tinta.js — A tinta do couro da Feromancia: anéis, garras e a beirada da pele. Só contas e desenho, sem página:
// roda em segundo plano (magia-tinta-worker.js), porque riscar os anéis leva uns 250 ms e a ficha não pode parar para isso.
'use strict';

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
export const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const rad = g => g * Math.PI / 180;

/** Anéis de tinta em volta de (cx, cy). À direita da costura eles se rasgam. */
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

/** Quatro garras abertas no couro, do lado em que a magia volta contra quem conjura. */
function garras(nome, w) {
    const rg = sorte(nome + 'garra'), todas = [], escala = Math.min(1, w / 760);
    for (let k = 0; w > 480 && k < 4; k++) {
        const x0 = w - 128 - (k * 36 + rg() * 10) * escala, y0 = -20, L = w < 760 ? [66, 92, 84, 58][k] : [170, 236, 206, 128][k], larg = [8.5, 14, 12, 7][k] * (.45 + escala * .55), n = ruido(rg), faz = f => {
            const ida = [], volta = [];
            for (let i = 0; i <= 90; i++) {
                const t = i / 90, x = x0 - L * .5 * t - L * .16 * t * t + 2.4 * n(t * 26 + 90), y = y0 + L * t, e = f * larg * Math.pow(1 - t, .55) * (.72 + .5 * n(t * 15) + .28 * n(t * 48 + 9));
                ida.push([x - Math.abs(e), y]); volta.unshift([x + Math.abs(e) * (.8 + .5 * n(t * 21 + 40)), y + 1]);
            }
            return [...ida, ...volta];
        };
        todas.push({ corte: faz(1), largo: faz(1.7), grad: [x0, 0, x0 - L * .66, L] });
    }
    return todas;
}

const caminho = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };
/** Folha de desenho do tamanho pedido, que começa em `x` do cartão. No processador: a placa de vídeo fica livre para a ficha. */
function tela(w, h, q, x = 0) {
    const ctx = new OffscreenCanvas(Math.max(1, w * q), Math.max(1, h * q)).getContext('2d', { willReadFrequently: true });
    ctx.scale(q, q); ctx.translate(-x, 0); ctx.lineJoin = ctx.lineCap = 'round';
    return ctx;
}

/** Devolve as imagens prontas: a folha e, no cartão aberto, as duas telas da metade rasgada, com anéis alternados. */
export function pintarTinta({ nome, w, h, q, cx, cy, miolo, aberta, borda, tinta, rubro, corte: corteCor }) {
    const linhas = aneis({ cx, cy, miolo, alcance: aberta ? Math.max(330, Math.min(w, 620) * .74) : 190, rnd: sorte(nome), caos: aberta ? 1 : 0, costura: aberta ? cx : null });
    const ctx = tela(w, h, q);
    const riscar = (ctx, quais) => {
        const g = ctx.createLinearGradient(cx - 6, 0, cx + 26, 0);
        g.addColorStop(0, tinta); g.addColorStop(1, aberta ? rubro : tinta);
        ctx.strokeStyle = g;
        for (const { pts, largura, r } of quais) {
            ctx.globalAlpha = aberta ? Math.max(.09, .92 - Math.max(0, r - 74) / 120) : Math.max(.07, .8 - r / 95);
            ctx.lineWidth = largura;
            ctx.beginPath();
            for (let i = 0; i < pts.length; i += 2) i ? ctx.lineTo(pts[i], pts[i + 1]) : ctx.moveTo(pts[i], pts[i + 1]);
            ctx.stroke();
        }
    };
    ctx.save();
    if (aberta) { ctx.beginPath(); ctx.rect(0, 0, cx, h); ctx.clip(); }
    riscar(ctx, linhas);
    ctx.restore();
    const caos = aberta ? [0, 1].map(k => { const c = tela(w - cx, h, q, cx); riscar(c, linhas.filter((_, i) => i % 2 === k)); return c; }) : [];
    for (const { corte, largo, grad } of aberta ? garras(nome, w) : []) {
        // carne levantada em volta, depois o corte fundo
        ctx.save(); ctx.filter = 'blur(4px)'; ctx.globalAlpha = .7; ctx.fillStyle = corteCor; caminho(ctx, largo); ctx.fill(); ctx.restore();
        ctx.save(); ctx.translate(2.4, 1.6); ctx.globalAlpha = .6; ctx.fillStyle = rubro; caminho(ctx, corte); ctx.fill(); ctx.restore();
        const c = ctx.createLinearGradient(...grad); c.addColorStop(0, '#040202'); c.addColorStop(1, corteCor);
        ctx.fillStyle = c; caminho(ctx, corte); ctx.fill();
    }
    // beirada da pele: escura por dentro, um fio claro na quina
    ctx.save(); caminho(ctx, borda); ctx.clip();
    for (const [l, alfa] of [[34, .2], [18, .26], [8, .4]]) { ctx.lineWidth = l; ctx.strokeStyle = `rgb(8 2 2 / ${alfa})`; caminho(ctx, borda); ctx.stroke(); }
    ctx.lineWidth = 1.4; ctx.globalAlpha = .28; ctx.strokeStyle = tinta; caminho(ctx, borda); ctx.stroke();
    ctx.restore();
    return [ctx, ...caos].map(c => c.canvas.transferToImageBitmap());
}
