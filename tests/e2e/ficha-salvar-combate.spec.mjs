// O que o jogador muda no Combate volta igual depois de Salvar e recarregar, e o que ele apaga sai do banco.
import { test, expect } from './fixtures.mjs';
import { criarConta, criarFicha, novoEmail } from './helpers.mjs';

async function abrirFichaNova(page) {
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Salvar');
  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  await esperarFicha(page);
}

async function camposGravados(page) {
  const id = new URL(page.url()).searchParams.get('sheetId');
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-odisseia/databases/(default)/documents/sheets/${id}`,
    { headers: { Authorization: 'Bearer owner' } });
  return JSON.stringify((await r.json()).fields.data);
}

async function esperarFicha(page) {
  await expect(page.locator('#ataques-container .combat-card--ataque').first()).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1200); // cálculos da abertura (600 ms)
}

const irPara = (page, aba) => page.evaluate((a) => document.querySelector(`#tabs li[data-tab="${a}"]`).click(), aba);

async function salvar(page) {
  await page.evaluate(() => document.getElementById('manual-save').click());
  await expect(page.locator('#saved')).toBeVisible();
  await page.waitForTimeout(300);
}

test('caso especial, Ataque de Oportunidade e Porrada editados voltam iguais; ataque excluído sai do banco', async ({ page }) => {
  await abrirFichaNova(page);

  await irPara(page, 'geral');
  await page.click('[data-target="defesa-specials"]');
  const linha = page.locator('#defesa-specials .cstat-special-row').last();
  await linha.locator('.cstat-type-input').fill('contra magia');
  await linha.locator('.cstat-val-input').fill('14');

  await irPara(page, 'combate');
  const oportunidade = page.locator('.combat-card--oportunidade');
  await oportunidade.locator('.combat-card__chevron').click();
  await oportunidade.locator('.reacao-desc-vista').click();
  await oportunidade.locator('textarea').fill('Texto do jogador');

  const porrada = page.locator('[data-is-porrada]');
  await porrada.locator('.combat-card__chevron').click();
  await porrada.locator('[data-visor="dano"]').fill('2d6+9');
  await porrada.locator('.ataque-attr').selectOption('CON');

  await page.click('#add-ataque-btn');
  const extra = page.locator('#ataques-container .combat-card--ataque').last();
  await extra.locator('.combat-card__chevron').click();
  await extra.locator('.combat-card__name-input').fill('Descartado');
  await salvar(page);
  expect(await camposGravados(page)).toContain('Descartado');

  await page.locator('#ataques-container .combat-card--ataque').last().locator('.combat-card__excluir').click();
  await page.locator('#ataques-container .combat-card--ataque').last().locator('.combat-card__excluir').click();
  await expect(page.locator('#non-saved')).toBeVisible();
  await salvar(page);
  const gravado = await camposGravados(page);
  expect(gravado).not.toContain('Descartado');
  expect(gravado).not.toContain('"nova"');

  await page.reload();
  await esperarFicha(page);
  await expect(linha.locator('.cstat-type-input')).toHaveValue('contra magia');
  await expect(linha.locator('.cstat-val-input')).toHaveValue('14');
  await expect(oportunidade.locator('textarea')).toHaveValue('Texto do jogador');
  await expect(porrada.locator('[data-visor="dano"]')).toHaveValue('2d6 + 9');
  await expect(porrada.locator('.ataque-attr')).toHaveValue('CON');
});

test('com o auto-save desligado, mudar a ficha ainda avisa "não salvo"', async ({ page }) => {
  await abrirFichaNova(page);
  await page.evaluate(() => document.getElementById('autosave-switch').click());
  await irPara(page, 'combate');
  await page.click('#add-ataque-btn');
  await expect(page.locator('#non-saved')).toBeVisible();
});

test('quadros empilham todos em uma coluna, abrir cartão não os move, e a escolha volta ao recarregar', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await abrirFichaNova(page);
  await irPara(page, 'combate');
  const colunas = () => page.evaluate(() => [...document.querySelectorAll('.combate-coluna')].map((c) => [...c.children].map((q) => q.id)));
  const arrastar = async (quadro, x, y) => {
    const alca = page.locator(`#${quadro} .quadro-alca`);
    await alca.scrollIntoViewIfNeeded();
    const a = await alca.boundingBox();
    const area = await page.locator('.combate-quadros').boundingBox();
    await page.mouse.move(a.x + 5, a.y + 5);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width * x, y ?? a.y + 5, { steps: 10 });
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.waitForTimeout(300);
  };

  await page.locator('#quadro-bonus-onus .quadro-alca').press('ArrowLeft');
  await arrastar('quadro-condicoes', 0.25, 860);
  const empilhados = await colunas();
  expect(empilhados[0]).toHaveLength(4);
  expect(empilhados[1]).toEqual([]);

  await page.locator('.combat-card--oportunidade .combat-card__chevron').click();
  for (let i = 0; i < 6; i++) await page.click('#add-ataque-btn');
  expect(await colunas()).toEqual(empilhados);

  await salvar(page);
  await page.reload();
  await esperarFicha(page);
  await irPara(page, 'combate');
  expect(await colunas()).toEqual(empilhados);

  await arrastar('quadro-ataques', 0.75);
  expect((await colunas())[1]).toEqual(['quadro-ataques']);
});

