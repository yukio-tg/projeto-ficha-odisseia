import assert from 'node:assert/strict';
import { enquadrar, normalizarRetrato } from './retrato-estado.js';

// sem save: retrato padrão
assert.deepEqual(normalizarRetrato(undefined), { z: 1, fx: 50, fy: 50, r: 0, m: 'classica' });
// save da Geral em blocos: o deslocamento antigo vira foco, o resto é mantido
assert.deepEqual(normalizarRetrato({ z: 2, x: 10, y: 0, r: 50 }), { z: 2, fx: 40, fy: 50, r: 50, m: 'classica' });
assert.equal(normalizarRetrato({ m: 'arcana' }).m, 'arcana');
assert.equal(normalizarRetrato({ m: 'xyz' }).m, 'classica'); // tipo desconhecido volta à padrão
assert.equal(normalizarRetrato({ m: 'martelada' }).m, 'classica'); // a Cravejada saiu
assert.equal(normalizarRetrato({ m: 'nenhuma' }).m, 'nenhuma');
assert.equal(normalizarRetrato({ r: 400 }).r, 100);

// foco: qualquer ponto da imagem (0..100%), limitado; o deslocamento antigo nos extremos vira as bordas
assert.deepEqual(enquadrar({ z: 9, fx: 150, fy: -3 }), { z: 3, fx: 100, fy: 0 });
assert.deepEqual(enquadrar({ z: 2, x: 50, y: -50 }), { z: 2, fx: 0, fy: 100 });
assert.deepEqual(enquadrar({ z: 1, x: 20, y: 0 }), { z: 1, fx: 50, fy: 50 }); // sem zoom o deslocamento antigo não existia
console.log('ok');
