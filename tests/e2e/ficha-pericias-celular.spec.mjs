// Perícias no celular: botões − / + no lugar das bolinhas.
import { test, expect } from './fixtures.mjs';
import { criarConta, criarFicha, novoEmail } from './helpers.mjs';

async function abrir(page) {
  await criarConta(page, novoEmail('peri'));
  await criarFicha(page, 'Peri');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
}

async function irParaPericias(page) {
  if ((page.viewportSize()?.width ?? 1440) <= 600) {
    const direto = page.locator('#tabs li[data-tab="pericias"]');
    if (await direto.isVisible()) await direto.click();
    else {
      await page.click('#mobile-more-btn');
      await page.locator('#mobile-more-sheet [data-tab="pericias"]').click();
    }
  } else {
    await page.locator('#tabs li[data-tab="pericias"]').click();
  }
}

test('celular: perícia sobe e desce de grau com − e +', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await abrir(page);
  await irParaPericias(page);
  const linha = page.locator('#tab-pericias tbody tr[data-idx]').first();
  await expect(linha.locator('.prof-pip').first()).toBeHidden();
  const mais = linha.locator('.prof-step-mais');
  const menos = linha.locator('.prof-step-menos');
  await expect(mais).toBeVisible();
  await expect(menos).toBeDisabled();
  await mais.click();
  await mais.click();
  await expect(linha.locator('.prof-label')).toHaveText('1d6');
  await menos.click();
  await expect(linha.locator('.prof-label')).toHaveText('1d4');
  const box = await mais.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(36);
});

test('desktop: bolinhas continuam e os botões − / + ficam escondidos', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await abrir(page);
  await irParaPericias(page);
  const linha = page.locator('#tab-pericias tbody tr[data-idx]').first();
  await expect(linha.locator('.prof-pip[data-level="1"]')).toBeVisible();
  await expect(linha.locator('.prof-step-mais')).toBeHidden();
});
