// core/incrementos.js — Log de incrementos do modo Livre.
// Dado puro, sem DOM: o cálculo, o serializer e a UI consultam daqui.
//
// Cada linha é { id, campo, tipo: 'flat' | 'pct', valor }, mais `origem: 'manual'`
// na linha que registra o número digitado à mão (no máximo uma por campo).
// Fórmula por campo: (base do livro + Σflat) × (1 + Σpct/100), arredondada para baixo.
// O log vale nos dois modos (Regras e Livre). Linhas de poder levam `origem: 'poder:<Nome>'`.

import { compactarRolagem, formatarRolagem } from './rolagem.js';

export const TIPO_FLAT = 'flat';
export const TIPO_PCT = 'pct';
export const TIPO_DADO = 'dado';   // +Nd de dano (valor = quantidade de dados, pode ser negativo)
export const ORIGEM_MANUAL = 'manual';

// Chaves iguais às dos antigos inputs `incr-<campo>-flat` / `incr-<campo>-pct`.
export const CAMPOS_INCREMENTO = {
    pv:    { rotulo: 'PV',        nome: 'Pontos de Vida' },
    pm:    { rotulo: 'PM',        nome: 'Pontos de Mana' },
    fe:    { rotulo: 'Fé',        nome: 'Pontos de Fé' },
    pt:    { rotulo: 'PT',        nome: 'Pontos de Treino' },
    la:    { rotulo: 'LA',        nome: 'Limite Arcano' },
    inv:   { rotulo: 'INV',       nome: 'Inventário' },
    def:   { rotulo: 'DEF',       nome: 'Defesa' },
    desl:  { rotulo: 'DESL',      nome: 'Deslocamento' },
    rd:    { rotulo: 'RD',        nome: 'Redução de dano' },
    dt:    { rotulo: 'DT',        nome: 'DT de magia (Sabedoria)' },
    attr:  { rotulo: 'Atributos', nome: 'Teto de pontos de atributo' },
    skill: { rotulo: 'Perícias',  nome: 'Teto de perícias' },
    dinheiro: { rotulo: 'A$',     nome: 'Dinheiro' },
    bio:   { rotulo: 'Biológicos', nome: 'Limite de aspectos biológicos' },
    'acao-coesao':  { rotulo: 'Coesão',       nome: 'Ações de coesão por rodada' },
    'acao-prot':    { rotulo: 'Protagonista', nome: 'Ações protagonistas por rodada' },
    'acao-reacao':  { rotulo: 'Reação',       nome: 'Reações complexas por rodada' },
};

export const ATRIBUTOS = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];

/** Categorias de ataque. O cartão de ataque declara a sua pela perícia ou pelo alcance. */
export const CATEGORIAS_ATAQUE = ['todos', 'corpo', 'distancia', 'magia'];

