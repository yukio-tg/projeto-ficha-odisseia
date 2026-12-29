// Monta a página do diário: escolhe as peças que cabem na folha e escreve em todo o resto.
// O desenho não tem cor própria: papel, tinta e destaque são o background-color, o color e o outline-color do elemento.
// Quem desenha é o processo em segundo plano (pagina-worker.js): leva até 1 s, e a ficha não pode parar para isso.
import { TINTA, SEPIA, RUBRO, GRAFITE, RUNA, MIUDA, AGUDA, GOTICA, TITULO, FRAKTUR, criarPena, sorte, grau } from './pena.js';
import * as desenhos from './desenhos.js';
import { ENTRADAS, CONTAS, MARGENS, RESMUNGO, RECADOS, RECADOS_SELO, LEGENDAS, ROTULOS } from './diario.js';
import { corLegivel, luminanciaRGB, rgbToHex } from '../../../../js/theme-palette.js';

/* ── O que cabe na folha (sem DOM, testado em pagina.test.mjs) ── */

const LEGENDA = 18; // altura da legenda, já somada às gravuras abaixo
/* [nome, largura, altura, lado x, distância x, lado y, distância y]. Lado: -1 começo da folha, 0 meio, 1 fim.
   A ordem é a prioridade. Nome repetido é outra versão da mesma peça: vale a primeira que couber. */
const PECAS = [
    ['alado', 640, 298, 1, 40, -1, 18], ['alado', 470, 224, 1, 30, -1, 14], ['alado', 330, 163, 1, 24, -1, 12],
    ['veias', 318, 451, 0, 0, 0, 40], ['veias', 250, 358, 0, 0, 0, 58], ['veias', 200, 290, 1, 40, -1, 190],
    ['cerebro', 210, 258, -1, 44, 1, 16], ['cerebro', 170, 212, -1, 44, 1, 14],
    ['titulo', 340, 120, 0, 0, -1, 20],
    ['vasos', 170, 284, -1, 272, 1, 14], ['vasos', 130, 221, -1, 236, 1, 14],
    ['cetro', 66, 380, 0, -240, 1, 10], ['cetro', 66, 380, 1, 8, -1, 24],
    ['torax', 190, 292, -1, 460, 1, 12],
    ['passos', 380, 104, 0, 0, -1, 158], ['passos', 380, 104, 0, 0, 1, 14],
    ['tabela', 206, 214, 0, -57, 1, 20],
    ['areas', 300, 96, 0, 206, 1, 18], ['areas', 300, 96, 0, 0, 1, 18],
    ['armilar', 170, 214, 0, -105, -1, 20], ['armilar', 170, 214, 0, 300, 0, -40],
    ['mao', 200, 218, -1, 40, 1, 300], ['mao', 110, 128, -1, 10, 1, 12],
    ['azoth', 290, 295, 0, -345, -1, 24],
    ['deusas', 394, 394, 0, 395, -1, 34],
    ['rebis', 220, 303, 1, 44, -1, 336],
    ['solelua', 215, 296, 1, 290, -1, 336],
    ['dragao', 280, 269, -1, 1000, 0, 40],
    ['atlas', 230, 266, -1, 345, 1, 330],
    ['esqueleto', 290, 457, 0, -470, 1, 20],
    ['alcances', 250, 150, 0, 340, 1, 130],
    ['solidos', 330, 88, 0, 0, -1, 290],
    ['luas', 250, 46, 0, 0, -1, 400],
];
const CONTORNADOS = ['titulo', 'armilar', 'cetro', 'alcances']; // diagramas soltos: a escrita abraça a forma, não a caixa
const COLUNA = 312;

/** Dois selos, um em cada canto oposto. Na folha maior o selo ganha anéis (NIVEIS); ele nunca estica. */
function doisSelos(W, H) {
    const x = R => Math.min(R + 40, W * .28), vao = R => W - 2 * x(R), niveis = [...desenhos.NIVEIS].reverse();
    const R = niveis.find(r => r <= .335 * H && r <= .45 * W && Math.hypot(vao(r), H - 2 * r - 90) >= 2.95 * r) || niveis.at(-1);
    // folha pequena demais: os dois saem pela borda até não se tocarem
    const y = Math.min(R + 45, (H - Math.sqrt(Math.max(0, (2 * R + 14) ** 2 - vao(R) ** 2))) / 2);
    return [{ nome: 'arcano', x: x(R), y, R }, { nome: 'alma', x: W - x(R), y: H - y, R }];
}

/** As colunas se prendem às bordas e a folha cresce pelo meio: o que já está escrito não muda de lugar. */
function colunas(W) {
    const margem = W < 700 ? 10 : 40, util = W - 2 * margem, n = Math.max(1, Math.floor(util / COLUNA)), sobra = util - n * COLUNA;
    const esq = Math.ceil(n / 2), dir = n - esq;
    const e = i => ({ x: margem + i * COLUNA, fase: i }), d = i => ({ x: W - margem - i * COLUNA, fase: i && 50 + i });
    const saida = [];
    for (let i = 0; i < esq; i++) saida.push({ lado: 0, i, de: e(i), ate: e(i + 1) });
    for (let i = 0; i < dir; i++) saida.push({ lado: 1, i, de: d(i + 1), ate: d(i) });
    if (sobra > 190) saida.push({ lado: esq > dir ? 1 : 0, i: Math.min(esq, dir), de: e(esq), ate: d(dir) });
    else saida[esq - 1].ate = d(dir);
    return saida;
}

