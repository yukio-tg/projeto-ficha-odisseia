// Melhorias do livro (Modificações e Encantamentos): em que item cabem e o que mudam nele.
// Cada efeito guarda em `fez` o quanto mexeu de fato, e tirar a melhoria devolve só isso: o que o jogador editou depois fica.

const RARAS = ['banal', 'comum', 'incomum', 'raro', 'epico', 'lendario'];
/* A$ para subir da raridade anterior até esta */
export const EVOLUCAO = { comum: '20', incomum: '80', raro: '200', epico: '700', lendario: '2.000' };
const DADOS = [4, 6, 8, 10, 12];
const PEGADAS = ['leve', 'uma mão', 'duas mãos'];

/* [tipo de efeito, ...]; `pede`: o texto termina aberto para o jogador completar; `sobe: 0`: não aumenta a raridade */
const M = (nome, ic, resumo, texto, faz = [], extra = {}) => ({ nome, ic, resumo, texto, faz, ...extra });
export const MELHORIAS = {
    arma: [
        M('Brutal', 'bloody-sword', '+1 dado de dano', 'Causa um dado de dano a mais.', [['dado', 1]]),
        M('Certeira', 'bullseye', '+2 no ataque', '+2 em testes de ataque.', [['num', 'Ataque', 2]]),
        /* a tabela e a descrição do livro trocam Cruel e Letal; aqui vale a descrição */
        M('Cruel', 'sharp-smile', '+2 na margem de ameaça', 'A margem de ameaça aumenta em 2.', [['margem', 2]]),
        M('Letal', 'deadly-strike', '+0.5 no crítico', 'O multiplicador de crítico aumenta em 0.5.', [['mult', .5]]),
        M('Pesada', 'weight-crush', 'Dado de dano 1 passo maior', 'O dado de dano sobe um passo.', [['faces', 1]], { cabe: i => { const f = faces(i); return !f || f < 12; } }),
        M('Tática', 'scales', 'Empunhadura 1 nível menor', 'A empunhadura cai um nível.', [['pegada', -1]], { cabe: i => pegada(i) !== 0 }),
    ],
    protecao: [
        M('Densa', 'layered-armor', 'RD +2 e +1 espaço', 'Material mais pesado e resistente.', [['num', 'RD', 2], ['peso', 1]]),
        M('Discreta', 'cloak-dagger', '−2 espaços e −2 Defesa', 'Compacta e escondida entre tecidos.', [['peso', -2], ['num', 'Defesa', -2]], { cabe: i => !/armadura pesada/i.test(`${i.nome} ${i.sub}`) }),
        M('Reforçada', 'templar-shield', '+2 Defesa', 'Feita para as suas medidas.', [['num', 'Defesa', 2]]),
        M('Ungida', 'holy-water', 'RD 5 a dano mágico', 'Ungida por astros e magos.', [['num', 'RD mágica', 5]]),
    ],
    acessorio: [
        M('Aprimorada', 'upgrade', 'O bônus de perícia vira +5', 'O bônus de +2 em uma perícia passa a +5.', [['num', 'Perícia', 3]]),
        M('Bolso Extra', 'pouch-with-beads', '+2 espaços de inventário', 'Mais 2 espaços de inventário.', [['cap', 2]]),
        M('Versátil', 'duality', '+2 em outra perícia', '+2 em outra perícia: ', [], { pede: 1 }),
    ],
    conjurador: [
        M('Canalizador', 'beam-wake', '+5 de dano e cura', 'Todo dano ou cura conjurado por ele aumenta em 5.', [['num', 'Dano e cura', 5]]),
        M('Reduzido', 'crystal-wand', 'Ocupa 0 espaço', 'Do tamanho de uma varinha ou livreto.', [['peso', -99]]),
        M('Uso-duplo', 'rune-sword', 'Também é uma arma', 'Também é uma arma, e soma a raridade dela: ', [], { pede: 1, sobe: 0 }),
    ],
};
const E = (nome, ic, resumo, texto, faz, extra) => ({ ...M(nome, ic, resumo, texto, faz, extra), magica: 1 });
export const ENCANTAMENTOS = {
    arma: [
        E('Definidora', 'cursed-star', 'Troca o dano do crítico por uma condição', 'No crítico, pode trocar o dano extra por uma condição de até 2 rodadas. *Ônus: ao sacar, teste de Magia DT 20 ou você sofre a condição.* Condição: ', [], { pede: 1 }),
        E('Espectral', 'spectre', 'Metade do dano é mágico', 'Metade do dano é mágico. *Ônus: ao acertar, role 1d8. No 8, essa metade não causa dano.*'),
        E('Furiosa', 'enrage', 'Ataque extra por 8 PM', 'Uma vez por rodada, 8 PM pagam um ataque extra. *Ônus: −5 em testes de Convencer.*'),
        E('Imbuída', 'magic-swirl', 'Conjura uma magia', 'Conjura a magia como ação de coesão, por 2 PM a mais, e mais 2 PM a cada uso na cena. *Ônus: sacar a arma gasta 2 PM.* Magia: ', [], { pede: 1 }),
        E('Peso-Pena', 'feathered-wing', 'Metade do peso, empunhadura livre', 'A empunhadura muda como ação livre. *Ônus: a cada 1d6 cenas, pesa o dobro até o fim da cena.*', [['metade']]),
        E('Possuída', 'devil-mask', 'Flutua e ataca sozinha', 'Lançada ao ar como ação de coesão, ataca sozinha por 2 PM por rodada. *Ônus: ela tem vontade própria e só o Cronista sabe qual.*'),
    ],
    protecao: [
        E('Espinhenta', 'crown-of-thorns', 'Fere quem te machuca', 'A cada 5 de dano que um inimigo causar em você, ele sofre 1 de dano mágico. *Ônus: vale também para o dano que você causa em si.*'),
        E('Protetora', 'magic-shield', '+5 em testes de resistência', '+7 de Inertidão contra Feromancia. *Ônus: gastar PM custa 1 PM a mais.*', [['num', 'Resistência', 5]]),
        E('Sem-brecha', 'surrounded-shield', '+1 reação complexa', 'Uma reação complexa a mais por rodada. *Ônus: você não pode escolher ficar adjacente a inimigos.*', [['num', 'Reação complexa', 1]]),
        E('Viva', 'heart-beats', '+2 PV temporários por nível', '+2 PV temporários por nível, que voltam no Descanso. *Ônus: precisa ser alimentada com a ação Cozinhar em todo Descanso.*'),
    ],
    acessorio: [
        E('Absoluta', 'infinity', 'O bônus vai para um atributo', 'O bônus vale em testes de atributo. *Ônus: o mesmo valor, negativo, em outro atributo.* Atributos: ', [], { pede: 1, cabe: i => !tem(i, 'Da Sorte') }),
        E('Baú', 'locked-chest', 'Guarda até 10 PM ou PV', 'Guarda até 10 PM ou PV. Beber custa uma ação de coesão. *Ônus: a cada cena vazio, perde 1.* Guarda: ', [], { pede: 1 }),
        E('Da Sorte', 'clover', 'O bônus de perícia vira +7', 'O bônus de perícia passa a +7. *Ônus: se quebrar, −1 em todos os testes até o fim do dia.*', [['num', 'Perícia', 2]], { cabe: i => tem(i, 'Aprimorada') && !tem(i, 'Absoluta') }),
    ],
};

