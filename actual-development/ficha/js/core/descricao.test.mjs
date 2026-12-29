import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarDescricao, comFormatoDoLivro } from './descricao.js';

test('formatarDescricao: parágrafos e tópicos com hífen', () => {
    assert.equal(
        formatarDescricao('Intro:\n- um\n- dois\nFim.'),
        '<p>Intro:</p><ul><li>um</li><li>dois</li></ul><p>Fim.</p>'
    );
    assert.equal(formatarDescricao('- só tópico'), '<ul><li>só tópico</li></ul>');
    assert.equal(formatarDescricao('-sem espaço não é tópico'), '<p>-sem espaço não é tópico</p>');
    assert.equal(formatarDescricao(''), '');
    assert.equal(formatarDescricao('<b>x</b>'), '<p>&lt;b&gt;x&lt;/b&gt;</p>');
});

test('formatarDescricao: dados viram ícones e **negrito**', () => {
    assert.equal(formatarDescricao('DT 1d10 + nível'), '<p>DT <span class="dado-fonte" data-level="4">d10</span> + nível</p>');
    assert.equal(formatarDescricao('role 2D6 e d20'),
        '<p>role <span class="dado-fonte" data-level="2"><span class="dado-mult">2</span>d6</span> e <span class="dado-fonte">d20</span></p>');
    assert.equal(formatarDescricao('d100, adm3 e 1d7 ficam'), '<p>d100, adm3 e 1d7 ficam</p>');
    assert.equal(formatarDescricao('Recebe **+2** em testes'), '<p>Recebe <strong>+2</strong> em testes</p>');
});

test('formatarDescricao: *itálico*, junto com negrito e tópicos', () => {
    assert.equal(formatarDescricao('seja *Esquivar*.'), '<p>seja <em>Esquivar</em>.</p>');
    assert.equal(formatarDescricao('*a* e *b c*'), '<p><em>a</em> e <em>b c</em></p>');
    assert.equal(formatarDescricao('***x***'), '<p><strong><em>x</em></strong></p>');
    assert.equal(formatarDescricao('*a **b** c*'), '<p><em>a <strong>b</strong> c</em></p>');
    assert.equal(formatarDescricao('* **Dano:** a *b*'), '<ul><li><strong>Dano:</strong> a <em>b</em></li></ul>');
    assert.equal(formatarDescricao('2 * 3 * 4, 2*3*4 e nota*'), '<p>2 * 3 * 4, 2*3*4 e nota*</p>');
});

test('recursos: a sigla, o número e as palavras dela saem juntos na cor do recurso', () => {
    // [pm:8 PM] = trecho colorido; os dados voltam a ser texto
    const marcado = t => formatarDescricao(t).replace(/<span class="(?:dado-[^"]*)"[^>]*>|<\/?p>/g, '').replace(/<span class="recurso" data-recurso="(\w+)">/g, '[$1:').replace(/(?:<\/span>)+/g, m => (m.length ? ']' : ''))
        .replace(/(\[[^\]]*)\](?=[^[]*\])/g, '$1');
    assert.equal(marcado('ao custo de 8 PM, pode atacar 2 alvos'), 'ao custo de [pm:8 PM], pode atacar 2 alvos');
    assert.equal(marcado('Pagando 10 PM máximos e -10 PV temporários'), 'Pagando [pm:10 PM máximos] e [pv:-10 PV temporários]');
    assert.equal(marcado('+10 pontos de FÉ totais, pontos totais de FÉ em +25%'), '[fe:+10 pontos de FÉ totais], [fe:pontos totais de FÉ em +25%]');
    assert.equal(marcado('20% de seus PM máximos, 1 ponto de mana'), '[pm:20% de seus PM máximos], [pm:1 ponto de mana]');
    assert.equal(marcado('+5 PT, LA 2, Limite Arcano para 20, 10 de RD'), '[pt:+5 PT], [la:LA 2], [la:Limite Arcano para 20], [rd:10 de RD]');
    assert.equal(marcado('1 ponto de FÉ, PM em mais 10, +5 no LA, 2 pontos em RD, recupera 10 de vida'), '[fe:1 ponto de FÉ], [pm:PM em mais 10], [la:+5 no LA], [rd:2 pontos em RD], recupera [pv:10 de vida]');
    assert.equal(marcado('Entre Pontos de Mana ou Pontos de Fé, o seu PM não muda o LA dele'), 'Entre [pm:Pontos de Mana] ou [fe:Pontos de Fé], o seu [pm:PM] não muda o [la:LA] dele');
    assert.equal(marcado('5 PV e 3 PM 2 vezes'), '[pv:5 PV] e [pm:3 PM] 2 vezes');
    assert.equal(marcado('vai la 2 vezes, pm, sua vida, testes de Fé, FEITO, PVC'), 'vai la 2 vezes, pm, sua vida, testes de Fé, FEITO, PVC');
    assert.match(formatarDescricao('recupera 2d8+3 PV'), /^<p>recupera <span class="recurso" data-recurso="pv"><span class="dado-fonte dado-cola-depois" data-level="3">.*d8<\/span>\+3 PV<\/span><\/p>$/);
    assert.match(formatarDescricao('**8 PM**'), /<strong><span class="recurso" data-recurso="pm">8 PM<\/span><\/strong>/);
});

test('dados: o sinal da conta fica colado, sem mexer no travessão', () => {
    const texto = t => formatarDescricao(t).replace(/<[^>]+>|\u2060/g, '');
    assert.equal(texto('ataques em + 1d4 mágico'), 'ataques em +d4 mágico');
    assert.equal(texto('2d6 + 6 e 3d8+3 + FOR de dano'), '2d6+6 e 3d8+3+FOR de dano');
    assert.equal(texto('5 - 1d6, - 1d8'), '5-d6, -d8');
    assert.equal(texto('Golpe - 1d6 de dano'), 'Golpe - d6 de dano');
    assert.match(formatarDescricao('+1d4'), /\+<span class="dado-fonte dado-cola-antes" data-level="1">d4/);
});

test('comFormatoDoLivro: cópia antiga ganha o formato do livro; texto mexido pelo jogador fica', () => {
    const livro = 'Intro.\n\n- **A:** um\n- **B:** dois';
    assert.equal(comFormatoDoLivro('Intro.\n\nA: um\n\nB: dois', livro), livro);
    assert.equal(comFormatoDoLivro('Intro. A: três B: dois', livro), 'Intro. A: três B: dois');
    assert.equal(comFormatoDoLivro('Intro. **A:** um B: dois', livro), 'Intro. **A:** um B: dois');
    assert.equal(comFormatoDoLivro(undefined, livro), undefined);
});