export function compor(W, H) {
    const selos = doisSelos(W, H), pecas = [];
    const lugar = (lado, dist, tam, total) => Math.round(lado < 0 ? dist : lado ? total - dist - tam : (total - tam) / 2 + dist);
    const limita = (v, a, b) => Math.max(a, Math.min(b, v));
    for (const [nome, l, a, ladoX, dx, ladoY, dy] of PECAS) {
        const x = lugar(ladoX, dx, l, W), y = lugar(ladoY, dy, a, H);
        const cabe = x >= 8 && y >= 8 && x + l <= W - 8 && y + a <= H - 8
            && selos.every(s => Math.hypot(s.x - limita(s.x, x, x + l), s.y - limita(s.y, y, y + a)) >= s.R + 6)
            && !pecas.some(p => p.nome === nome || (x < p.x + p.l + 8 && p.x < x + l + 8 && y < p.y + p.a + 8 && p.y < y + a + 8));
        if (cabe) pecas.push({ nome, x, y, l, a });
    }
    return { selos, pecas, colunas: colunas(W) };
}

/* ── Mapa do que já está ocupado: é ele que faz a escrita contornar os desenhos ── */

const C = 4; // lado da célula, em px

function criarMapa(W, H) {
    const nx = Math.ceil(W / C), ny = Math.ceil(H / C), m = new Uint8Array(nx * ny);
    const lim = (v, n) => Math.max(0, Math.min(n, v));
    // na vertical arredonda para o mais perto: com piso e teto, uma linha de texto invadiria a seguinte
    function caixa(x, y, l, a) {
        const i0 = lim(Math.floor(x / C), nx), i1 = lim(Math.ceil((x + l) / C), nx), j1 = lim(Math.round((y + a) / C), ny);
        for (let j = lim(Math.round(y / C), ny); j < j1; j++) m.fill(1, j * nx + i0, j * nx + i1);
    }
    function disco(x, y, r) {
        for (let d = -r; d < r; d += C) { const meia = Math.sqrt(r * r - d * d); caixa(x - meia, y + d, meia * 2, C); }
    }
    function silhueta(s, x, y) {
        s.m.forEach((cheia, k) => cheia && caixa(x + k % s.nx * C, y + Math.floor(k / s.nx) * C, C, C));
    }
    /** Trechos livres com pelo menos `min` px entre x0 e x1, na faixa de y0 a y1. */
    function vaos(x0, x1, y0, y1, min) {
        const j0 = lim(Math.round(y0 / C), ny), j1 = lim(Math.round(y1 / C), ny), fim = lim(Math.floor(x1 / C), nx), livres = [];
        let de = -1;
        for (let i = lim(Math.ceil(x0 / C), nx); i <= fim; i++) {
            let livre = i < fim;
            for (let j = j0; livre && j < j1; j++) livre = !m[j * nx + i];
            if (livre && de < 0) de = i;
            if (!livre && de >= 0) { if ((i - de) * C >= min) livres.push([de * C, i * C]); de = -1; }
        }
        return livres;
    }
    const livre = (x, y, l, a) => x > 4 && y > 4 && x + l < W - 4 && y + a < H - 4 && vaos(x, x + l, y, y + a, l - 2 * C).length > 0;
    return { caixa, disco, silhueta, vaos, livre };
}

/* ── Escrita ── */

const MAOS = {
    miuda: { fonte: `12px ${MIUDA}`, passo: 16, sobe: 10, desce: 5, vao: 5, min: 40 },
    gotica: { fonte: `17.5px ${GOTICA}`, passo: 17, sobe: 12, desce: 4, vao: 4.5, min: 40 },
    aguda: { fonte: `28px ${AGUDA}`, passo: 18, sobe: 12, desce: 5, vao: 6, min: 50 },
    titulo: { fonte: `21px ${TITULO}`, passo: 23, sobe: 15, desce: 7, vao: 6 },
    tituloMenor: { fonte: `17px ${TITULO}`, passo: 19, sobe: 12, desce: 5, vao: 5 },
};
const REVEZA = ['miuda', 'miuda', 'gotica', 'miuda', 'aguda'];

/** Separa o texto em palavras com a marca de cada uma (ver diario.js). A pontuação fica dentro da marca. */
const palavras = texto => texto.replace(/([*~}\]])([.,;:!?]+)/g, '$2$1').split(/(\*[^*]+\*|~[^~]+~|\{[^}]+\}|\[[^\]]+\])/).filter(Boolean).flatMap(t => {
    const marca = '*~{['.includes(t[0]) ? t[0] : '';
    return (marca ? t.slice(1, -1) : t).split(/\s+/).filter(Boolean).map(q => ({ t: q, marca }));
});
const DIARIO = ENTRADAS.map(([dia, assunto, texto], i) => ({ titulo: palavras(`{${dia}.} ${assunto}`), corpo: palavras(texto), mao: MAOS[REVEZA[i % 5]] }));