// Campos "compostos": levam um argumento depois dos dois pontos.
//   atributo:FOR      bônus no valor do atributo
//   mod:CAR           soma dentro do campo MOD do atributo
//   pericia:Lutar     bônus nos testes de uma perícia
//   pericias:todas    bônus em todas as perícias; pericias:CAR, nas perícias de um atributo
//   grau:Lutar        grau de proficiência grátis (não gasta o teto de pontos)
//   dano:corpo        dano dos ataques da categoria (todos | corpo | distancia | magia); aceita tipo `dado`
//   acerto:distancia  bônus no teste de ataque da categoria
//   margem:corpo      amplia a margem de ameaça (20 vira 20 - valor)
//   multi:corpo       soma ao multiplicador de crítico
//   alcance:distancia passos de alcance a mais
//   rd:mundano        redução de dano de um tipo (mundano, magico, Vento...)
//   def:distância     Defesa só contra um tipo de ataque; não entra na DEF total
//   desl:<caso>       deslocamento só em um caso, em % (Em direção à Besta: +50% = x1.5); não entra no total
//                     com valor fixo, soma em metros naquele caso (Depois de atacar: +4,5 m)
//   desl-modo:Voo     outro modo de deslocamento, em metros
//   raridade-menos:<Nome do item>   o item conta com uma raridade a menos
//   porrada:dado      faces a mais no dado da Porrada (d4 + 4 = d8)
//   sem-raridade:<Nome do item>   o item não conta no limite de raridade
//   reacao:<Nome>     soma ao valor de uma reação (Proteção Mágica: RD por PM)
//   magia-custo:<Nome da magia>, magia-dt:<Nome da magia>   só naquela magia
//   vantagem:Lutar    +1 vantagem, -1 desvantagem; arg = perícia, atributo, `todas` ou `ataque`
// Só o valor fixo vale para a maioria; porcentagem é ignorada.
const EFEITOS_ESTRUTURAIS = {
    'tamanho:grande': { rotulo: 'Tamanho', nome: 'Tamanho Grande' },
    'la-pericia:Magia': { rotulo: 'LA por Magia', nome: 'Limite Arcano pelo grau de Magia' },
    'vinculo-grau:Lutar-Atirar': { rotulo: 'Lutar e Atirar', nome: 'Iguala os graus de Lutar e Atirar' },
    'desl-limite:metade': { rotulo: 'Desloc. pela metade', nome: 'Deslocamento reduzido à metade' },
    'desl-limite:caido': { rotulo: 'Desloc. 1,5m', nome: 'Deslocamento reduzido para 1,5m' },
    'desl-limite:zero': { rotulo: 'Desloc. 0m', nome: 'Deslocamento reduzido a 0m' },
    'custo-pm:mais1': { rotulo: 'Custo de PM +1', nome: 'Todo gasto de PM aumenta em 1' },
    'aviso:reflexos-falha': { rotulo: 'Reflexos: falha', nome: 'falha automática em Reflexos', pericia: 'Reflexos', aviso: 'falha automática' },
    'aviso:nao-observa': { rotulo: 'Não observa', nome: 'não faz testes de Perspicácia para observar', pericia: 'Perspicácia', aviso: 'não observa' },
    'aviso:nao-ouve': { rotulo: 'Não ouve', nome: 'não faz testes de Perspicácia para ouvir', pericia: 'Perspicácia', aviso: 'não ouve' },
    'aviso:vantagem-manobra': { rotulo: 'Vantagem em Manobra', nome: 'vantagem em testes de manobra', pericia: 'Lutar', aviso: 'Vantagem em Manobra' },
    'aviso:ve-escondidos': { rotulo: 'Vê escondidos', nome: '+5 em Perspicácia contra quem se esconde', pericia: 'Perspicácia', aviso: '+5 em quem se esconde' },
    'aviso:terreno-acrobacia': { rotulo: 'Terreno (Acrobacia)', nome: '+2 em Acrobacia para lidar com terreno', pericia: 'Acrobacia', aviso: '+2 para lidar com terreno' },
    'aviso:terreno-esforco': { rotulo: 'Terreno (Esforço)', nome: '+2 em Esforço para lidar com terreno', pericia: 'Esforço', aviso: '+2 para lidar com terreno' },
    'imune:Desprevenido': { rotulo: 'Imune a Desprevenido', nome: 'A condição Desprevenido não aplica os efeitos dela' },
    'heranca:todas': { rotulo: 'Herança completa', nome: 'Recebe os 3 bônus de Herança' },
    'raridade-extra:maior': { rotulo: 'Item extra', nome: 'Um item da maior raridade disponível não conta no limite' },
    'animal:aliado': { rotulo: 'Animal aliado', nome: 'Animal aliado na aba Besta' },
    'evolucao:adiantada': { rotulo: 'Evolução adiantada', nome: 'A evolução de Classe chega um nível antes' },
    'imune:queda': { rotulo: 'Imune a queda', nome: 'Imune a dano de queda' },
    'condicao:Cego': { rotulo: 'Condição Cego', nome: 'Condição permanente: Cego' },
    'condicao:Surdo': { rotulo: 'Condição Surdo', nome: 'Condição permanente: Surdo' },
    'condicao:Fraco': { rotulo: 'Condição Fraco', nome: 'Condição permanente: Fraco' },
    'condicao:Frustrado': { rotulo: 'Condição Frustrado', nome: 'Condição permanente: Frustrado' },
    'condicao:Caído': { rotulo: 'Condição Caído', nome: 'Condição permanente: Caído' },
    'consciente:Morrendo': { rotulo: 'Consciente', nome: 'Morrendo não deixa Inconsciente' },
    'contra-ataque:completo': { rotulo: 'Contra-atacar', nome: 'Contra-atacar causa o dano completo' },
    'rd-metade:não mágico': { rotulo: 'Dano não mágico ½', nome: 'Sofre metade do dano não mágico' },
    'ataque-nota:metade do dano não mágico': { rotulo: 'Ataques ½ não mágico', nome: 'Causa metade do dano não mágico' },
    'ataque-nota:+6 correndo': { rotulo: 'Ataques correndo', nome: 'Correndo, +6 no dano' },
    'custo-metade:Ataque Coordenado': { rotulo: 'Ataque Coordenado', nome: 'Ataque Coordenado custa a metade' },
    'formula-pv:SAB': { rotulo: 'PV por SAB', nome: 'Usa SAB em vez de CON no cálculo de PV' },
    'formula-inv:SAB': { rotulo: 'INV por SAB', nome: 'Usa SAB em vez de FOR no cálculo de inventário' },
};
const PREFIXOS_COMPOSTOS = [
    'atributo', 'mod', 'pericia', 'pericias', 'grau',
    'dano', 'acerto', 'margem', 'multi', 'alcance', 'rd', 'vantagem',
    'tamanho', 'la-pericia', 'vinculo-grau', 'formula-pv', 'condicao',
    'desl-limite', 'custo-pm', 'aviso', 'def', 'consciente', 'contra-ataque',
    'reacao', 'magia-custo', 'magia-dt',
    'imune', 'desl', 'porrada', 'sem-raridade',
    'heranca', 'raridade-extra', 'raridade-menos', 'animal', 'evolucao', 'desl-modo',
    'troca', 'formula-inv', 'rd-caso', 'peso', 'grimorio',
    'cura', 'cura-item', 'custo-metade',
    'dano-ataque',
    // só da Besta
    'custo-hab', 'pt-treino', 'desl-base', 'rd-metade', 'ataque-nota',
    'magia-dano', 'magia-dado', 'magia-teste', 'magia-la', 'magia-alcance', 'magia-execucao',
];
/** Vitais que um poder pode trocar 1 por 1 (Fé Saudável, Ecleticidade do Mago, Arcabouço da Magia). */
export const CAMPOS_DE_TROCA = ['pm', 'fe', 'pt', 'la'];
const PREFIXOS_DE_ATAQUE = ['dano', 'acerto', 'margem', 'multi', 'alcance'];

