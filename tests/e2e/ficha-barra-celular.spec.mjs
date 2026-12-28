// Barra de atalhos do celular: padrão, edição, ordem, persistência. E o seletor de visual da aba Combate.
import { test, expect } from './fixtures.mjs';
import { abrirFichaDireto, novoEmail } from './helpers.mjs';

async function abrir(page, largura = 390) {
  await page.setViewportSize({ width: largura, height: 800 });
  await abrirFichaDireto(page, 'Barra', novoEmail('barra'));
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

test('combate: reação na cor do seu atributo, Excluir pequeno e descrição grande', async ({ page }) => {
  await abrir(page, 1280);
  await page.locator('#tabs li[data-tab="combate"]').click();
  await page.click('#add-reacao-btn');
  const nome = page.locator('#reacoes-container .combat-card--reacao:not(.combat-card--oportunidade) .combat-card__name-input').first();
  await nome.fill('Dramatizar');
  await nome.press('Tab');
  const card = page.locator('#reacoes-container .reacao--dramatizar');
  await expect(card).toHaveCount(1);

  // nome com gradiente na cor do Carisma, mesmo trocando as cores da ficha
  const cores = () => card.evaluate((c) => {
    const valor = (el, prop) => getComputedStyle(el).getPropertyValue(prop).trim();
    return { reacao: valor(c, '--reacao-cor'), carisma: valor(document.documentElement, '--attr-car'),
      nome: getComputedStyle(c.querySelector('.combat-card__name-input')).backgroundImage };
  });
  const antes = await cores();
  expect(antes.reacao).toBe(antes.carisma);
  expect(antes.nome).toContain('linear-gradient');
  await page.evaluate(() => document.documentElement.style.setProperty('--gold1', '#00aa00'));
  await page.evaluate(() => document.body.style.setProperty('--gold1', '#00aa00'));
  expect(await cores()).toEqual(antes);

  // abre: Excluir é só um ícone à direita da descrição, abaixo do botão de abrir/fechar
  if ((await card.locator('.combat-card__header').getAttribute('aria-expanded')) !== 'true') await card.locator('.combat-card__chevron').click();
  const excluir = card.locator('.combat-card__excluir');
  await expect(excluir).toBeVisible();
  await expect(async () => { // espera a animação de abrir
    const caixaCartao = await card.boundingBox();
    const caixaExcluir = await excluir.boundingBox();
    const caixaSeta = await card.locator('.combat-card__chevron').boundingBox();
    expect(caixaExcluir.width).toBeLessThanOrEqual(40);
    expect(caixaExcluir.y - (caixaSeta.y + caixaSeta.height)).toBeGreaterThan(50);
    expect(caixaExcluir.y + caixaExcluir.height).toBeLessThanOrEqual(caixaCartao.y + caixaCartao.height);
    // a descrição aparece inteira, usa a largura do cartão e não encosta no Excluir
    const caixaDesc = await card.locator('.reacao-desc-vista').boundingBox();
    expect(caixaDesc.height).toBeGreaterThan(150);
    expect(caixaDesc.y + caixaDesc.height).toBeLessThanOrEqual(caixaCartao.y + caixaCartao.height);
    expect(caixaDesc.width).toBeGreaterThan(caixaCartao.width - 60);
    expect(caixaDesc.x + caixaDesc.width).toBeLessThanOrEqual(caixaExcluir.x);
  }).toPass({ timeout: 5000 });
});

test('combate: números das reações na linha do nome e espaço depois de Ações por Rodada', async ({ page }) => {
  await abrir(page, 1280);
  await page.locator('#tabs li[data-tab="combate"]').click();
  await page.click('#add-reacao-btn');
  const nome = page.locator('#reacoes-container .combat-card--reacao:not(.combat-card--oportunidade) .combat-card__name-input').first();
  await nome.fill('Bloquear');
  await nome.press('Tab');
  const tamanho = (sel) => page.locator(`#reacoes-container .reacao--bloquear ${sel}`).first()
    .evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  for (const chip of ['.reacao-stat-chip:not(.reacao-stat-chip--sub)', '.reacao-stat-chip--sub']) {
    const valor = await tamanho(`${chip} .reacao-stat-chip__valor`);
    expect(valor).toBeGreaterThanOrEqual(12);
    expect(valor).toBeGreaterThan(await tamanho(`${chip} .reacao-stat-chip__label`)); // o número pesa mais que o rótulo
  }

  // os números ficam na linha do nome, entre ele e o botão de abrir/fechar, sem se sobrepor
  const linha = await page.locator('#reacoes-container .reacao--bloquear').first().evaluate((c) =>
    [c.querySelector('.combat-card__name-input'), ...c.querySelectorAll('.reacao-stat-chip:not([hidden])'), c.querySelector('.combat-card__chevron')]
      .map((e) => e.getBoundingClientRect()).map((r) => ({ esq: r.left, dir: r.right, meio: r.top + r.height / 2 })));
  expect(linha).toHaveLength(4); // nome, RD, CON×2 e o botão
  for (let i = 1; i < linha.length; i++) {
    expect(linha[i].esq).toBeGreaterThanOrEqual(linha[i - 1].dir - 1);
    expect(Math.abs(linha[i].meio - linha[0].meio)).toBeLessThan(4);
  }
  // o fundo dos cartões não tem listras
  const fundo = await page.locator('#reacoes-container .reacao--bloquear').first().evaluate((c) => getComputedStyle(c).backgroundImage);
  expect(fundo).not.toContain('repeating');

  // "Ações por Rodada" fica no topo da aba, sem encostar nos quadros
  const acoes = await page.locator('#acoes-por-rodada-section').boundingBox();
  const quadros = await page.locator('.combate-quadros').boundingBox();
  expect(quadros.y - (acoes.y + acoes.height)).toBeGreaterThanOrEqual(10);
});