const larguras = new Map();
let regua;
function largura(texto, fonte) {
    const chave = fonte + texto;
    if (!larguras.has(chave)) {
        regua ||= new OffscreenCanvas(1, 1).getContext('2d');
        regua.font = fonte;
        larguras.set(chave, regua.measureText(texto).width);
    }
    return larguras.get(chave);
}

/** Maior começo da palavra que cabe em `l`, cortado antes de uma sílaba simples. */
function pedaco(palavra, l, fonte) {
    let melhor = '';
    for (const { index } of palavra.matchAll(/[aeiouáéíóúâêôãõ](?=[bcdfgjlmnpqrstvxz][aeiouáéíóúâêôãõ])/g)) {
        const p = palavra.slice(0, index + 1);
        if (index > 1 && palavra.length - p.length > 2 && largura(p + '-', fonte) <= l) melhor = p;
    }
    return melhor;
}

/** Primeira altura a partir de `y`, até `passos` células abaixo, em que `serve`. */
const desce = (y, passos, serve) => Array.from({ length: passos }, (_, i) => y + i * C).find(serve);

const borda = ({ x, fase }, y) => fase ? x + 9 * Math.sin(y / 83 + fase) + 5 * Math.sin(y / 31 + fase * 2) : x;

/** Escreve uma coluna inteira de anotações, contornando o que já está no mapa. */
function escreveColuna(ctx, col, H, mapa, cores) {
    const lista = DIARIO.filter((_, i) => i % 2 === col.lado), vaos = (y, sobe, desce, min) => mapa.vaos(borda(col.de, y) + 7, borda(col.ate, y) - 7, y - sobe, y + desce, min);
    let carga = 1; // tinta que resta na pena: clareia a cada palavra e volta cheia quando molha

    function corre(p, fila, mao, y, cor) {
        let i = 0;
        while (i < fila.length && y < H - 12) {
            const livres = vaos(y, mao.sobe, mao.desce, mao.min);
            for (const [a, b] of livres) {
                const linha = [];
                let x = a;
                for (; i < fila.length; i++) {
                    const q = fila[i], l = largura(q.t, mao.fonte);
                    if (x + l > b) {
                        const parte = pedaco(q.t, b - x, mao.fonte);
                        if (parte) { linha.push({ ...q, t: parte + '-', x, l: largura(parte + '-', mao.fonte) }); fila[i] = { ...q, t: q.t.slice(parte.length) }; }
                        break;
                    }
                    linha.push({ ...q, x, l });
                    x += l + mao.vao;
                }
                if (!linha.length) continue;
                const ultima = linha.at(-1), folga = i < fila.length ? Math.min(5, (b - ultima.x - ultima.l) / Math.max(1, linha.length - 1)) : 0;
                linha.forEach((q, k) => { q.x += folga * k; q.y = y + p.entre(-.7, .7); });
                ctx.font = mao.fonte;
                for (const q of linha) {
                    ctx.fillStyle = cores[q.marca === '{' ? RUBRO : cor];
                    ctx.globalAlpha = .58 + .38 * carga;
                    ctx.fillText(q.t, q.x, q.y);
                    if ((carga -= p.entre(.03, .08)) < 0) carga = 1;
                }
                enfeita(p, linha, y);
                mapa.caixa(a, y - mao.sobe, ultima.x + ultima.l - a + 3, mao.sobe + mao.desce);
            }
            y += livres.length ? mao.passo : C;
        }
        return y;
    }

    let y = 30 + 7 * Math.sin(col.i * 5 + col.lado);
    // de 7 em 7, até cinco colunas por lado caminham pelas 33 anotações sem repetir o começo de outra
    for (let k = col.i * 7; y < H - 36; k++) {
        const { titulo, corpo, mao } = lista[k % lista.length], p = criarPena(ctx, k * 2 + col.lado + 11, cores), fila = [...corpo];
        // o título nunca se parte: procura logo abaixo um vão em que caiba, diminui e, no aperto, fica só o dia
        for (const [m, t] of [[MAOS.titulo, titulo], [MAOS.tituloMenor, titulo], [MAOS.titulo, titulo.slice(0, 2)]]) {
            const min = t.reduce((l, q) => l + largura(q.t, m.fonte) + m.vao, 0), onde = desce(y, 16, v => vaos(v, m.sobe, m.desce, min).length);
            if (!onde) continue;
            y = corre(p, [...t], { ...m, min }, onde, TINTA);
            break;
        }
        // capitular em vermelho, ocupando duas linhas, só onde o texto de fato começa
        const duas = v => vaos(v, 8, 21, 96)[0], cabe = desce(y, 7, v => duas(v)?.[0] - vaos(v, mao.sobe, mao.desce, mao.min)[0]?.[0] < 3 * C);
        if (cabe && cabe < H - 40) {
            const letra = fila[0].t[0], fonte = `44px ${FRAKTUR}`, vao = duas(y = cabe);
            p.escreve(letra, vao[0], y + 16, { fonte, cor: RUBRO, a: .9 });
            mapa.caixa(vao[0], y - 13, largura(letra, fonte) + 5, 33);
            fila[0] = { ...fila[0], t: fila[0].t.slice(1) };
        }
        y = corre(p, fila, mao, y, TINTA) + p.entre(2, 9);
        if (k % 3 === 1 && y < H - 50) {
            const conta = CONTAS[k % CONTAS.length], fonte = `34px ${AGUDA}`, l = largura(conta, fonte), lugar = vaos(y + 14, 24, 14, l + 16)[0];
            if (lugar) {
                const x = (lugar[0] + lugar[1] - l) / 2;
                p.escreve(conta, x, y + 16, { fonte });
                for (const d of [24, 27]) p.reta(x - 4, y + d, x + l + 4, y + d - 1, { cor: RUBRO, w: 1 });
                mapa.caixa(x - 6, y - 10, l + 12, 40);
                y += 46;
            }
        }
    }
}

