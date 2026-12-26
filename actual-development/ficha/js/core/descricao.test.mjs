import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarDescricao } from './descricao.js';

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
