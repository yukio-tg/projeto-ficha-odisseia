import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHEET_THEME_PRESETS, CORES_DEUSA, corLegivel, coresDaCarta, coresDaMagia, contrasteRGB, hexToRgb, hslToRgb, rgbToHsl, rgbToHex } from '../../../js/theme-palette.js';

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

test('coresDaMagia: textos e acentos se leem nos cartões, qualquer que seja o Fundo', () => {
    const fundos = [...SHEET_THEME_PRESETS.filter(t => t.hex).map(t => t.hex[0]), '#000000', '#ffffff', '#808080', '#c02020', '#1a0d02'];
    for (const fundo of fundos) {
        const cores = coresDaMagia(hexToRgb(fundo), { '--gold0': hexToRgb('#8a5e10'), '--mana1': hexToRgb('#1c108a') });
        for (const v of ['--ink0', '--ink1', '--ink2', '--ink3', '--gold0', '--mana1']) {
            const c = contrasteRGB(hexToRgb(cores[v]), hexToRgb(cores['--p1']));
            assert.ok(c >= 4.4, `${fundo} ${v} ${c.toFixed(2)}`);
        }
    }
});

test('coresDaCarta: nome, texto, rótulos e recursos se leem em todo cartão de magia, em todo tema', () => {
    const temas = SHEET_THEME_PRESETS.filter(t => t.hex).map(t => t.hex.map(hexToRgb));
    const recursos = { pm: '#1f3bc4', pv: '#ea4545', fe: '#f05fae', la: '#2fa8e0', rd: '#b5651d', pt: '#2e9e4f' };
    const minimos = { '--tinta': 8.9, '--suave': 4.9, '--detalhe': 3.3, '--ferida': 4.4, ...Object.fromEntries(Object.keys(recursos).map(r => [`--recurso-${r}`, 4.4])) };
    for (const [couro, detalhe, papel] of temas) {
        for (const [tipo, deusa] of [['arcanismo'], ['feromancia'], ['teurgia'], ...Object.keys(CORES_DEUSA).map(d => ['teurgia', d])]) {
            const cores = coresDaCarta(tipo, deusa, { couro, papel, detalhe, tinta: hexToRgb('#2a1808') }, recursos);
            for (const [v, minimo] of Object.entries(minimos)) {
                const c = contrasteRGB(hexToRgb(cores[v]), hexToRgb(cores['--face']));
                assert.ok(c >= minimo, `${tipo} ${deusa || ''} ${rgbToHex(couro)} ${v} ${c.toFixed(2)}`);
            }
        }
    }
});