function enfeita(p, linha, y) {
    for (let i = 0; i < linha.length; i++) {
        const { marca, x } = linha[i];
        if (!marca || marca === '{') continue;
        const inicio = i;
        while (linha[i + 1]?.marca === marca) i++;
        const fim = linha[i].x + linha[i].l;
        if (marca === '*') p.reta(x, y + 4, fim, y + 3, { w: 1, a: .75 });
        if (marca === '~') { p.reta(x - 2, y - 3, fim + 2, y - 5, { w: 1.5 }); p.reta(x, y - 6, fim, y - 2, { w: 1 }); }
        if (marca === '[') desenhos.elipse(p, (x + fim) / 2, y - 4, (fim - x) / 2 + 8, 12 + (i - inicio), -.03, { cor: RUBRO, w: 1.2 });
    }
}

/* ── Desenho ── */

function lona(l, a, escala, opcoes) {
    const tela = new OffscreenCanvas(Math.ceil(l * escala), Math.ceil(a * escala)), ctx = tela.getContext('2d', opcoes);
    ctx.scale(escala, escala);
    return { tela, ctx, l, a };
}

/** Faz o contexto lembrar cada palavra escrita nele, para o brilho reescrever só as letras. Devolve a lista. */
function anotaLetras(ctx) {
    const letras = [];
    ctx.fillText = (t, x, y) => {
        letras.push({ t, x, y, fonte: ctx.font, alinha: ctx.textAlign, cor: ctx.fillStyle, m: ctx.getTransform() });
        OffscreenCanvasRenderingContext2D.prototype.fillText.call(ctx, t, x, y);
    };
    return letras;
}

/** Imagem pintada inteira de uma cor só; a transparência dela vira o traço. */
function tingida(img, l, a, cor, escala) {
    const t = lona(l, a, escala);
    t.ctx.drawImage(img, 0, 0, l, a);
    t.ctx.globalCompositeOperation = 'source-in';
    t.ctx.fillStyle = cor;
    t.ctx.fillRect(0, 0, l, a);
    return t;
}

const LEITURA = { willReadFrequently: true }; // sem isso o navegador para tudo para buscar os pixels na placa de vídeo
const silhuetas = new Map(); // não dependem da cor: valem para sempre

/** Células que a figura ocupa, com 2 de folga em volta. */
function silhuetaDe(chave, img, l, a) {
    if (silhuetas.has(chave)) return silhuetas.get(chave);
    const nx = Math.ceil(l / C) + 4, ny = Math.ceil(a / C) + 4, { ctx } = lona(nx, ny, 1, LEITURA), m = new Uint8Array(nx * ny);
    ctx.drawImage(img, 2, 2, nx - 4, ny - 4);
    const px = ctx.getImageData(0, 0, nx, ny).data;
    for (let j = 2; j < ny - 2; j++) for (let i = 2; i < nx - 2; i++) {
        if (px[(j * nx + i) * 4 + 3] > 22) for (let d = -2; d <= 2; d++) m.fill(1, (j + d) * nx + i - 2, (j + d) * nx + i + 3);
    }
    silhuetas.set(chave, { nx, m });
    return silhuetas.get(chave);
}

/** Ladrilho que falha a tinta: grão do papel e trechos onde a pena secou. */
function criarGrao(ctx) {
    const T = 256, t = lona(T, T, 1), px = t.ctx.createImageData(T, T), rnd = sorte(9), v = Math.PI * 2 / T;
    for (let k = 0; k < T * T; k++) {
        const x = k % T, y = Math.floor(k / T), seca = Math.sin(x * v * 3 + 2 * Math.sin(y * v * 2)) * Math.sin(y * v * 4 + 1.5 * Math.sin(x * v));
        px.data[k * 4 + 3] = 255 * Math.min(.85, rnd() ** 3 * .6 + Math.max(0, seca) * .2);
    }
    t.ctx.putImageData(px, 0, 0);
    return ctx.createPattern(t.tela, 'repeat');
}

