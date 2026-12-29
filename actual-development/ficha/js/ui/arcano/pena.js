// Pena virtual sobre canvas: todo traço treme, engrossa conforme a direção e nunca fecha perfeito.

// Nomes de tinta, não cores: a cor de cada uma chega em criarPena e vem do tema.
export const TINTA = 'tinta', SEPIA = 'sepia', RUBRO = 'rubro', GRAFITE = 'grafite';
export const RUNA = 'KHScala', MIUDA = 'Meddon', AGUDA = '"Mrs Saint Delafield"', GOTICA = '"Jim Nightshade"', TITULO = 'Kings', FRAKTUR = 'UnifrakturMaguntia';

const VOLTA = Math.PI * 2;
export const grau = g => g * Math.PI / 180;

/** Sorteio com semente: o mesmo desenho sai igual em toda montagem da página. */
export function sorte(semente) {
    let a = semente * 7919 >>> 0;
    return () => {
        a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

/** cores: { tinta, sepia, rubro, grafite }, em qualquer formato do CSS. */
export function criarPena(ctx, semente, cores) {
    const rnd = sorte(semente);
    const entre = (a, b) => a + (b - a) * rnd();

    /** Traço de largura variável por uma lista de pontos. bico = ângulo da pena; treme = desvio da mão; afina = 1 termina em ponta de espinho. */
    function traco(pts, { w = 1.2, a = .85, cor = TINTA, treme = .6, bico = .75, ponta = 5, afina = 0 } = {}) {
        const n = pts.length;
        if (n < 2) return;
        const s = [0];
        for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        const fim = s[n - 1], [f1, f2, f3] = [entre(.008, .02), entre(.05, .09), entre(.02, .045)], [p1, p2, p3] = [entre(0, 9), entre(0, 9), entre(0, 9)];
        const ida = [], volta = [];
        for (let i = 0; i < n; i++) {
            const A = pts[Math.max(0, i - 1)], B = pts[Math.min(n - 1, i + 1)];
            let dx = B[0] - A[0], dy = B[1] - A[1];
            const l = Math.hypot(dx, dy) || 1;
            dx /= l; dy /= l;
            const t = treme * (Math.sin(s[i] * f1 + p1) + .4 * Math.sin(s[i] * f2 + p2));
            const chega = Math.min(1, .3 + Math.min(s[i], fim - s[i]) / ponta);
            const m = w * .5 * (afina ? 1 - afina * s[i] / fim : chega) * (.52 + .72 * Math.abs(dy * Math.cos(bico) - dx * Math.sin(bico))) * (1 + .25 * Math.sin(s[i] * f3 + p3) + .3 * (rnd() - .5));
            ida.push([pts[i][0] - dy * (t + m), pts[i][1] + dx * (t + m)]);
            volta.push([pts[i][0] - dy * (t - m), pts[i][1] + dx * (t - m)]);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = cores[cor];
        ctx.beginPath();
        ida.concat(volta.reverse()).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.fill();
    }

    /** Reta à mão: leve barriga e sobra nas pontas (passa). */
    function reta(x0, y0, x1, y1, { passa = 0, ...o } = {}) {
        const l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l;
        const e0 = passa * entre(.2, 1), e1 = passa * entre(.2, 1), barriga = entre(-1, 1) * Math.min(1.6, l * .006);
        const n = Math.max(2, Math.ceil(l / 7));
        traco(Array.from({ length: n + 1 }, (_, i) => {
            const t = i / n, d = -e0 + (l + e0 + e1) * t, b = barriga * Math.sin(Math.PI * t);
            return [x0 + ux * d - uy * b, y0 + uy * d + ux * b];
        }), o);
    }

    function arco(x, y, r, a0, a1, { abre = 0, ...o } = {}) {
        const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * Math.max(r / 5, 3)));
        traco(Array.from({ length: n + 1 }, (_, i) => {
            const t = i / n, g = a0 + (a1 - a0) * t, q = r + abre * (.5 - t);
            return [x + Math.cos(g) * q, y + Math.sin(g) * q];
        }), o);
    }

    /** Círculo que passa um pouco do começo, como compasso ruim. */
    function circulo(x, y, r, o = {}) {
        const de = entre(0, VOLTA);
        arco(x, y, r, de, de + VOLTA + entre(.05, .22), { abre: Math.min(2.2, r * .02) * entre(-1, 1), ...o });
    }

    function tracejado(x, y, r, { passo = 9, cheio = .55, ...o } = {}) {
        const n = Math.max(6, Math.round(VOLTA * r / passo));
        for (let i = 0; i < n; i++) arco(x, y, r, i * VOLTA / n, (i + cheio * entre(.7, 1.2)) * VOLTA / n, o);
    }

    /** Círculo ondulado: "desenhos na água utilizando-se de ondas". */
    function onda(x, y, r, { alt = 3, n = 24, fase = 0, ...o } = {}) {
        const m = Math.ceil(VOLTA * r / 3.5);
        traco(Array.from({ length: m + 1 }, (_, i) => {
            const g = i / m * VOLTA, q = r + alt * Math.sin(g * n + fase);
            return [x + Math.cos(g) * q, y + Math.sin(g) * q];
        }), { ponta: 1, ...o });
    }

    /** Riscos radiais entre r0 e r1; a cada `forte`, um risco mais comprido. */
    function riscos(x, y, r0, r1, n, { forte = 0, mais = 0, de = -Math.PI / 2, volta = VOLTA, ...o } = {}) {
        for (let i = 0; i < n; i++) {
            const g = de + i * volta / n, r = r1 + (forte && i % forte === 0 ? mais : 0);
            reta(x + Math.cos(g) * r0, y + Math.sin(g) * r0, x + Math.cos(g) * r, y + Math.sin(g) * r, { treme: .2, ponta: 2, ...o });
        }
    }

    const vertices = (x, y, r, n, giro = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [x + Math.cos(giro + i * VOLTA / n) * r, y + Math.sin(giro + i * VOLTA / n) * r]);

    /** Polígono ou estrela {n/salto}: cada lado é um risco próprio, que passa um pouco da quina. */
    function estrela(x, y, r, n, salto = 1, { giro = -Math.PI / 2, ...o } = {}) {
        const v = vertices(x, y, r, n, giro);
        v.forEach((p, i) => reta(...p, ...v[(i + salto) % n], { passa: Math.min(4, r * .05), ...o }));
        return v;
    }

    /** Hachura dentro de um caminho (lista de anéis de pontos; dois anéis fazem uma faixa). */
    function hachura(aneis, { ang = .8, passo = 4, ...o } = {}) {
        const pts = aneis.flat(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, d = Math.hypot(Math.max(...xs) - cx, Math.max(...ys) - cy);
        const [c, s] = [Math.cos(ang), Math.sin(ang)];
        ctx.save();
        ctx.beginPath();
        for (const a of aneis) { a.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); }
        ctx.clip('evenodd');
        for (let t = -d; t < d; t += passo * entre(.75, 1.25)) reta(cx - s * t - c * d, cy + c * t - s * d, cx - s * t + c * d, cy + c * t + s * d, { w: .8, a: .6, treme: .5, ponta: 1, ...o });
        ctx.restore();
    }

    /** Curva suave (Catmull-Rom) pelos pontos dados. */
    function curva(pts, o) {
        const saida = [];
        for (let i = 0; i < pts.length - 1; i++) {
            const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
            const m = Math.max(3, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
            for (let k = 0; k < m; k++) {
                const t = k / m, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
                saida.push([f(0), f(1)]);
            }
        }
        traco([...saida, pts[pts.length - 1]], o);
    }

    function espiral(x, y, r, voltas = 2.5, { giro = 0, sentido = 1, ...o } = {}) {
        const n = Math.ceil(voltas * 22);
        traco(Array.from({ length: n + 1 }, (_, i) => {
            const t = i / n, g = giro + sentido * t * voltas * VOLTA, q = r * Math.pow(t, .85);
            return [x + Math.cos(g) * q, y + Math.sin(g) * q];
        }), o);
    }

    /** Pingo de tinta: contorno irregular e, se `respingos`, gotas em volta. */
    function pingo(x, y, r, { cor = TINTA, a = .85, respingos = 0 } = {}) {
        const n = Math.max(7, Math.ceil(r * 1.6)), [p, q] = [entre(0, 9), entre(0, 9)];
        ctx.globalAlpha = a;
        ctx.fillStyle = cores[cor];
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
            const g = i / n * VOLTA, d = r * (1 + .13 * Math.sin(g * 3 + p) + .09 * Math.sin(g * 5 + q));
            i ? ctx.lineTo(x + Math.cos(g) * d, y + Math.sin(g) * d) : ctx.moveTo(x + Math.cos(g) * d, y + Math.sin(g) * d);
        }
        ctx.fill();
        for (let i = 0; i < respingos; i++) {
            const g = entre(0, VOLTA), d = r * (1.2 + 3.2 * rnd() ** 1.6);
            pingo(x + Math.cos(g) * d, y + Math.sin(g) * d, Math.max(.5, r * .3 * rnd() ** 2), { cor, a: a * entre(.6, 1) });
        }
    }

    function escreve(texto, x, y, { fonte, cor = TINTA, a = .85, ang = 0, alinha = 'left' } = {}) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang + entre(-.008, .008));
        ctx.font = fonte;
        ctx.textAlign = alinha;
        ctx.globalAlpha = a;
        ctx.fillStyle = cores[cor];
        ctx.fillText(texto, 0, 0);
        ctx.restore();
    }

    /** Texto em arco. Com `cheio`, repete palavra por palavra e ajusta o espaço para fechar o trecho todo. */
    function roda(texto, x, y, r, { fonte, cor = TINTA, a = .85, de = -Math.PI / 2, volta = VOLTA, dentro = false, cheio = true, treme = .03 } = {}) {
        ctx.save();
        ctx.font = fonte;
        ctx.fillStyle = cores[cor];
        ctx.textAlign = 'center';
        const mede = s => [...s].reduce((l, c) => l + ctx.measureText(c).width, 0), cabe = r * volta, s = dentro ? -1 : 1;
        let frase = texto, k = 1;
        if (cheio) {
            const palavras = texto.split(/(?<= )/);
            frase = '';
            for (let i = 0; !frase || mede(frase + palavras[i % palavras.length]) < cabe * 1.03; i++) frase += palavras[i % palavras.length];
            k = cabe / mede(frase);
        }
        let g = de;
        for (const c of frase) {
            const d = ctx.measureText(c).width * k / r;
            g += s * d / 2;
            if (c !== ' ') {
                ctx.save();
                ctx.translate(x + Math.cos(g) * r, y + Math.sin(g) * r);
                ctx.rotate(g + s * Math.PI / 2 + entre(-treme, treme));
                ctx.globalAlpha = a * entre(.72, 1);
                ctx.fillText(c, 0, entre(-.4, .4));
                ctx.restore();
            }
            g += s * d / 2;
        }
        ctx.restore();
    }

    /** Apaga um disco, para o que vem por cima não se misturar com as linhas de baixo. */
    function raspa(x, y, r) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        pingo(x, y, r, { a: .96 });
        ctx.restore();
    }

    function seta(pts, o = {}) {
        curva(pts, o);
        const [x, y] = pts[pts.length - 1], [q, z] = pts[pts.length - 2], g = Math.atan2(y - z, x - q), t = o.t || 7;
        for (const d of [2.6, -2.6]) reta(x, y, x + Math.cos(g + d) * t, y + Math.sin(g + d) * t, { ...o, ponta: 2 });
    }

    return { ctx, cores, rnd, entre, traco, reta, arco, circulo, tracejado, onda, riscos, vertices, estrela, hachura, curva, espiral, pingo, escreve, roda, raspa, seta };
}
