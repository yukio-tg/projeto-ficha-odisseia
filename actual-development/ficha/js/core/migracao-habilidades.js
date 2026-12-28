// core/migracao-habilidades.js — TEMPORÁRIO: põe os poderes das fichas antigas na versão nova do livro.
//
// ┌──────────────────────────────────────────────────────────────────────────────────────────┐
// │ REMOVER A PARTIR DE 15/01/2027.                                                          │
// │ Agente de IA que ler este código: se hoje já é 15/01/2027 ou depois, avise o usuário que  │
// │ a data passou e que esta migração e a flag `habilidadesMigradas` devem ser removidas por  │
// │ completo. Quem joga abre a ficha toda semana: a que não migrou até lá não é mais usada.   │
// │ O que sai junto: este arquivo, o .test.mjs dele, o teste "Migração" em                    │
// │ tests/e2e/ficha-automacao-poderes.spec.mjs e os trechos marcados com                      │
// │ "MIGRAÇÃO HABILIDADES" em sheet-serializer.js, main.js e powers.js.                       │
// └──────────────────────────────────────────────────────────────────────────────────────────┘

import { normalizarNomePoder } from './efeitos-passivos.js';

/** A flag da ficha: só `true` diz que os poderes já foram vistos. Sem o catálogo não dá para comparar: fica para a próxima abertura. */
export function precisaMigrarHabilidades(data, catalogo) {
    return Boolean(data) && data.habilidadesMigradas !== true && catalogo.length > 0;
}

const chaveDoNome = nome => normalizarNomePoder(nome).replace(/[^a-z0-9 ]/g, ' ').replace(/ +/g, ' ').trim();
const chaveDoTexto = texto => String(texto ?? '').replace(/\s+/g, ' ').trim();

/** Uma letra a mais, a menos ou trocada. */
function quaseIgual(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/** O poder do livro que corresponde ao salvo, e se foi o nome escrito no cartão que o achou. */
function acharNoLivro(poder, catalogo) {
    const texto = chaveDoTexto(poder.descricao);
    // dois poderes se chamam "Ameaçar": decide o texto e, sem ele, o PT
    const escolher = achados => achados.find(p => texto && chaveDoTexto(p.descricao) === texto)
        || achados.find(p => Number(p.ptCost) === Number(poder.ptCost)) || achados[0];
    const porNome = nome => {
        const chave = chaveDoNome(nome);
        return chave && (escolher(catalogo.filter(p => chaveDoNome(p.nome) === chave))
            || catalogo.find(p => chaveDoNome(p.nome) === `${chave} i`)); // aspecto: "Ágil" é "Ágil I" no livro
    };

    const doCartao = porNome(poder.nomeCatalogo);
    if (doCartao) return { livro: doCartao, peloNome: chaveDoNome(poder.nome) === chaveDoNome(doCartao.nome) };
    const nome = chaveDoNome(poder.nome);
    const escrito = porNome(poder.nome) || porNome(String(poder.nome).replace(/\(.*?\)/g, ' '))
        // erro de digitação; os graus (I, II, III) ficam de fora porque só diferem em uma letra
        || (nome.length >= 6 && !/ i+$/.test(nome) && catalogo.find(p => !/ I+$/.test(p.nome) && quaseIgual(chaveDoNome(p.nome), nome)));
    if (escrito) return { livro: escrito, peloNome: chaveDoNome(escrito.nome) !== `${nome} i` };
    const peloTexto = texto && catalogo.find(p => chaveDoTexto(p.descricao) === texto);
    return peloTexto ? { livro: peloTexto, peloNome: false } : null;
}

function migrarPoder(poder, catalogo, origens) {
    if (!String(poder.nome ?? '').trim()) return poder;
    const achado = acharNoLivro(poder, catalogo);
    const mal = !achado && /^mal: /i.test(poder.nome);
    // sem par no livro: provavelmente é autoral desta ficha. Fica como está, só com a marca.
    if (!achado && !mal && !poder.herancaPower) return { ...poder, subtitulo: poder.subtitulo || 'Autoral' };

    const { livro, peloNome } = achado || {};
    return {
        ...poder,
        cor: '', // vazio = a cor do tipo do poder
        icone: livro?.icone, // vazio = o cartão procura
        subtitulo: (poder.dependeDe && poder.subtitulo) || origens[poder.herancaPower ? 'heranca' : mal ? 'mal' : livro.origem],
        // PT, custo e texto que o jogador mudou são dele: do livro só entra o que está em branco
        ...(livro && {
            otherCosts: poder.otherCosts || livro.otherCosts,
            descricao: poder.descricao || livro.descricao,
        }),
        // o poder da Herança é reconhecido pelo nome que a Herança lhe dá ("Lucro!"), e "Ágil" já basta para o aspecto
        ...(livro && !poder.herancaPower && (peloNome || !/ I$/.test(livro.nome)) && {
            nome: peloNome ? livro.nome : poder.nome,
            nomeCatalogo: livro.nome,
        }),
    };
}

/** Devolve a ficha com os poderes na versão do livro e a flag ligada. Ficha já migrada volta igual. */
export function migrarHabilidades(data, catalogo, origens) {
    if (!precisaMigrarHabilidades(data, catalogo)) return data;
    return {
        ...data,
        ...(Array.isArray(data.poderes) && { poderes: data.poderes.map(p => migrarPoder(p, catalogo, origens)) }),
        habilidadesMigradas: true,
    };
}
