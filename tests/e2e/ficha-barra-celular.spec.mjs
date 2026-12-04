// Barra de atalhos do celular: padrão, edição, ordem, persistência. E o seletor de visual da aba Combate.
import { test, expect } from './fixtures.mjs';
import { criarConta, criarFicha, novoEmail } from './helpers.mjs';

async function abrir(page, largura = 390) {
  await page.setViewportSize({ width: largura, height: 800 });
  await criarConta(page, novoEmail('barra'));
  await criarFicha(page, 'Barra');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
}

const nomesDaBarra = (page) => page.locator('#mobile-tabs li .mobile-tab-nome').allTextContents();

test('celular: padrão traz Habilidades no lugar de Notas', async ({ page }) => {
  await abrir(page);
  expect(await nomesDaBarra(page)).toEqual(['Ficha', 'Combate', 'Magia', 'Habilidades', 'Mais']);
  await page.click('#mobile-more-btn');
  await expect(page.locator('#mobile-more-sheet [data-tab="anotacoes"]')).toBeVisible();
  await expect(page.locator('#mobile-more-sheet [data-tab="habilidades"]')).toHaveCount(0);
});

test('celular: escolher, ordenar e guardar os atalhos', async ({ page }) => {
  await abrir(page);
  await page.click('#mobile-more-btn');
  await page.click('#mobile-bar-edit-btn');
  const editor = page.getByRole('dialog', { name: 'Barra de atalhos' });
  await expect(editor).toBeVisible();

  // barra cheia: não dá para pôr outra antes de tirar uma
  await expect(editor.locator('[data-lista="fora"] [data-acao="por"]').first()).toBeDisabled();

  await editor.locator('[data-aba="habilidades"] [data-acao="tirar"]').click();
  await editor.locator('[data-aba="anotacoes"] [data-acao="por"]').click();
  await editor.locator('[data-aba="anotacoes"] [data-acao="subir"]').click();
  expect(await nomesDaBarra(page)).toEqual(['Ficha', 'Combate', 'Notas', 'Magia', 'Mais']);

  await editor.getByRole('button', { name: 'Pronto' }).click();
  await expect(editor).toBeHidden();

  // o atalho novo abre a aba
  await page.locator('#mobile-tabs [data-tab="anotacoes"]').click();
  await expect(page.locator('#tab-anotacoes')).toHaveClass(/active/);

  // continua depois de recarregar
  await page.reload();
  await expect(page.locator('input[data-field="pv-total"][data-calculado]')).toHaveCount(1);
  expect(await nomesDaBarra(page)).toEqual(['Ficha', 'Combate', 'Notas', 'Magia', 'Mais']);

  // restaurar o padrão
  await page.click('#mobile-more-btn');
  await page.click('#mobile-bar-edit-btn');
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  expect(await nomesDaBarra(page)).toEqual(['Ficha', 'Combate', 'Magia', 'Habilidades', 'Mais']);
});

test('celular: aba fora da barra acende o botão Mais', async ({ page }) => {
  await abrir(page);
  await page.click('#mobile-more-btn');
  await page.locator('#mobile-more-sheet [data-tab="inventario"]').click();
  await expect(page.locator('#mobile-more-btn')).toHaveClass(/active/);
});