const limpo = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const campo = (i, r) => i.campos.find(([n]) => limpo(n) === limpo(r));
const tem = (i, n) => (i.mel || []).some(m => limpo(m.n) === limpo(n));
const faces = i => +campo(i, 'Dano')?.[1].match(/\d*d(\d+)/i)?.[1] || 0;
const pegada = i => PEGADAS.findIndex(p => limpo(i.sub).includes(limpo(p)));

export function tipoDe(i) {
    const s = limpo(i.sub);
    if (/^arma\b/.test(s)) return 'arma';
    if (/armadura|escudo|protecao/.test(s)) return 'protecao';
    if (/conjurador|cetro|fonte/.test(s) || /^(cetro|fonte)\b/.test(limpo(i.nome))) return 'conjurador';
    if (/consumivel|ferramenta|municao|balas|pocao/.test(s) || /^(pocao|municao|flecha)/.test(limpo(i.nome))) return '';
    if (s) return 'acessorio';
    return campo(i, 'Dano') ? 'arma' : campo(i, 'Defesa') ? 'protecao' : 'tudo';
}
/* as que cabem neste item agora; `menos` é a que está sendo trocada */
export function sugestoes(i, menos) {
    const t = tipoDe(i), de = lista => (t === 'tudo' ? Object.values(lista).flat() : lista[t] || []);
    const outras = { ...i, mel: (i.mel || []).filter(m => m !== menos) }, magicas = outras.mel.filter(m => achar(m.n)?.magica).length;
    return [...de(MELHORIAS), ...(t === 'arma' && magicas >= 2 ? [] : de(ENCANTAMENTOS))].filter(m => !tem(outras, m.nome) && (!m.cabe || m.cabe(outras)));
}
const TODAS = [...Object.values(MELHORIAS), ...Object.values(ENCANTAMENTOS)].flat();
export const achar = nome => TODAS.find(m => limpo(m.nome) === limpo(nome));