export function partesCampo(campo) {
    const txt = String(campo || '');
    const i = txt.indexOf(':');
    if (i < 0) return null;
    const prefixo = txt.slice(0, i);
    const arg = txt.slice(i + 1);
    if (!PREFIXOS_COMPOSTOS.includes(prefixo) || !arg) return null;
    return { prefixo, arg };
}

export function ehCampoComposto(campo) {
    return partesCampo(campo) !== null;
}

export function campoValido(campo) {
    if (Object.prototype.hasOwnProperty.call(CAMPOS_INCREMENTO, campo)) return true;
    if (ehEfeitoEstrutural(campo)) return true;
    const p = partesCampo(campo);
    if (!p) return false;
    if (['tamanho', 'la-pericia', 'vinculo-grau', 'formula-pv', 'condicao', 'desl-limite', 'custo-pm', 'aviso', 'consciente', 'contra-ataque', 'imune', 'heranca', 'raridade-extra', 'animal', 'evolucao', 'formula-inv', 'custo-metade', 'rd-metade', 'ataque-nota'].includes(p.prefixo)) return false;
    if (p.prefixo === 'troca') return CAMPOS_DE_TROCA.includes(p.arg);
    if (p.prefixo === 'porrada') return p.arg === 'dado';
    if (p.prefixo === 'atributo' || p.prefixo === 'mod') return ATRIBUTOS.includes(p.arg);
    if (p.prefixo === 'pericias') return p.arg === 'todas' || ATRIBUTOS.includes(p.arg);
    if (PREFIXOS_DE_ATAQUE.includes(p.prefixo)) return CATEGORIAS_ATAQUE.includes(p.arg);
    return true;
}

const NOME_CATEGORIA = { todos: 'todos os ataques', corpo: 'ataques corpo a corpo', distancia: 'ataques à distância', magia: 'ataques de magia' };