/** Peças já desenhadas, guardadas para não refazer a cada mudança de tamanho. */
function criarAcervo(imagens, cores, escala) {
    const guardadas = new Map(), sobra = 16;
    const guarda = (chave, faz) => guardadas.get(chave) || guardadas.set(chave, faz()).get(chave);
    const selo = (chave, R, desenha) => guarda(chave, () => {
        const m = R * 1.1 + 22, t = lona(m * 2, m * 2, escala);
        const letras = anotaLetras(t.ctx);
        t.ctx.translate(m, m);
        desenha(criarPena(t.ctx, 7, cores));
        return { ...t, letras, dx: -m, dy: -m, silhueta: silhuetaDe(chave, t.tela, t.l, t.a) };
    });
    const emblema = (nome, l, a) => tingida(imagens.get(nome), l, a, cores.tinta, escala * 2).tela;
    return {
        arcano: R => selo('arcano' + R, R, p => desenhos.seloArcano(p, R, emblema('arcanista.svg', 84, 84))),
        alma: R => selo('alma' + R, R, p => desenhos.seloAlma(p, R, emblema('arcano/ossos.webp', 70, 136))),
        deusas: R => selo('deusas' + R, R, p => desenhos.seloDeusas(p, R)),
        diagrama: ({ nome, l, a }) => guarda(nome, () => {
            const t = lona(l + sobra * 2, a + sobra * 2, escala);
            const letras = anotaLetras(t.ctx);
            t.ctx.translate(sobra, sobra);
            desenhos[nome](criarPena(t.ctx, l + a, cores));
            return { ...t, letras, dx: -sobra, dy: -sobra, silhueta: CONTORNADOS.includes(nome) && silhuetaDe(nome, t.tela, t.l, t.a) };
        }),
        gravura: ({ nome, l, a }) => guarda(nome + l, () => {
            const img = imagens.get(`arcano/${nome}.webp`);
            return { ...tingida(img, l, a - LEGENDA, cores.tinta, escala), dx: 0, dy: 0, silhueta: silhuetaDe(nome + l, img, l, a - LEGENDA) };
        }),
    };
}

