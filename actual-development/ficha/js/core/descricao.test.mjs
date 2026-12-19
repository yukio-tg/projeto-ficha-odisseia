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