/** Rótulo curto e nome longo de qualquer campo, para o painel. */
export function rotuloCampo(campo) {
    if (CAMPOS_INCREMENTO[campo]) return CAMPOS_INCREMENTO[campo];
    if (ehEfeitoEstrutural(campo)) return EFEITOS_ESTRUTURAIS[campo];
    const p = partesCampo(campo);
    if (!p) return { rotulo: String(campo), nome: '' };
    if (p.prefixo === 'atributo') return { rotulo: p.arg, nome: `Atributo ${p.arg}` };
    if (p.prefixo === 'mod') return { rotulo: `MOD ${p.arg}`, nome: `Modificador de ${p.arg}` };
    if (p.prefixo === 'pericia') return { rotulo: p.arg, nome: `Testes de ${p.arg}` };
    if (p.prefixo === 'grau') return { rotulo: `Grau ${p.arg}`, nome: `Grau de proficiência em ${p.arg} (grátis)` };
    const cat = NOME_CATEGORIA[p.arg] || p.arg;
    if (p.prefixo === 'dano') return { rotulo: `Dano ${p.arg}`, nome: `Dano de ${cat}` };
    if (p.prefixo === 'acerto') return { rotulo: `Acerto ${p.arg}`, nome: `Teste de ataque de ${cat}` };
    if (p.prefixo === 'margem') return { rotulo: `Margem ${p.arg}`, nome: `Margem de ameaça de ${cat}` };
    if (p.prefixo === 'multi') return { rotulo: `Crítico ${p.arg}`, nome: `Multiplicador de crítico de ${cat}` };
    if (p.prefixo === 'alcance') return { rotulo: `Alcance ${p.arg}`, nome: `Alcance de ${cat} (em passos)` };
    if (p.prefixo === 'def') return { rotulo: `DEF vs. ${p.arg}`, nome: `Defesa contra ataques ${p.arg === 'distância' ? 'à' : 'de'} ${p.arg}` };
    if (p.prefixo === 'desl') return { rotulo: `Desloc. ${p.arg}`, nome: `Deslocamento ${p.arg}` };
    if (p.prefixo === 'desl-modo') return { rotulo: p.arg, nome: `Deslocamento: ${p.arg} (em metros)` };
    if (p.prefixo === 'raridade-menos') return { rotulo: `Raridade -1: ${p.arg}`, nome: `${p.arg} conta com uma raridade a menos` };
    if (p.prefixo === 'porrada') return { rotulo: 'Dado da Porrada', nome: 'Faces a mais no dado do dano desarmado (d4 + valor)' };
    if (p.prefixo === 'sem-raridade') return { rotulo: `Sem raridade: ${p.arg}`, nome: `${p.arg} não conta no limite de raridade` };
    if (p.prefixo === 'reacao') return { rotulo: p.arg, nome: `RD por PM em ${p.arg}` };
    if (p.prefixo === 'troca') return { rotulo: `Troca de ${CAMPOS_INCREMENTO[p.arg]?.rotulo || p.arg}`, nome: `${CAMPOS_INCREMENTO[p.arg]?.nome || p.arg}: pontos trocados 1 por 1, depois das porcentagens` };
    if (p.prefixo === 'rd-caso') return { rotulo: `RD: ${p.arg}`, nome: `Redução de dano: ${p.arg}` };
    if (p.prefixo === 'custo-hab') return { rotulo: 'Custo das habilidades', nome: 'Custo em PM das habilidades da Besta' };
    if (p.prefixo === 'dano-ataque') return { rotulo: 'Dano de um ataque', nome: 'Dano do ataque escolhido no aspecto' };
    if (p.prefixo === 'pt-treino') return { rotulo: p.arg === 'todos' ? 'PT de Treino' : 'PT de um Treino', nome: `Custo em PT ${p.arg === 'todos' ? 'dos Aspectos de Treino' : 'do Aspecto de Treino escolhido'}` };
    if (p.prefixo === 'desl-base') return { rotulo: 'Desloc. base', nome: 'Deslocamento base (o maior vale)' };
    if (p.prefixo === 'cura') return { rotulo: 'Cura de magia', nome: 'Dados de cura de todas as magias' };
    if (p.prefixo === 'cura-item') return { rotulo: 'Cura de itens', nome: 'Dados de cura dos itens do inventário' };
    if (p.prefixo === 'peso') return { rotulo: `Peso: ${p.arg}`, nome: `Peso de ${p.arg} no inventário` };
    if (p.prefixo === 'grimorio') return { rotulo: 'LA do grimório', nome: 'Limite Arcano guardado no Grimório Arcano' };
    const daMagia = p.arg === 'todas' ? 'todas as magias' : p.arg;
    if (p.prefixo === 'magia-dano') return { rotulo: `Dano/cura ${daMagia}`, nome: `Dano e cura de ${daMagia}` };
    if (p.prefixo === 'magia-dado') return { rotulo: `Dados ${daMagia}`, nome: `Dados de dano ou cura de ${daMagia}` };
    if (p.prefixo === 'magia-teste') return { rotulo: `Testes ${daMagia}`, nome: `Benefício em teste de ${daMagia}` };
    if (p.prefixo === 'magia-la') return { rotulo: `LA ${daMagia}`, nome: `Limite Arcano a mais de ${daMagia}` };
    if (p.prefixo === 'magia-alcance') return { rotulo: `Alcance ${daMagia}`, nome: `Alcance dobrado de ${daMagia}` };
    if (p.prefixo === 'magia-execucao') return { rotulo: `Execução ${daMagia}`, nome: `Execução mais rápida de ${daMagia} (em passos)` };
    if (p.prefixo === 'magia-custo') return { rotulo: `Custo ${p.arg}`, nome: `Custo em PM da magia ${p.arg}` };
    if (p.prefixo === 'magia-dt') return { rotulo: `DT ${p.arg}`, nome: `DT da magia ${p.arg}` };
    if (p.prefixo === 'rd') return { rotulo: `RD ${p.arg}`, nome: `Redução de dano ${p.arg}` };
    if (p.prefixo === 'vantagem') return { rotulo: `Vantagem ${p.arg === 'todas' ? 'geral' : p.arg}`, nome: `Vantagem (+1) ou desvantagem (-1) em testes: ${p.arg}` };
    return p.arg === 'todas'
        ? { rotulo: 'Perícias', nome: 'Testes de todas as perícias' }
        : { rotulo: `Perícias ${p.arg}`, nome: `Testes das perícias de ${p.arg}` };
}

