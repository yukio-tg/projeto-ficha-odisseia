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

test('overlay: crest só sem retrato; nome comprido corta na última palavra inteira', async ({ page, context }) => {
  await page.goto('/ficha?mock=1'); // a ficha mock é Certeiro, sem retrato
  const overlay = await context.newPage();
  await overlay.goto('/ficha/overlay.html?mock=1');
  const retrato = overlay.locator('#ov-retrato');
  await expect(retrato).toHaveCSS('background-image', /certeiro\.svg/);

  const escrever = async (campo, valor) => {
    const el = page.locator(`input[data-field="${campo}"]`);
    await el.fill(valor);
    await el.dispatchEvent('input');
  };
  await escrever('retrato-url', '/image/odisseia-logo.png');
  await expect(retrato).toHaveCSS('background-image', /odisseia-logo\.png/);

  const longo = 'Aurelianus Maximilianus Constantinopolitano da Silva Pereira de Albuquerque';
  await escrever('personagem-nome', longo);
  const nome = overlay.locator('#ov-nome');
  await expect(nome).not.toHaveText(longo);
  const cortado = await nome.textContent();
  expect(longo.startsWith(cortado + ' ')).toBe(true); // prefixo de palavras inteiras
  expect(await nome.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);

  await escrever('personagem-nome', 'Vésper');
  await expect(nome).toHaveText('Vésper');
});