test('habilidade guarda coluna, ícone, custo, cor escolhida e a paleta criada', async ({ page }) => {
  await abrirFichaNova(page);
  await irPara(page, 'habilidades');
  const colunas = page.locator('.powers-coluna');
  for (const nome of ['Primeira', 'Segunda']) {
    await page.locator('.power-searchbox input').fill(nome);
    await page.click('#btn-add-power');
  }
  await colunas.nth(0).locator('.ataque-alca').focus();
  await page.keyboard.press('ArrowRight');
  await expect(colunas.nth(1).locator('.card-power')).toHaveCount(2);

  await colunas.nth(1).locator('.power-icone').first().click();
  await page.locator('.paleta-nova input').fill('#0bd3c0');
  await expect(page.locator('.paleta-criada')).toHaveCount(1);
  await page.locator('.paleta-busca').fill('dragão');
  await page.locator('.paleta-icone[data-icone="dragon-head"]').click();
  const custos = colunas.nth(1).locator('.other-costs-input');
  await custos.first().fill('(8)');
  await custos.last().fill('2 PV');
  await custos.last().blur();
  await expect(custos.first()).toHaveValue('8 PM');
  const origens = colunas.nth(1).locator('.power-origem');
  await origens.first().fill('Presente da Lua');

  await salvar(page);
  await page.reload();
  await esperarFicha(page);
  await irPara(page, 'habilidades');
  await expect(colunas.nth(0).locator('.card-power')).toHaveCount(0);
  await expect(colunas.nth(1).locator('.card-power').first()).toHaveAttribute('data-cor', '#0bd3c0');
  await expect(colunas.nth(1).locator('.card-power').first()).toHaveAttribute('data-icone', 'dragon-head');
  await expect(custos.first()).toHaveValue('8 PM');
  await expect(custos.last()).toHaveValue('2 PV');
  await expect(origens.first()).toHaveValue('Presente da Lua');
  await expect(colunas.nth(1).locator('.power-custo').last()).toHaveAttribute('data-recurso', 'pv');
  await colunas.nth(1).locator('.power-icone').last().click();
  await expect(page.locator('.paleta-criada')).toHaveCount(1);
});

test('Defesa e RD mostram o valor com esquiva, bloqueio e brecha', async ({ page }) => {
  await abrirFichaNova(page);
  await irPara(page, 'combate');
  for (const nome of ['Esquivar', 'Brecha']) {
    await page.click('#add-reacao-btn');
    const campo = page.locator('.combat-card--reacao .combat-card__name-input').last();
    await campo.fill(nome);
    await campo.press('Tab');
  }
  await page.locator('[data-field^="brecha-pontos-"]').evaluate((el) => {
    el.value = '5';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const brecha = page.locator('[data-reacoes="rd"] [data-tema="brecha"]');
  await expect(brecha).toHaveText('5');

  await salvar(page);
  await page.reload();
  await esperarFicha(page);
  await expect(brecha).toHaveText('5');
  await expect(brecha).toHaveAttribute('title', 'Gastando toda a Brecha (5)');
});
