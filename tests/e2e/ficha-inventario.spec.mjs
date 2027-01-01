// A bolsa salva e volta igual: ordem, quadros, estado, Deusa da Fonte, e a armadura não soma em dobro.
import { test, expect } from './fixtures.mjs';
import { abrirFichaDireto, novoEmail } from './helpers.mjs';

const porItem = async (page, nome) => {
  await page.locator('.bolsa > .busca input').fill(nome);
  await page.locator(`.bolsa .achados [data-n="${nome}"]`).click();
};
const linha = (page, nome) => page.locator('.bolsa .linha', { has: page.locator(`.nome:text-is("${nome}")`) });
const quadros = page => page.locator('.bolsa [data-quadro]').evaluateAll(qs => qs.map(q => q.dataset.quadro));
const defesa = async page => Number(await page.locator('[data-field="defesa"]').inputValue());

test('itens, quadros e Fonte voltam iguais depois de salvar e recarregar', async ({ page }) => {
  await abrirFichaDireto(page, 'Bolsa', novoEmail('bolsa'));
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
  await page.waitForTimeout(1500);
  await page.locator('.sidebar [data-tab="inventario"]').click();
  for (const nome of ['Faca', 'Armadura Leve', 'Fonte']) await porItem(page, nome);

  // Ferramentas sobe para antes de Consumíveis, pelo teclado
  await page.locator('[data-quadro="ferramentas"] .quadro-alca').press('ArrowUp');
  expect(await quadros(page)).toEqual(['armas', 'protecoes', 'ferramentas', 'consumiveis']);

  const def0 = await defesa(page);
  await linha(page, 'Armadura Leve').click();
  await page.locator('.papel [data-m="veste"]').click();
  await expect.poll(() => defesa(page)).toBe(def0 + 5);
  await page.locator('.papel [data-m="anulado"]').click();
  await page.locator('.papel .fechar').click();

  await linha(page, 'Fonte').click();
  await page.locator('.papel .escolhe-deusa').click();
  await page.locator('.b-deusas [data-d="nixya"]').click();
  await expect(page.locator('.papel')).toHaveAttribute('data-deusa', 'nixya');

  await page.evaluate(() => document.getElementById('manual-save').click());
  await expect(page.locator('#saved')).toBeVisible();
  await page.reload();
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
  await page.waitForTimeout(2000);
  await page.locator('.sidebar [data-tab="inventario"]').click();

  expect(await quadros(page)).toEqual(['armas', 'protecoes', 'ferramentas', 'consumiveis']);
  await expect(page.locator('.bolsa .item .nome')).toHaveText(['Faca', 'Armadura Leve', 'Fonte']);
  await expect(linha(page, 'Armadura Leve')).toContainText('vestindo');
  await expect(linha(page, 'Armadura Leve')).toContainText('anulado');
  await expect(linha(page, 'Fonte')).toContainText('de Nixya');
  expect(await defesa(page)).toBe(def0 + 5);
  const ataques = await page.locator('.combat-card--ataque .combat-card__name-input').evaluateAll(is => is.map(i => i.value));
  expect(ataques.filter(n => n === 'Faca')).toHaveLength(1);
  await expect(page.locator('[data-field="inv-atual"]')).toHaveValue('4');
});
