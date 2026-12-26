import { test, expect, novaPessoa } from './fixtures.mjs';
import { criarConta, criarFicha, novoEmail } from './helpers.mjs';

test('overlay sem login acompanha nome e vida da ficha sem salvar à mão', async ({ page, browser }) => {
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Vésper');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  const sheetId = new URL(page.url()).searchParams.get('sheetId');

  const overlay = await novaPessoa(browser); // outro navegador, sem conta: como o OBS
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

test('overlay mock: imagens da live trocam o retrato conforme Vida e Mana', async ({ page }) => {
  await page.goto('/ficha/overlay.html?mock=1');
  await page.evaluate(() => localStorage.removeItem('odisseia-live-mock'));
  const enviar = (f) => page.evaluate((f) => new BroadcastChannel('odisseia-overlay').postMessage(f), {
    'personagem-nome': 'Vésper', 'classe-nome': 'Certeiro', 'retrato-url': '/ficha.png',
    'pv-total': '20', 'mana-total': '10', 'pv-atual': '20', 'mana-atual': '10', ...f });
  await enviar({});
  const retrato = page.locator('#ov-retrato');
  await expect(retrato).toHaveCSS('background-image', /ficha\.png/);

  await page.getByRole('button', { name: 'Imagens da live' }).click();
  const popup = page.getByRole('dialog', { name: 'Imagens da live' });
  for (const nome of ['retrato', 'machucado', 'desconcentrado', 'alquebrado', 'inconsciente']) {
    await popup.locator(`input[name="${nome}"]`).fill(`/${nome}.png`);
  }
  await popup.getByRole('button', { name: 'Salvar' }).click();
  await expect(popup).toBeHidden();
  await expect(retrato).toHaveCSS('background-image', /\/retrato\.png/);

  // Prioridade: inconsciente > machucado > alquebrado > desconcentrado.
  const casos = [
    [{ 'mana-atual': '5' }, 'desconcentrado'],
    [{ 'mana-atual': '0' }, 'alquebrado'],
    [{ 'pv-atual': '10' }, 'machucado'],
    [{ 'pv-atual': '10', 'mana-atual': '5' }, 'machucado'],   // machucado vence desconcentrado
    [{ 'pv-atual': '10', 'mana-atual': '0' }, 'machucado'],   // machucado vence alquebrado
    [{ 'pv-atual': '20', 'mana-atual': '0' }, 'alquebrado'],  // alquebrado vence desconcentrado
    [{ 'pv-atual': '0', 'mana-atual': '0' }, 'inconsciente'], // inconsciente vence todos
  ];
  for (const [f, img] of casos) {
    await enviar(f);
    await expect(retrato).toHaveCSS('background-image', new RegExp(`/${img}\\.png`));
  }

  // Sem barra de Vida: a Mana conta como Vida (metade = machucado, zero = inconsciente).
  await enviar({ 'pv-total': '0', 'pv-atual': '0', 'mana-atual': '5' });
  await expect(retrato).toHaveCSS('background-image', /\/machucado\.png/);
  await enviar({ 'pv-total': '0', 'pv-atual': '0', 'mana-atual': '0' });
  await expect(retrato).toHaveCSS('background-image', /\/inconsciente\.png/);

  // Caso sem imagem: vale o caso seguinte (inconsciente vazio → machucado, pois Vida 0 também é metade ou menos).
  await page.getByRole('button', { name: 'Imagens da live' }).click();
  await popup.locator('input[name="inconsciente"]').fill('');
  await popup.getByRole('button', { name: 'Salvar' }).click();
  await expect(retrato).toHaveCSS('background-image', /\/machucado\.png/);
});

test('overlay mock: moldura por link troca o anel; vazia volta à rasgada', async ({ page }) => {
  await page.goto('/ficha/overlay.html?mock=1');
  await page.evaluate(() => new BroadcastChannel('odisseia-overlay').postMessage({ 'personagem-nome': 'Vésper' }));
  const anel = () => page.locator('#ov-moldura').evaluate(el => {
    const s = getComputedStyle(el, '::before');
    return s.backgroundImage + ' ' + s.filter;
  });
  const popup = page.getByRole('dialog', { name: 'Imagens da live' });
  const trocar = async (link) => {
    await page.getByRole('button', { name: 'Imagens da live' }).click();
    await popup.locator('input[name="moldura"]').fill(link);
    await popup.getByRole('button', { name: 'Salvar' }).click();
    await expect(popup).toBeHidden();
  };
  await trocar('/moldura.gif');
  expect(await anel()).toContain('/moldura.gif');
  expect(await anel()).not.toContain('#rasgo');
  await trocar('');
  expect(await anel()).toMatch(/^none .*#rasgo/);
});

test('imagens da live gravam na ficha e o save da ficha não apaga', async ({ page, context }) => {
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Joe');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  await expect(page.locator('#ficha-carga')).toHaveCount(0, { timeout: 25_000 });
  const sheetId = new URL(page.url()).searchParams.get('sheetId');

  const overlay = await context.newPage();
  await overlay.goto(`/ficha/overlay.html?sheetId=${sheetId}`);
  await overlay.getByRole('button', { name: 'Imagens da live' }).click();
  const popup = overlay.getByRole('dialog', { name: 'Imagens da live' });
  await popup.locator('input[name="retrato"]').fill('/live.png');
  await popup.getByRole('button', { name: 'Salvar' }).click();
  await expect(popup).toBeHidden();
  const retrato = overlay.locator('#ov-retrato');
  await expect(retrato).toHaveCSS('background-image', /\/live\.png/);

  // O save da ficha regrava data; as imagens da live continuam lá.
  await page.locator('input[data-field="personagem-nome"]').fill('Joe Jyouki');
  await page.locator('input[data-field="personagem-nome"]').dispatchEvent('input');
  await page.click('#manual-save');
  await expect(page.locator('#saved')).toBeVisible();
  await expect(overlay.locator('#ov-nome')).toHaveText('Joe Jyouki'); // o save chegou ao Firestore
  await overlay.reload();
  await expect(overlay.locator('#ov-retrato')).toHaveCSS('background-image', /\/live\.png/);
});

test('overlay mock: no Monstro some a Vida e a Mana recalculada aparece', async ({ page, context }) => {
  await page.goto('/ficha?mock=1');
  const overlay = await context.newPage();
  await overlay.goto('/ficha/overlay.html?mock=1');
  await expect(overlay.locator('#ov-pv-barra')).toBeVisible();

  await page.locator('[data-field="monstro"]').check();
  await expect(overlay.locator('#ov-pv-barra')).toBeHidden();
  const mana = await page.locator('input[data-field="mana-total"]').inputValue();
  await expect(overlay.locator('#ov-mana')).toHaveText(new RegExp(`/${mana}$`));

  await page.locator('[data-field="monstro"]').uncheck();
  await expect(overlay.locator('#ov-pv-barra')).toBeVisible();
});