/** Desenha a página e devolve as letras dela (todas, menos as do verso da folha). */
function desenhaFolha(ctx, W, H, plano, acervo, cores, grao) {
    const mapa = criarMapa(W, H), p = criarPena(ctx, 3, cores), [esq, dir] = plano.selos;
    const cola = (t, x, y, a = 1) => {
        ctx.globalAlpha = a;
        ctx.drawImage(t.tela, x + t.dx, y + t.dy, t.l, t.a);
        const { a: escala } = ctx.getTransform(), lugar = new DOMMatrix().translate((x + t.dx) * escala, (y + t.dy) * escala);
        for (const q of t.letras || []) letras.push({ ...q, m: lugar.multiply(q.m) });
    };

    // o verso da folha, espelhado, atravessando o papel
    const frase = ENTRADAS.map(e => e[2].replace(/[*~{}[\]]/g, '')).join(' ');
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-.06);
    ctx.scale(-1, 1);
    ctx.font = `44px ${AGUDA}`;
    ctx.fillStyle = cores.tinta;
    ctx.globalAlpha = .15;
    for (let y = -H * .62, i = 0; y < H * .62; y += 34, i++) ctx.fillText(frase.slice(i * 157 % 9000).slice(0, W / 7), -W * .6, y);
    ctx.restore();
    const letras = anotaLetras(ctx);

    // a mesma Mana, dois caminhos: régua a lápis de um selo ao outro
    const lapis = { cor: GRAFITE, w: .8, a: .5 }, g = Math.atan2(dir.y - esq.y, dir.x - esq.x), longe = Math.hypot(dir.x - esq.x, dir.y - esq.y);
    for (let t = esq.R + 8; t < longe - dir.R - 8; t += 13) p.reta(esq.x + Math.cos(g) * t, esq.y + Math.sin(g) * t, esq.x + Math.cos(g) * (t + 8), esq.y + Math.sin(g) * (t + 8), lapis);
    for (const s of plano.selos) for (const r of [28, 74]) p.tracejado(s.x, s.y, s.R + r, { ...lapis, a: .3, passo: 11 });

    for (const s of plano.selos) {
        const t = acervo[s.nome](s.R);
        cola(t, s.x, s.y);
        mapa.disco(s.x, s.y, desenhos.miolo(s.R) + 9);
        mapa.silhueta(t.silhueta, s.x + t.dx - 2 * C, s.y + t.dy - 2 * C);
    }

    for (const q of plano.pecas) {
        if (q.nome === 'deusas') { cola(acervo.deusas(q.l / 2), q.x + q.l / 2, q.y + q.l / 2); mapa.disco(q.x + q.l / 2, q.y + q.l / 2, q.l / 2 + 9); continue; }
        if (!(q.nome in LEGENDAS)) {
            const t = acervo.diagrama(q);
            cola(t, q.x, q.y);
            if (t.silhueta) mapa.silhueta(t.silhueta, q.x + t.dx - 2 * C, q.y + t.dy - 2 * C);
            else mapa.caixa(q.x - 6, q.y - 4, q.l + 12, q.a + 8);
            continue;
        }
        const t = acervo.gravura(q), a = q.a - LEGENDA, fonte = `16px ${GOTICA}`, l = largura(LEGENDAS[q.nome], fonte), x = q.x + (q.l - l) / 2;
        cola(t, q.x, q.y, .82);
        mapa.silhueta(t.silhueta, q.x - 2 * C, q.y - 2 * C);
        p.escreve(LEGENDAS[q.nome], x, q.y + q.a - 3, { fonte, cor: RUBRO });
        mapa.caixa(x - 5, q.y + a + 2, l + 10, LEGENDA);
        for (const [texto, rx, ry, ax, ay] of ROTULOS[q.nome] || []) {
            const lx = q.x + rx * q.l, ly = q.y + ry * a, comp = largura(texto, `15px ${GOTICA}`);
            if (!mapa.livre(lx - 2, ly - 11, comp + 4, 14)) continue;
            desenhos.chamada(p, texto, lx, ly, q.x + ax * q.l, q.y + ay * a, { fio: RUBRO });
            mapa.caixa(lx - 6, ly - 13, comp + 12, 19);
        }
    }

    // recados com seta para os selos
    for (const s of plano.selos) for (const [texto, graus] of RECADOS_SELO[s.nome]) {
        const em = (d, r) => [s.x + Math.cos(grau(graus + d)) * r, s.y + Math.sin(grau(graus + d)) * r], [px, py] = em(0, s.R + 42);
        const fonte = `27px ${AGUDA}`, l = largura(texto, fonte), c = Math.cos(grau(graus)), x = c > .3 ? px : c < -.3 ? px - l : px - l / 2;
        if (!mapa.livre(x - 4, py - 16, l + 8, 24)) continue;
        p.escreve(texto, x, py, { fonte, cor: RUBRO });
        p.seta([em(1, s.R + 34), em(5, s.R + 24), em(4, s.R + 4)], { cor: RUBRO, w: 1.1, t: 7 });
        mapa.caixa(x - 5, py - 17, l + 10, 26);
        for (const [d, r] of [[1, 34], [3, 31], [5, 24], [5, 13]]) mapa.caixa(...em(d, s.R + r).map(v => v - 8), 16, 16);
    }

    if (W >= 700) MARGENS.forEach((texto, lado) => { // escrito de lado, com a folha virada
        const fila = texto.split(' '), fonte = MAOS.miuda.fonte, x = lado ? W - 23 : 23;
        ctx.font = fonte;
        ctx.fillStyle = cores.tinta;
        for (let t = 26, i = 0; t < H - 60;) {
            const l = largura(fila[i % fila.length], fonte), y = lado ? t : H - t - l;
            if (!mapa.livre(x - 10, y, 20, l)) { t += 8; continue; }
            ctx.save();
            ctx.translate(x, lado ? y : y + l);
            ctx.rotate(lado ? Math.PI / 2 : -Math.PI / 2);
            ctx.globalAlpha = p.entre(.55, .85);
            ctx.fillText(fila[i++ % fila.length], 0, 4);
            ctx.restore();
            mapa.caixa(x - 10, y, 20, l);
            t += l + 6;
        }
    });

    // tentativas de círculo no meio da escrita, cada uma com seu recado
    for (const col of plano.colunas) for (let i = 0, y = 90 + col.i * 47; y < H - 40; i++, y += 176) {
        const q = criarPena(ctx, col.lado * 500 + col.i * 60 + i + 1, cores), r = q.entre(24, 44), [x0, x1] = [borda(col.de, y) + r + 14, borda(col.ate, y) - r - 14], cy = y + q.entre(0, 60);
        const cx = [x0, x1, (x0 + x1) / 2][Math.floor(q.rnd() * 3)], recado = RECADOS[Math.floor(q.rnd() * RECADOS.length)];
        if (x1 < x0 || !mapa.livre(cx - r - 5, cy - r - 5, r * 2 + 10, r * 2 + 10)) continue;
        ctx.save();
        ctx.translate(cx, cy);
        desenhos.tentativa(q, r);
        ctx.restore();
        mapa.disco(cx, cy, r * 1.17 + 5);
        const fonte = `25px ${AGUDA}`, l = largura(recado, fonte);
        for (const [x, dy] of [[cx + r + 9, 5], [cx - r - 9 - l, 5], [cx - l / 2, r + 24]]) {
            if (!mapa.livre(x - 3, cy + dy - 15, l + 6, 21)) continue;
            q.escreve(recado, x, cy + dy, { fonte, cor: RUBRO, ang: q.entre(-.08, .04) });
            mapa.caixa(x - 4, cy + dy - 16, l + 8, 23);
            break;
        }
    }

    for (const col of plano.colunas) escreveColuna(ctx, col, H, mapa, cores);

    // o que ainda sobrou em branco recebe o resmungo ou, se nem uma sílaba couber, um sinal
    const fio = RESMUNGO.split(/\s+/), letraMiuda = `14.5px ${GOTICA}`;
    let n = 0;
    ctx.font = letraMiuda;
    ctx.fillStyle = cores.sepia;
    for (let y = 18; y < H - 6; y += 14.5) for (const [a, b] of mapa.vaos(10, W - 10, y - 10, y + 4, 24)) {
        for (let x = a + 3, cabe = true; cabe; n++) {
            const palavra = fio[n % fio.length], l = largura(palavra, letraMiuda), inteira = x + l <= b - 2, parte = inteira ? palavra : pedaco(palavra, b - x - 2, letraMiuda);
            if (!parte) break;
            ctx.globalAlpha = p.entre(.42, .72);
            ctx.fillText(inteira ? parte : parte + '-', x, y + p.entre(-.8, .8));
            mapa.caixa(x - 1, y - 10, largura(parte, letraMiuda) + 6, 14);
            x += l + 4.5;
            cabe = inteira;
        }
    }
    const nomes = Object.keys(desenhos.SINAIS);
    for (let y = 16, j = 0; y < H - 12; y += 17, j++) for (let x = 14 + j % 2 * 9, i = 0; x < W - 12; x += 18, i++) {
        if (!mapa.livre(x - 11, y - 11, 22, 22)) continue;
        desenhos.sinal(p, nomes[(i * 13 + j * 7) % nomes.length], x, y, 7, { a: .6, cor: SEPIA });
        mapa.caixa(x - 14, y - 14, 28, 28);
    }

    desenhos.taca(p, esq.x + esq.R * .9 + 70, H - 120, 58);
    p.pingo(esq.x + esq.R + 46, 58, 6, { respingos: 26, a: .7 });
    p.pingo(dir.x - dir.R - 30, H - 96, 8, { respingos: 34, a: .62, cor: RUBRO });

    // a pena falha no grão do papel
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = grao;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return letras;
}

