// Conteúdos de exemplo. Cada tipo diz ao motor só três coisas:
//   nome   — rótulo na alça
//   minPx  — largura abaixo da qual o conteúdo quebra (o motor nunca deixa ficar menor)
//   w      — largura padrão em doze-avos ao adicionar
// e entrega html() / montar(). A altura NÃO é declarada: o motor mede.
// A arrumação interna (1, 2 ou 3 colunas de campos etc.) é feita em CSS com
// container queries, olhando a largura do próprio bloco.

const ATRIBUTOS = [['FOR', 14], ['AGI', 11], ['VIG', 16], ['INT', 9], ['SAB', 12], ['CAR', 13]];

function radarSvg(valores, max = 20) {
    const c = 100;
    const raio = 70;
    const ponto = (i, f) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / valores.length;
        return [c + Math.cos(a) * raio * f, c + Math.sin(a) * raio * f];
    };
    const poli = f => valores.map((_, i) => ponto(i, f).join(',')).join(' ');
    const aneis = [0.25, 0.5, 0.75, 1].map(f => `<polygon class="anel" points="${poli(f)}"/>`).join('');
    const eixos = valores.map((_, i) => `<line class="eixo" x1="${c}" y1="${c}" x2="${ponto(i, 1)[0]}" y2="${ponto(i, 1)[1]}"/>`).join('');
    const valor = `<polygon class="valor" points="${valores.map(([, v], i) => ponto(i, v / max).join(',')).join(' ')}"/>`;
    const rotulos = valores.map(([n, v], i) => {
        const [x, y] = ponto(i, 1.2);
        return `<text x="${x}" y="${y}">${n} <tspan>${v}</tspan></text>`;
    }).join('');
    return `<svg viewBox="0 0 200 200" role="img" aria-label="Radar de atributos">${aneis}${eixos}${valor}${rotulos}</svg>`;
}

const campo = (rotulo, valor = '') => `<label class="campo"><span>${rotulo}</span><input value="${valor}"></label>`;

export const TIPOS = {
    retrato: {
        nome: 'Retrato',
        minPx: 150,
        w: 3,
        html: () => `<div class="retrato"><span>sem imagem</span></div>`,
    },
    nome: {
        nome: 'Nome e título',
        minPx: 220,
        w: 9,
        html: () => `<div class="cabecalho">${campo('Nome', 'Aldren de Vasq').replace('class="campo"', 'class="campo campo-nome"')}${campo('Título', 'Guardião da Ponte Velha')}</div>`,
    },
    detalhes: {
        nome: 'Detalhes',
        minPx: 220,
        w: 9,
        html: () => `<div class="campos">${[
            campo('Classe', 'Guardião'), campo('Ramo', 'Muralha'), campo('Herança', 'Humano do norte'),
            campo('Alinhamento', 'Leal'), campo('Tamanho', 'Médio'),
        ].join('')}</div>`,
    },
    vitalidade: {
        nome: 'Vitalidade',
        minPx: 200,
        w: 6,
        html: () => `<div class="vitais">${[['Vida', 18, 24, 'vida'], ['Mana', 6, 10, 'mana'], ['Fé', 3, 5, 'fe']].map(([n, a, t, c]) => `
            <div class="vital ${c}">
                <div class="vital-topo"><span>${n}</span><b>${a}<small> / ${t}</small></b></div>
                <div class="barra"><i style="width:${(a / t) * 100}%"></i></div>
            </div>`).join('')}</div>`,
    },
    atributos: {
        nome: 'Atributos',
        minPx: 220,
        w: 6,
        html: () => `<div class="radar">${radarSvg(ATRIBUTOS)}</div>`,
    },
    anotacoes: {
        nome: 'Anotações',
        minPx: 180,
        w: 12,
        html: () => `<textarea class="notas" rows="2" placeholder="Escreva aqui: o bloco cresce junto."></textarea>`,
        // navegadores sem `field-sizing: content` (Firefox): cresce na mão
        montar(corpo) {
            const t = corpo.querySelector('textarea');
            if (CSS.supports('field-sizing', 'content')) return;
            const crescer = () => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };
            t.addEventListener('input', crescer);
        },
    },
};