/* mexe no item e devolve quanto mexeu: 0 ou null quando não havia o que mudar */
function mexer(i, [tipo, a, b]) {
    const trocar = (c, re, faz) => { let foi = 0; if (c) c[1] = c[1].replace(re, (...m) => { const [txt, d] = faz(...m); foi = d; return txt; }); return foi; };
    const dano = campo(i, 'Dano'), crit = campo(i, 'Crítico');
    if (tipo === 'dado') return [tipo, trocar(dano, /(\d*)d(?=\d)/i, (_, n) => { const q = Math.max(1, (+n || 1) + a); return [`${q}d`, q - (+n || 1)]; })];
    if (tipo === 'faces') return [tipo, trocar(dano, /d(\d+)/i, (t, f) => { const de = DADOS.indexOf(+f), k = de < 0 ? de : Math.max(0, Math.min(4, de + a)); return [de < 0 ? t : `d${DADOS[k]}`, k - de]; })];
    if (tipo === 'margem') return [tipo, trocar(crit, /^\d+/, t => { const v = Math.max(2, Math.min(20, +t - a)); return [String(v), +t - v]; })];
    if (tipo === 'mult') return [tipo, trocar(crit, /x\s*(\d+(?:[.,]\d+)?)/i, (_, v) => { const n = Math.max(1, +v.replace(',', '.') + a); return [`x${+n.toFixed(1)}`, a]; })];
    if (tipo === 'peso') { const v = Math.max(0, i.peso + a), d = v - i.peso; i.peso = v; return [tipo, d]; }
    if (tipo === 'metade') { const d = Math.floor(i.peso / 2) - i.peso; i.peso += d; return ['peso', d]; }
    if (tipo === 'pegada') { const de = pegada(i), k = Math.max(0, Math.min(2, de + a)); if (de < 0) return [tipo, 0]; i.sub = i.sub.replace(/,?\s*(leve|uma mão|duas mãos)/i, k ? `, ${PEGADAS[k]}` : ' leve'); return [tipo, k - de]; }
    if (tipo === 'cap') { i.cap = Math.max(0, (i.cap || 0) + a); let c = campo(i, 'Inventário'); if (!c) i.campos.push(c = ['Inventário', '']); c[1] = `+${i.cap} espaços`; if (!i.cap) i.campos.splice(i.campos.indexOf(c), 1); return [tipo, a]; }
    if (tipo === 'raridade') { const de = RARAS.indexOf(i.r); if (de < 0) return [tipo, 0]; const k = Math.max(0, Math.min(5, de + a)); i.r = RARAS[k]; return [tipo, k - de]; }
    if (tipo === 'num') {
        let c = campo(i, a); const novo = !c;
        if (novo) { if (a === 'Perícia') return [tipo, a, 0]; i.campos.push(c = [a, /^(RD|Defesa)/.test(a) ? '0' : '+0']); }
        let foi = 0; c[1] = /\d/.test(c[1]) ? c[1].replace(/([+−-]?)\s*(\d+)/, (_, s, n) => { const v = (/[−-]/.test(s) ? -n : +n) + b; foi = b; return v < 0 ? `−${-v}` : `${s === '' ? '' : '+'}${v}`; }) : (foi = b, String(b));
        if (foi && b < 0 && /^[+]?0$/.test(c[1]) && i.criados?.includes(a)) { i.campos.splice(i.campos.indexOf(c), 1); i.criados = i.criados.filter(x => x !== a); }
        if (novo) (i.criados ||= []).push(a);
        return [tipo, a, foi];
    }
}
export function aplicar(i, m, melhoria) {
    desfazer(i, m);
    Object.assign(m, { n: melhoria.nome, t: melhoria.texto, ic: melhoria.ic });
    m.fez = [...melhoria.faz, ...(melhoria.sobe === 0 ? [] : [['raridade', 1]])].map(e => mexer(i, e)).filter(e => e.at(-1));
}
export function desfazer(i, m) {
    for (const e of [...(m.fez || [])].reverse()) mexer(i, [...e.slice(0, -1), -e.at(-1)]);
    delete m.fez;
}