/** Só as letras da página, acesas: claras no papel escuro, na própria tinta no papel claro, com o halo na cor dos detalhes. */
function acendeLetras({ l, a, letras, cores, escala }) {
    const { tela: so, ctx } = lona(l, a, 1), { tela: luz, ctx: final } = lona(l, a, 1);
    for (const q of letras) {
        ctx.setTransform(q.m);
        ctx.font = q.fonte;
        ctx.textAlign = q.alinha;
        ctx.fillStyle = q.cor === cores.rubro ? cores.rubroAceso : cores.aceso;
        ctx.fillText(q.t, q.x, q.y);
    }
    final.shadowColor = cores.halo;
    for (const raio of [14, 5]) { final.shadowBlur = raio * escala; final.drawImage(so, 0, 0); }
    return luz;
}

/* ── Em segundo plano ── */

const IMAGENS = new URL('../../../../image/', import.meta.url);
const GOOGLE = 'https://fonts.googleapis.com/css2?family=Jim+Nightshade&family=Kings&family=Meddon&family=Mrs+Saint+Delafield&family=UnifrakturMaguntia&display=swap';

/** As fontes da ficha não chegam ao segundo plano: aqui ele carrega as dele. Sem internet, a página sai com as que houver. */
async function carregaFontes() {
    const css = await fetch(GOOGLE).then(r => r.text()).catch(() => '');
    const pega = (regra, nome) => regra.match(new RegExp(`${nome}:\\s*([^;]+);`))?.[1];
    for (const [regra] of css.matchAll(/@font-face\s*{[^}]+}/g)) self.fonts.add(new FontFace(pega(regra, 'font-family').replace(/['"]/g, ''), pega(regra, 'src'), { unicodeRange: pega(regra, 'unicode-range') || 'U+0-10FFFF' }));
    self.fonts.add(new FontFace(RUNA, `url(${new URL('../../../fonts/KHScala.otf', import.meta.url)})`));
    await Promise.allSettled([MIUDA, AGUDA, GOTICA, TITULO, FRAKTUR, RUNA].map(f => self.fonts.load(`20px ${f}`, 'Maçã')));
}

/** Desenha a folha e, quando pedem, as letras acesas da última. Guarda imagens, fontes e peças de um pedido para o outro. */
export function criarPintor() {
    const pedidas = new Map(), imagens = new Map();
    const carrega = nome => pedidas.get(nome) || pedidas.set(nome, fetch(new URL(nome, IMAGENS)).then(r => r.blob()).then(createImageBitmap)
        .then(img => imagens.set(nome, img), () => {})).get(nome); // sem a gravura, o lugar dela vira escrita
    let fontes, acervo, chave, folha;
    return {
        async pinta({ W, H, escala, cores, emblema }) {
            const plano = compor(W, H), nova = JSON.stringify([escala, cores]);
            imagens.set('arcanista.svg', emblema);
            await Promise.all([fontes ||= carregaFontes(), carrega('arcano/ossos.webp'), ...plano.pecas.filter(q => q.nome in LEGENDAS).map(q => carrega(`arcano/${q.nome}.webp`))]);
            plano.pecas = plano.pecas.filter(q => !(q.nome in LEGENDAS) || imagens.has(`arcano/${q.nome}.webp`));
            if (nova !== chave) { acervo = criarAcervo(imagens, cores, escala); chave = nova; }
            const { tela, ctx } = lona(W, H, escala);
            folha = { l: tela.width, a: tela.height, letras: desenhaFolha(ctx, W, H, plano, acervo, cores, criarGrao(ctx)), cores, escala };
            return tela.transferToImageBitmap();
        },
        acende: () => acendeLetras(folha).transferToImageBitmap(),
    };
}

/* ── Ligação com a página ── */

function rgb(css) {
    if (css.startsWith('rgb')) return css.match(/[\d.]+/g).slice(0, 3).map(Number);
    const { ctx } = lona(1, 1, 1, LEITURA); // color-mix(), oklch() e afins: quem converte é o navegador
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
}

/** Tinta e destaque saem do CSS, clareados ou escurecidos até se lerem no papel, seja qual for a cor dele. */
function coresDe(el) {
    const css = getComputedStyle(el), papel = rgb(css.backgroundColor), tinta = corLegivel(rgb(css.color), papel, 7);
    const dilui = k => rgbToHex(tinta.map((v, i) => v + (papel[i] - v) * k));
    const rubro = corLegivel(rgb(css.outlineColor), papel, 4); // acima de 4 o vermelho-sangue vira rosa no couro
    const acende = (cor, k) => rgbToHex(luminanciaRGB(papel) < .18 ? cor.map(v => v + (255 - v) * k) : cor);
    return { tinta: rgbToHex(tinta), sepia: dilui(.2), grafite: dilui(.35), rubro: rgbToHex(rubro), aceso: acende(tinta, .6), rubroAceso: acende(rubro, .45), halo: css.color };
}

/** O brasão é SVG, que o segundo plano não sabe abrir: vai já em pontos, no tamanho em que o selo o usa. */
async function pontosDoBrasao(img, escala) {
    const { tela, ctx } = lona(84, 84, escala * 2, LEITURA);
    if (img.naturalWidth) ctx.drawImage(img, 0, 0, 84, 84);
    return createImageBitmap(tela);
}

/** Preenche `el`, acompanha o tamanho e as cores dele e acende as letras em volta do mouse. */
export async function montarPaginaArcana(el) {
    const tela = document.createElement('canvas'), luz = document.createElement('canvas'), brasao = new Image();
    const lume = Object.assign(document.createElement('div'), { className: 'lume' });
    lume.append(luz);
    const mostra = (canvas, imagem, l, a) => {
        canvas.style.width = l + 'px';
        canvas.style.height = a + 'px';
        canvas.getContext('bitmaprenderer').transferFromImageBitmap(imagem);
    };
    let quadro, feita, pintando = false, denovo = false, acendendo = false, acesa = null; // `acesa`: de qual folha são as letras da luz

    const pintor = new Worker(new URL('./pagina-worker.js', import.meta.url), { type: 'module' }), esperando = [];
    pintor.onmessage = ({ data }) => esperando.shift()(data); // ele responde na ordem dos pedidos
    const pede = (faz, dados) => new Promise(pronto => { esperando.push(pronto); pintor.postMessage({ faz, dados }); });

    // uma folha por vez: esticando a janela, só a última medida espera na fila
    async function pinta() {
        const W = el.clientWidth, H = el.clientHeight;
        if (!W || !H) return;
        if (pintando) { denovo = true; return; }
        const escala = Math.min(devicePixelRatio, 2, Math.sqrt(16e6 / (W * H))), cores = coresDe(el), nova = JSON.stringify([W, H, escala, cores]);
        if (feita === nova) return; // só voltou a aparecer: a página já está pronta
        pintando = true;
        const imagem = await pede('pinta', { W, H, escala, cores, emblema: await pontosDoBrasao(brasao, escala) });
        pintando = false;
        if (imagem) {
            mostra(tela, imagem, W, H);
            feita = nova;
            lume.classList.remove('aceso');
            if (!tela.isConnected) el.append(tela, lume);
        }
        if (denovo) { denovo = false; pinta(); }
    }

    // o círculo de luz anda e as letras dentro dele andam ao contrário: por mais que o mouse corra, nada é redesenhado
    async function ilumina(e) {
        if (e.pointerType === 'touch' || !feita || !el.clientWidth) return;
        const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        lume.style.transform = `translate(${x}px, ${y}px)`;
        luz.style.transform = `translate(${-x}px, ${-y}px)`;
        if (acesa !== feita) {
            if (pintando || acendendo) return;
            acendendo = true;
            const folha = feita, [W, H] = JSON.parse(folha), imagem = await pede('acende');
            acendendo = false;
            if (!imagem || folha !== feita) return;
            mostra(luz, imagem, W, H);
            acesa = folha;
        }
        lume.classList.add('aceso');
    }
    const agenda = () => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(pinta); };

    // o Safari roda o módulo antes de as folhas de estilo chegarem, e a página sairia com as cores erradas
    if (document.readyState !== 'complete') await new Promise(pronto => addEventListener('load', pronto, { once: true }));
    brasao.src = new URL('arcanista.svg', IMAGENS);
    await brasao.decode().catch(() => {});
    new ResizeObserver(agenda).observe(el);
    el.addEventListener('transitionend', e => e.target === el && agenda()); // o tema trocou uma das três cores
    addEventListener('pointermove', ilumina, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => lume.classList.remove('aceso'));
}