/** Sem acento, minúsculo, sem espaços nas pontas: para comparar nomes. */
export function chaveNome(nome) {
    return String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Linha desligada pelo jogador no painel (`ativo: false`) não conta. */
function conta(l) {
    return l && l.ativo !== false && !l.oculto;
}

export function ehEfeitoEstrutural(campo) {
    return Object.prototype.hasOwnProperty.call(EFEITOS_ESTRUTURAIS, campo);
}

/** Soma só as linhas fixas de um campo composto. */
function somaFlat(log, campo) {
    let total = 0;
    (log || []).forEach(l => {
        if (conta(l) && l.campo === campo && l.tipo !== TIPO_PCT && l.tipo !== TIPO_DADO) total += Number(l.valor) || 0;
    });
    return total;
}

/** Soma dos dados (+1d, -1d) de um campo. */
function somaDados(log, campo) {
    let total = 0;
    (log || []).forEach(l => {
        if (conta(l) && l.campo === campo && l.tipo === TIPO_DADO) total += Number(l.valor) || 0;
    });
    return total;
}

/**
 * Soma `dados` dados ao dado base do dano: "1d4" + 1 = "2d4"; "1d8+4" + 1 = "2d8+4".
 * Vale o primeiro dado da expressão. Sem dado na expressão ("5", "FOR"), não há o que somar:
 * devolve a expressão com o sufixo " +Nd". Dados negativos que zerariam o dado base seguem o mesmo caminho.
 */
export function somarDadosNaExpressao(expr, dados) {
    if (!dados) return expr;
    const sufixo = `${expr} ${dados > 0 ? '+' : '-'}${Math.abs(dados)}d`;
    const m = /(^-)?(\d*)d(\d+)/i.exec(expr); // base "-1d8" vem de baseDaRolagem
    if (!m) return sufixo;
    const novo = (m[1] ? -1 : 1) * (m[2] === '' ? 1 : parseInt(m[2], 10)) + dados;
    if (novo < 1) return sufixo;
    return expr.slice(0, m.index) + `${novo}d${m[3]}` + expr.slice(m.index + m[0].length);
}

/** Soma `extra` ao número que fecha a expressão ("1d8+4" + 2 = "1d8+6"; "1d8+FOR" + 2 = "1d8+FOR+2"). */
export function somarNaExpressao(expr, extra) {
    if (!extra) return expr;
    const sinal = (n) => (n >= 0 ? `+${n}` : `${n}`);
    const m = expr.match(/^(.*?)([+-]\d+)$/);
    if (m) {
        const soma = parseInt(m[2], 10) + extra;
        return soma === 0 ? (m[1] || '0') : `${m[1]}${sinal(soma)}`;
    }
    return /^\d+$/.test(expr) ? String(parseInt(expr, 10) + extra) : `${expr}${sinal(extra)}`;
}

/**
 * O campo mostra a rolagem já somada. Se o jogador a reescreve, isto acha a base que, somada de novo, dá o que ele
 * escreveu. `siglas` ("+FOR") e o valor delas: a base continua ligada ao atributo enquanto o número escrito o cobrir.
 * A base pode ficar com zero ou menos dados ("0d8", "-1d8"): quem soma os dados do poder chega ao que foi escrito.
 */
export function baseDaRolagem(final, { fixo = 0, dados = 0, siglas = '', valorSiglas = 0 } = {}) {
    const escrito = compactarRolagem(formatarRolagem(final));
    if (!escrito) return '';
    let expr = escrito.replace(/[+-]\d+d$/i, ''); // " +1d", de quando não há dado para somar
    if (expr === escrito) {
        expr = expr.replace(/(\d*)d(\d+)/i, (_, n, faces) => `${(n === '' ? 1 : Number(n)) - dados}d${faces}`);
    }
    const numero = Number(/(?:^|[+-])\d+$/.exec(expr)?.[0]) || 0;
    const comSiglas = siglas && /d\d/i.test(expr) && !/[A-Z]{3}/i.test(expr) && numero - fixo - valorSiglas >= 0;
    return formatarRolagem(somarNaExpressao(expr, -fixo - (comSiglas ? valorSiglas : 0)) + (comSiglas ? siglas : ''));
}

/** Bônus de ataque de um cartão: soma `<tipo>:todos` com `<tipo>:<categoria>`. */
export function bonusAtaqueEm(log, categoria) {
    const soma = (prefixo) => somaFlat(log, `${prefixo}:todos`) + (categoria !== 'todos' ? somaFlat(log, `${prefixo}:${categoria}`) : 0);
    return {
        dano: soma('dano'),
        dados: somaDados(log, 'dano:todos') + (categoria !== 'todos' ? somaDados(log, `dano:${categoria}`) : 0),
        acerto: soma('acerto'),
        margem: soma('margem'),
        multi: soma('multi'),
        alcance: soma('alcance'),
        vantagem: somaFlat(log, 'vantagem:ataque'),
    };
}

/** Vantagem líquida em uma perícia: positivo = vantagem, negativo = desvantagem, 0 = nada ou se anulam. */
export function vantagemEm(log, nomePericia, attrDaPericia) {
    let total = somaFlat(log, 'vantagem:todas');
    if (attrDaPericia) total += somaFlat(log, `vantagem:${attrDaPericia}`);
    (log || []).forEach(l => {
        const p = partesCampo(l.campo);
        if (conta(l) && p?.prefixo === 'vantagem' && chaveNome(p.arg) === chaveNome(nomePericia)) total += Number(l.valor) || 0;
    });
    return Math.sign(total);
}

/** RD por tipo: { mundano: 5, Vento: 5 }. */
export function rdPorTipoEm(log) {
    const out = {};
    (log || []).forEach(l => {
        const p = partesCampo(l.campo);
        if (conta(l) && p?.prefixo === 'rd' && l.tipo !== TIPO_PCT) out[p.arg] = (out[p.arg] || 0) + (Number(l.valor) || 0);
    });
    return out;
}

export function bonusAtributoEm(log, attr) {
    return somaFlat(log, `atributo:${attr}`);
}

/** Bônus nos testes: perícia pelo nome, grupo do atributo dela e todas. */
export function bonusPericiaEm(log, nomePericia, attrDaPericia) {
    const alvo = chaveNome(nomePericia);
    let total = somaFlat(log, 'pericias:todas');
    if (attrDaPericia) total += somaFlat(log, `pericias:${attrDaPericia}`);
    (log || []).forEach(l => {
        const p = partesCampo(l.campo);
        if (conta(l) && p?.prefixo === 'pericia' && l.tipo !== TIPO_PCT && chaveNome(p.arg) === alvo) total += Number(l.valor) || 0;
    });
    return total;
}

export function grauExtraEm(log, nomePericia) {
    const alvo = chaveNome(nomePericia);
    let total = 0;
    (log || []).forEach(l => {
        const p = partesCampo(l.campo);
        if (conta(l) && p?.prefixo === 'grau' && l.tipo !== TIPO_PCT && chaveNome(p.arg) === alvo) total += Number(l.valor) || 0;
    });
    return total;
}

let _seq = 0;
function novoId() {
    _seq += 1;
    return `inc_${Date.now().toString(36)}_${_seq.toString(36)}`;
}

function normalizarLinha(linha) {
    if (!linha || typeof linha !== 'object') return null;
    const campo = String(linha.campo || '');
    if (!campoValido(campo)) return null;
    const tipo = [TIPO_PCT, TIPO_DADO].includes(linha.tipo) ? linha.tipo : TIPO_FLAT;
    const valor = Number(linha.valor);
    if (!Number.isFinite(valor) || valor === 0) return null;
    const id = linha.id ? String(linha.id) : novoId();
    const out = { id, campo, tipo, valor };
    if (linha.origem === ORIGEM_MANUAL) out.origem = ORIGEM_MANUAL;
    else if (typeof linha.origem === 'string' && linha.origem.startsWith('poder:')) out.origem = linha.origem;
    if (out.origem?.startsWith('poder:')) {
        const porNivel = Number(linha.porNivel);
        if (Number.isFinite(porNivel) && porNivel !== 0) {
            out.porNivel = porNivel;
            if (linha.valorEditado === true) out.valorEditado = true;
        }
        if (linha.oculto === true) out.oculto = true;
    }
    if (linha.ativo === false || out.oculto) out.ativo = false;
    return out;
}

export function ehManual(linha) {
    return linha?.origem === ORIGEM_MANUAL;
}

/** Linhas inválidas, de campo desconhecido ou com valor zero são descartadas. */
export function normalizarLog(arr) {
    if (!Array.isArray(arr)) return [];
    const vistos = new Set();
    const manuais = new Set();
    const out = [];
    arr.forEach(l => {
        const n = normalizarLinha(l);
        if (!n || vistos.has(n.id)) return;
        if (ehManual(n)) {
            if (manuais.has(n.campo)) return;
            manuais.add(n.campo);
        }
        vistos.add(n.id);
        out.push(n);
    });
    return out;
}

// ── Fórmula ──────────────────────────────────────────────────────────────────

export function aplicarIncremento(base, flat = 0, pct = 0) {
    const b = Number(base) || 0;
    return Math.floor((b + (Number(flat) || 0)) * (1 + (Number(pct) || 0) / 100));
}

export function somarIncrementos(log, campo) {
    let flat = 0;
    let pct = 0;
    (log || []).forEach(l => {
        if (!conta(l) || l.campo !== campo || l.tipo === TIPO_DADO) return;
        if (l.tipo === TIPO_PCT) pct += Number(l.valor) || 0;
        else flat += Number(l.valor) || 0;
    });
    return { flat, pct };
}

export function valorComIncrementos(base, log, campo) {
    const { flat, pct } = somarIncrementos(log, campo);
    return aplicarIncremento(base, flat, pct);
}

/** Mesmo cálculo de `incrementar`, para um log que não é o da ficha (ex.: uma besta). */
export function incrementarEm(log, campo, base) {
    return valorComIncrementos(base, log, campo);
}

/**
 * Flat da linha manual para o campo terminar no número digitado, com os outros
 * incrementos do campo mantidos: digitado/(1 + Σpct/100) − base − Σflat.
 * Prefere inteiro; com % que não fecha em inteiro, usa duas casas, arredondando
 * para cima, para o piso da fórmula cair exatamente no digitado.
 * Devolve null quando não há como chegar ao número (base ausente ou fator ≤ 0).
 */
export function calcularFlatManual(digitado, base, log, campo) {
    if (base == null || digitado == null) return null;
    const alvo = Number(digitado);
    const b = Number(base);
    if (!Number.isFinite(alvo) || !Number.isFinite(b)) return null;
    const outros = (log || []).filter(l => l.campo === campo && !ehManual(l));
    const { flat, pct } = somarIncrementos(outros, campo);
    const fator = 1 + pct / 100;
    if (fator <= 0) return null;
    const bruto = alvo / fator - b - flat;
    const fecha = (f) => aplicarIncremento(b, flat + f, pct) === alvo;
    const r = Math.round(bruto);
    for (const f of [r, Math.ceil(bruto), Math.floor(bruto)]) {
        if (fecha(f)) return f === 0 ? 0 : f;
    }
    let dec = Math.ceil(bruto * 100 - 1e-9) / 100;
    for (let i = 0; i < 3 && !fecha(dec); i++) dec = Math.round((dec + 0.01) * 100) / 100;
    return dec;
}

/** Cria, atualiza ou remove (flat 0) a linha manual do campo. Devolve um log novo. */
export function aplicarAjusteManual(log, campo, flat) {
    const atual = normalizarLog(log);
    const idx = atual.findIndex(l => l.campo === campo && ehManual(l));
    const valor = Number(flat);
    if (!Number.isFinite(valor) || valor === 0) {
        if (idx >= 0) atual.splice(idx, 1);
        return atual;
    }
    if (idx >= 0) {
        atual[idx] = { ...atual[idx], tipo: TIPO_FLAT, valor };
        return atual;
    }
    atual.push({ id: novoId(), campo, tipo: TIPO_FLAT, valor, origem: ORIGEM_MANUAL });
    return atual;
}

/** Troca tipo e/ou valor de uma linha. Valor 0 ou inválido remove a linha. */
export function aplicarEdicao(log, id, { tipo, valor, ativo } = {}) {
    const atual = normalizarLog(log);
    const idx = atual.findIndex(l => l.id === id);
    if (idx < 0) return atual;
    const linha = { ...atual[idx] };
    if (tipo !== undefined) linha.tipo = tipo === TIPO_PCT ? TIPO_PCT : (tipo === TIPO_DADO ? TIPO_DADO : TIPO_FLAT);
    if (valor !== undefined) {
        const proximoValor = Number(valor);
        if (linha.porNivel && proximoValor !== linha.valor) linha.valorEditado = true;
        linha.valor = proximoValor;
    }
    if (ativo !== undefined) {
        if (ativo) delete linha.ativo; else linha.ativo = false;
    }
    const n = normalizarLinha(linha);
    if (n) atual[idx] = n;
    else atual.splice(idx, 1);
    return atual;
}

export function camposComIncremento(log) {
    return Array.from(new Set((log || []).map(l => l.campo)));
}

// ── Estado do log ────────────────────────────────────────────────────────────

let _log = [];

export function getIncrementos() {
    return _log.map(l => ({ ...l }));
}

export function setIncrementos(arr) {
    _log = normalizarLog(arr);
}

/** O log vale nos dois modos: Regras e Livre acumulam as mesmas linhas. */
export function incrementosAtivos() {
    return _log;
}

/** Base do livro com a camada de incrementos do campo, se o modo Livre estiver ligado. */
export function incrementar(campo, base) {
    return valorComIncrementos(base, incrementosAtivos(), campo);
}

export function getBonusAtributo(attr) { return bonusAtributoEm(_log, attr); }
export function getBonusMod(attr) { return somaFlat(_log, `mod:${attr}`); }
export function getBonusPericia(nome, attr) { return bonusPericiaEm(_log, nome, attr); }
export function getBonusProdutoCaos() { return somaFlat(_log, 'pericia:Produto-Caos'); }
export function getGrauExtra(nome) { return grauExtraEm(_log, nome); }
export function getBonusAtaque(categoria) { return bonusAtaqueEm(_log, categoria); }
export function getVantagem(nome, attr) { return vantagemEm(_log, nome, attr); }
export function getRdPorTipo() { return rdPorTipoEm(_log); }
/** Defesa dos casos especiais da aba Geral: { 'além de curto': 3 }. */
export function getDefCasosEspeciais() {
    const args = new Set(_log.map(l => partesCampo(l.campo)).filter(p => p?.prefixo === 'def').map(p => p.arg));
    return Object.fromEntries([...args].map(arg => [arg, somaFlat(_log, `def:${arg}`)]).filter(([, v]) => v));
}
/** Argumentos das linhas ligadas de um prefixo: 'desl-modo' → ['Voo', 'Nado']. */
export const argumentosEm = (log, prefixo) => [...new Set((log || []).filter(conta).map(l => partesCampo(l.campo)).filter(p => p?.prefixo === prefixo).map(p => p.arg))];
const argumentosAtivos = prefixo => argumentosEm(_log, prefixo);

/** Casos especiais do deslocamento, já em texto: { 'Em direção à Besta': 'x1.5', 'Depois de atacar': '+4,5 m', Voo: '6 m' }. */
export function getDeslCasosEspeciais() {
    const metros = v => `${String(v).replace('.', ',')} m`;
    const casos = argumentosAtivos('desl').map(arg => {
        const { flat, pct } = somarIncrementos(_log, `desl:${arg}`);
        return [arg, [pct && `x${1 + pct / 100}`, flat && `${flat > 0 ? '+' : ''}${metros(flat)}`].filter(Boolean).join(' ')];
    });
    const modos = argumentosAtivos('desl-modo').map(arg => [arg, metros(somaFlat(_log, `desl-modo:${arg}`))]);
    return Object.fromEntries([...casos, ...modos]);
}
/** Nome da arma que conta com uma raridade a menos (Contrabando). */
export function getItensRaridadeMenor() { return argumentosAtivos('raridade-menos'); }
/** O que o Coronhar soma no dano: a arma Leve soma outra vez. */
export function getDanoCoronhar() {
    return somaFlat(_log.filter(l => l.origem === 'poder:Coronhar'), 'dano:corpo');
}
export function getDadoPorrada() { return 4 + somaFlat(_log, 'porrada:dado'); }
export function getBonusDinheiro() { return somaFlat(_log, 'dinheiro'); }
/** Nomes dos itens que não contam no limite de raridade (Item de Sucata). */
export function getItensSemRaridade() {
    return argumentosAtivos('sem-raridade');
}
export function getBonusReacao(nome) { return somaFlat(_log, `reacao:${nome}`); }
/** Dados a mais (ou a menos) na cura das magias (Voto Puro, Voto Imundo). */
export function getDadosCuraMagia() { return somaDados(_log, 'cura:magia'); }
/** Quem está somando nestes campos: ['Acrescento', 'ajuste manual']. */
export function origensDe(campos) {
    return [...new Set(_log.filter(l => conta(l) && campos.includes(l.campo)).map(l => (l.origem?.startsWith('poder:') ? l.origem.slice(6) : 'ajuste manual')))];
}
/** Dados a mais nos itens de cura (Aplicação Correta). */
export function getDadosCuraItem() { return somaDados(_log, 'cura-item:todos'); }
/** Dano que o Cruel I soma só no ataque escolhido. */
export function getDanoDoAtaque(nome) { return somaFlat(_log, `dano-ataque:${nome}`); }
export function getBonusDanoMagia() { return somaFlat(_log, 'dano:magia'); }
/** O que muda em uma magia, dela e de `todas`: { custo: -2, dt: 2, dado: 1... }. */
export function getBonusMagia(nome) {
    const soma = prefixo => (prefixo === 'dado' ? somaDados : somaFlat)(_log, `magia-${prefixo}:${nome}`)
        + (prefixo === 'dado' ? somaDados : somaFlat)(_log, `magia-${prefixo}:todas`);
    return Object.fromEntries(['custo', 'dt', 'dano', 'dado', 'teste', 'la', 'alcance', 'execucao'].map(p => [p, soma(p)]));
}
/** Pontos que entram (ou saem) de um vital por troca. */
export function getTroca(campo) { return somaFlat(_log, `troca:${campo}`); }
/** LA que o Grimório Arcano guarda; 0 sem o poder. */
export function getLaDoGrimorio() { return somaFlat(_log, 'grimorio:LA'); }
/** Peso de objetos que vêm de poderes e não têm cartão no inventário. */
export function getPesoExtra() { return argumentosAtivos('peso').reduce((soma, arg) => soma + somaFlat(_log, `peso:${arg}`), 0); }
/** RD dos casos especiais da aba Geral: { 'Protegendo aliado': 10 }. */
export function getRdCasosEspeciais() { return Object.fromEntries(argumentosAtivos('rd-caso').map(arg => [arg, somaFlat(_log, `rd-caso:${arg}`)])); }
/** Limites de uma perícia que não são número ("falha automática", "não ouve"). */
export function getAvisosPericia(nome) {
    return Object.entries(EFEITOS_ESTRUTURAIS).filter(([campo, e]) => e.pericia === nome && getEfeitoAtivo(campo)).map(([, e]) => e.aviso);
}
/** Aplica Imóvel, Lento e Caído ao deslocamento já somado. */
export function limitarDeslocamento(valor) {
    if (getEfeitoAtivo('desl-limite:zero')) return 0;
    const v = getEfeitoAtivo('desl-limite:metade') ? valor / 2 : valor;
    return getEfeitoAtivo('desl-limite:caido') ? Math.min(v, 1.5) : v;
}
export function getEfeitoAtivo(campo) { return _log.some(l => l.campo === campo && conta(l)); }

export function adicionarIncremento(campo, tipo, valor) {
    const linha = normalizarLinha({ campo, tipo, valor });
    if (!linha) return null;
    _log.push(linha);
    return { ...linha };
}

/** Remove só a linha pedida. Devolve a linha removida, ou null. */
export function removerIncremento(id) {
    const idx = _log.findIndex(l => l.id === id);
    if (idx < 0) return null;
    const [removida] = _log.splice(idx, 1);
    return { ...removida };
}

export function registrarAjusteManual(campo, flat) {
    _log = aplicarAjusteManual(_log, campo, flat);
    return _log.find(l => l.campo === campo && ehManual(l)) || null;
}

/** Devolve a linha editada (ou null se a edição a removeu). */
export function editarIncremento(id, patch) {
    _log = aplicarEdicao(_log, id, patch);
    const l = _log.find(x => x.id === id);
    return l ? { ...l } : null;
}

export function removerIncrementosDoCampo(campo) {
    const antes = _log.length;
    _log = _log.filter(l => l.campo !== campo);
    return antes - _log.length;
}

// ── Migração dos inputs da aba Configurações ─────────────────────────────────

const LEGADO_RE = /^incr-([a-z]+)-(flat|pct)$/;

export function ehCampoLegado(chave) {
    return LEGADO_RE.test(chave);
}

/**
 * Saves antigos guardavam o bônus em fields['incr-<campo>-flat|pct'].
 * Sem `incrementos` no blob, esses números viram linhas do log.
 * Com `incrementos` no blob, a migração já aconteceu e nada é criado.
 * Nos dois casos a fonte antiga sai de `fields`, para o bônus não contar duas vezes.
 */
export function migrarIncrementosLegados(data) {
    const fieldsOrig = (data && data.fields) || {};
    const fields = {};
    const legado = [];
    Object.entries(fieldsOrig).forEach(([chave, valor]) => {
        const m = chave.match(LEGADO_RE);
        if (!m) {
            fields[chave] = valor;
            return;
        }
        const [, campo, tipo] = m;
        if (!campoValido(campo)) return;
        const n = tipo === TIPO_PCT ? parseFloat(valor) : parseInt(valor, 10);
        if (Number.isFinite(n) && n !== 0) {
            legado.push({ id: `legado_${campo}_${tipo}`, campo, tipo, valor: n });
        }
    });

    if (Array.isArray(data?.incrementos)) {
        return { incrementos: normalizarLog(data.incrementos), fields, migrou: false };
    }
    return { incrementos: normalizarLog(legado), fields, migrou: legado.length > 0 };
}