test('combate: ícone com gradiente próprio, Excluir pequeno e descrição grande', async ({ page }) => {
  await abrir(page, 1280);
  await page.locator('#tabs li[data-tab="combate"]').click();
  await page.click('#add-reacao-btn');
  const nome = page.locator('#reacoes-container .combat-card--reacao:not(.combat-card--oportunidade) .combat-card__name-input').first();
  await nome.fill('Dramatizar');
  await nome.press('Tab');
  const card = page.locator('#reacoes-container .reacao--dramatizar');
  await expect(card).toHaveCount(1);

  // gradiente fixo roxo → rosa, mesmo trocando as cores da ficha
  const gradiente = () => card.locator('.combat-card__header').evaluate(
    (h) => getComputedStyle(h, '::before').backgroundImage);
  const antes = await gradiente();
  expect(antes).toContain('rgb(168, 85, 247)');
  expect(antes).toContain('rgb(236, 72, 153)');
  await page.evaluate(() => document.documentElement.style.setProperty('--gold1', '#00aa00'));
  await page.evaluate(() => document.body.style.setProperty('--gold1', '#00aa00'));
  expect(await gradiente()).toBe(antes);

  // abre: Excluir é só um ícone no canto de baixo, longe do botão de abrir/fechar
  if ((await card.locator('.combat-card__header').getAttribute('aria-expanded')) !== 'true') await card.locator('.combat-card__chevron').click();
  const excluir = card.locator('.combat-card__excluir');
  await expect(excluir).toBeVisible();
  const caixaCartao = await card.boundingBox();
  const caixaExcluir = await excluir.boundingBox();
  const caixaSeta = await card.locator('.combat-card__chevron').boundingBox();
  expect(caixaExcluir.width).toBeLessThanOrEqual(40);
  expect(caixaExcluir.y - caixaSeta.y).toBeGreaterThan(150);
  expect(caixaExcluir.y + caixaExcluir.height).toBeLessThanOrEqual(caixaCartao.y + caixaCartao.height);
  // a descrição ocupa a largura do cartão e fica acima do Excluir
  const caixaDesc = await card.locator('[data-field^="reacao-desc"]').boundingBox();
  expect(caixaDesc.height).toBeGreaterThan(150);
  expect(caixaDesc.width).toBeGreaterThan(caixaCartao.width - 40);
  expect(caixaDesc.y + caixaDesc.height).toBeLessThanOrEqual(caixaExcluir.y + 2);
});

test('combate: números das reações grandes e espaço antes de Ações por Rodada', async ({ page }) => {
  await abrir(page, 1280);
  await page.locator('#tabs li[data-tab="combate"]').click();
  await page.click('#add-reacao-btn');
  const nome = page.locator('#reacoes-container .combat-card--reacao:not(.combat-card--oportunidade) .combat-card__name-input').first();
  await nome.fill('Bloquear');
  await nome.press('Tab');
  const tamanho = (sel) => page.locator(`#reacoes-container .reacao--bloquear ${sel}`).first()
    .evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(await tamanho('.reacao-stat-chip:not(.reacao-stat-chip--sub) .reacao-stat-chip__valor')).toBeGreaterThanOrEqual(18);
  expect(await tamanho('.reacao-stat-chip--sub .reacao-stat-chip__valor')).toBeGreaterThanOrEqual(14);
  expect(await tamanho('.reacao-stat-chip:not(.reacao-stat-chip--sub) .reacao-stat-chip__valor')).toBeLessThan(26);
  expect(await tamanho('.reacao-stat-chip__label')).toBeGreaterThanOrEqual(10);

  // os números principais ficam no meio do cartão
  const centro = await page.locator('#reacoes-container .reacao--bloquear').first().evaluate((c) => {
    const barra = c.querySelector('.reacao-stats-bar').getBoundingClientRect();
    const chips = [...c.querySelectorAll('.reacao-stat-chip')].map((e) => e.getBoundingClientRect());
    const esq = Math.min(...chips.map((r) => r.left)) - barra.left;
    const dir = barra.right - Math.max(...chips.map((r) => r.right));
    return Math.abs(esq - dir);
  });
  expect(centro).toBeLessThan(4);
  // o fundo dos cartões não tem listras
  const fundo = await page.locator('#reacoes-container .reacao--bloquear').first().evaluate((c) => getComputedStyle(c).backgroundImage);
  expect(fundo).not.toContain('repeating');

  // o bloco "Ações por Rodada" só aparece no nível 8; força a exibição para medir o espaço
  await page.evaluate(() => { document.getElementById('acoes-por-rodada-section').style.display = 'block'; });
  const botao = await page.locator('#add-bonus-onus-btn').boundingBox();
  const titulo = await page.locator('#acoes-por-rodada-section .sh').boundingBox();
  expect(titulo.y - (botao.y + botao.height)).toBeGreaterThanOrEqual(20);
});
