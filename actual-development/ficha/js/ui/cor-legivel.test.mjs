import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corLegivel, contrasteRGB, hexToRgb, hslToRgb, rgbToHsl, rgbToHex } from '../../../js/theme-palette.js';

const papeis = { claro: hexToRgb('#dcc890'), escuro: hexToRgb('#2a2f45') };

test('corLegivel: cor que já contrasta fica igual', () => {
    const marrom = hexToRgb('#42200a');
    assert.equal(corLegivel(marrom, papeis.claro), marrom);
});

test('corLegivel: garante o contraste e mantém o matiz', () => {
    for (const papel of Object.values(papeis)) {
        for (const hex of ['#42200a', '#0b1f4a', '#e0c890', '#1f6f5a', '#ffffff', '#000000']) {
            const saida = corLegivel(hexToRgb(hex), papel);
            assert.ok(contrasteRGB(saida, papel) >= 4.5, `${hex} -> ${rgbToHex(saida)}`);
        }
    }
    assert.ok(Math.abs(rgbToHsl(corLegivel(hexToRgb('#0b1f4a'), papeis.escuro)).h - rgbToHsl(hexToRgb('#0b1f4a')).h) < 1);
});

test('hslToRgb desfaz rgbToHsl', () => {
    for (const hex of ['#42200a', '#4a7cb5', '#808080']) assert.equal(rgbToHex(hslToRgb(rgbToHsl(hexToRgb(hex)))), hex);
});
