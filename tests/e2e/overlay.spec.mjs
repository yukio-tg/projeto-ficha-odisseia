import { test, expect } from './fixtures.mjs';
import { criarConta, criarFicha, novoEmail } from './helpers.mjs';

test('overlay acompanha nome e vida da ficha sem salvar à mão', async ({ page, context }) => {
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Vésper');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  const sheetId = new URL(page.url()).searchParams.get('sheetId');

  const overlay = await context.newPage();
  await overlay.goto(`/ficha/overlay.html?sheetId=${sheetId}`);
  await expect(overlay.locator('#ov-nome')).toHaveText('Vésper');

  // Edição durante a carga é ignorada de propósito; espera a tela de carregamento sair.
  await expect(page.locator('#ficha-carga')).toHaveCount(0, { timeout: 25_000 });
  const pv = page.locator('input[data-field="pv-atual"]');
  // Enquanto a ficha carrega, ela ignora a digitação. Repete até ela marcar "não salvo".
  await expect(async () => {
    await pv.fill('7');
    await pv.dispatchEvent('change');
    await expect(page.locator('#non-saved')).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 15_000 });
  // Sem clicar em salvar: o save rápido (1,5 s) leva o valor ao overlay.
  await expect(overlay.locator('#ov-pv')).toHaveText(/^7\//, { timeout: 10_000 });
});

test('overlay da ficha mock recebe os campos pela outra aba', async ({ page, context }) => {
  await page.goto('/ficha?mock=1');
  const overlay = await context.newPage();
  await overlay.goto('/ficha/overlay.html?mock=1');
  await expect(overlay.locator('#ov-nome')).toHaveText('Vésper');

  const mana = page.locator('input[data-field="mana-atual"]');
  await mana.fill('5');
  await mana.dispatchEvent('input');
  await expect(overlay.locator('#ov-mana')).toHaveText(/^5\//);
});
