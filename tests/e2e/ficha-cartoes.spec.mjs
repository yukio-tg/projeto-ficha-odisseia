// Cartões da aba Combate (sem "x", Excluir dentro do aberto, Desfazer) e
// cartões que lembram aberto/fechado (itens, magias, poderes, combate), por pessoa.
import { test, expect, novaPessoa } from './fixtures.mjs';
import { abrirFichaDireto, criarContaDireto, excluirCartao, novoEmail } from './helpers.mjs';

async function abrirFichaNova(page, nome, email = novoEmail()) {
  await abrirFichaDireto(page, nome, email);
  await esperarFicha(page);
  return email;
}

async function esperarFicha(page) {
  await expect(page.locator('input[data-field="personagem-nome"]')).toBeVisible();
  // Espera a ficha terminar de carregar: os módulos de combate criam o ataque "Porrada".
  await expect(page.locator('#ataques-container .combat-card--ataque').first()).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(500);
}

async function irPara(page, aba) {
  await page.locator(`.sidebar [data-tab="${aba}"]`).click();
  await expect(page.locator(`#tab-${aba}`)).toBeVisible();
}

async function salvar(page) {
  // Clique por script: outro botão do topo pode cobrir o de salvar enquanto o cabeçalho é redesenhado.
  await page.evaluate(() => document.getElementById('manual-save').click());
  await expect(page.locator('#saved')).toBeVisible();
}

async function recarregar(page) {
  await page.reload();
  await esperarFicha(page);
}

// Lê o que está gravado de verdade no emulador do Firestore (token "owner" do emulador).
async function cartoesGravados(page) {
  const id = new URL(page.url()).searchParams.get('sheetId');
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/demo-odisseia/databases/(default)/documents/sheets/${id}`,
    { headers: { Authorization: 'Bearer owner' } });
  const doc = await r.json();
  return JSON.stringify(doc.fields?.data?.mapValue?.fields?.cartoesAbertos ?? {});
}

// O salvamento silencioso acontece sozinho (até ~30 s se já havia um autosave agendado).
async function esperarGravar(page, trecho) {
  await expect.poll(() => cartoesGravados(page), { timeout: 45_000, intervals: [1000] }).toContain(trecho);
}

const naoSalvoVisivel = (page) => page.locator('#non-saved').isVisible();

// Cria um cartão de cada tipo de combate (fechados) e devolve os locators.
async function criarCartoesDeCombate(page) {
  await irPara(page, 'combate');
  await page.click('#add-ataque-btn');
  await page.click('#add-reacao-btn');
  await page.click('#add-bonus-onus-btn');
  await page.click('#add-condicao-btn');
}

test.describe('Aba Combate', () => {
  test('cartão vizinho não estica quando um abre; fechado não tem "x"', async ({ page }) => {
    await abrirFichaNova(page, 'Combate1');
    await irPara(page, 'combate');
    await page.click('#add-ataque-btn');
    const cartoes = page.locator('#ataques-container .combat-card--ataque');
    await expect(cartoes).toHaveCount(2);
    const [a, b] = [cartoes.nth(0), cartoes.nth(1)];

    const alturaAntes = (await b.boundingBox()).height;
    // Um embaixo do outro, dentro do quadro de Ataques.
    const [caixaA, caixaB] = [await a.boundingBox(), await b.boundingBox()];
    expect(caixaB.x).toBe(caixaA.x);
    expect(caixaB.y).toBeGreaterThanOrEqual(caixaA.y + caixaA.height);
    await a.locator('.combat-card__chevron').click();
    await expect(a.locator('.combat-card__body')).toBeVisible();
    const alturaDepois = (await b.boundingBox()).height;
    expect(alturaDepois).toBe(alturaAntes);
    expect((await a.boundingBox()).height).toBeGreaterThan(alturaAntes + 50);

    // Cartão fechado: nenhum botão de excluir visível
    await expect(b.locator('.combat-card__excluir')).toBeHidden();
    await expect(b.getByText('x', { exact: true })).toHaveCount(0);
    await expect(page.locator('.combat-card__delete-btn')).toHaveCount(0);
  });

  test('Excluir fica dentro do cartão aberto e Desfazer devolve o mesmo cartão na mesma posição', async ({ page }) => {
    await abrirFichaNova(page, 'Combate2');
    await irPara(page, 'combate');
    await page.click('#add-ataque-btn');
    await page.click('#add-ataque-btn');
    const lista = page.locator('#ataques-container .combat-card--ataque');
    await expect(lista).toHaveCount(3);

    const meio = lista.nth(1);
    await meio.locator('.combat-card__chevron').click();
    await meio.locator('input.combat-card__name-input').fill('Espada do meio');
    await meio.locator('[data-visor="dano"]').fill('2d6+3');
    const idMeio = await meio.getAttribute('data-ataque-id');

    await expect(meio.getByRole('button', { name: 'Excluir ataque' })).toBeVisible();
    await excluirCartao(meio);
    await expect(lista).toHaveCount(2);
    const toast = page.locator('.card-undo-toast');
    await expect(toast).toContainText('Ataque excluído');
    await toast.getByRole('button', { name: 'Desfazer' }).click();

    await expect(lista).toHaveCount(3);
    const volta = lista.nth(1);
    expect(await volta.getAttribute('data-ataque-id')).toBe(idMeio);
    await expect(volta.locator('input.combat-card__name-input')).toHaveValue('Espada do meio');
    await expect(volta.locator('[data-visor="dano"]')).toHaveValue('2d6 + 3');
    await expect(volta.locator('.combat-card__body')).toBeVisible(); // continua aberto
  });

  test('Excluir + Desfazer em reação, bônus/ônus e condição', async ({ page }) => {
    await abrirFichaNova(page, 'Combate3');
    await criarCartoesDeCombate(page);
    const casos = [
      ['#reacoes-container .combat-card--reacao:not([data-oportunidade])', /Excluir reação/, 'Reação excluída'],
      ['#bonus-onus-container .combat-card--bonus', /Excluir bônus ou ônus/, 'Bônus/Ônus excluído'],
      ['#condicoes-container .combat-card--condicao', /Excluir condição/, 'Condição excluída'],
    ];
    for (const [seletor, nome, aviso] of casos) {
      const cartoes = page.locator(seletor);
      await expect(cartoes).toHaveCount(1);
      const c = cartoes.first();
      await c.locator('.combat-card__chevron').click();
      await expect(c.getByRole('button', { name: nome })).toBeVisible();
      await excluirCartao(c);
      await expect(cartoes).toHaveCount(0);
      await expect(page.locator('.card-undo-toast')).toContainText(aviso);
      await page.locator('.card-undo-toast').getByRole('button', { name: 'Desfazer' }).click();
      await expect(cartoes).toHaveCount(1);
    }
  });

  test('o botão dos efeitos de condição diz o que faz', async ({ page }) => {
    await abrirFichaNova(page, 'Combate4');
    await irPara(page, 'combate');
    const botao = page.locator('#btn-toggle-condition-effects');
    await expect(botao).toContainText('Efeitos');
    await expect(botao).toHaveAttribute('aria-label', /efeitos visuais de condição/i);
    await expect(botao).toHaveAttribute('title', /Efeitos visuais de condição: ligado/);
    await botao.click();
    await expect(botao).toHaveAttribute('title', /desligado/);
    await expect(botao).toHaveAttribute('aria-pressed', 'false');
  });

  test('botões Adicionar têm ícone +, texto e tamanho confortável', async ({ page }) => {
    await abrirFichaNova(page, 'Combate5');
    await irPara(page, 'combate');
    for (const [id, texto] of [['add-ataque-btn', 'Adicionar Ataque'], ['add-reacao-btn', 'Adicionar Reação'],
      ['add-bonus-onus-btn', 'Adicionar Bônus'], ['add-condicao-btn', 'Adicionar Condição']]) {
      const b = page.locator('#' + id);
      await expect(b).toContainText(texto);
      await expect(b.locator('.material-symbols-outlined')).toHaveText('add');
      expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(34);
    }
  });

  test('texto dos dados do ataque aberto é maior que o resto', async ({ page }) => {
    await abrirFichaNova(page, 'Combate6');
    await irPara(page, 'combate');
    const c = page.locator('#ataques-container .combat-card--ataque').first();
    await c.locator('.combat-card__chevron').click();
    const tamanho = (loc) => loc.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    // acerto e dano em destaque, crítico logo atrás, e os campos de apoio pequenos
    expect(await tamanho(c.locator('[data-visor="acerto"]'))).toBeGreaterThanOrEqual(16);
    expect(await tamanho(c.locator('[data-visor="dano"]'))).toBeGreaterThanOrEqual(16);
    expect(await tamanho(c.locator('[data-visor="ameaca"]'))).toBeGreaterThanOrEqual(15);
    expect(await tamanho(c.locator('.ataque-rotulo').first())).toBeLessThanOrEqual(12);
    expect(await tamanho(c.locator('[data-visor="alcance"]'))).toBeLessThanOrEqual(10);
  });
});

test.describe('Cartões lembram aberto/fechado', () => {
  test.setTimeout(120_000);

  test('abrir e fechar não acende "não salvo"', async ({ page }) => {
    await abrirFichaNova(page, 'Lembra1');
    await irPara(page, 'combate');
    await page.click('#add-ataque-btn');
    await salvar(page);
    await expect(page.locator('#non-saved')).toBeHidden();

    const c = page.locator('#ataques-container .combat-card--ataque').nth(1);
    await c.locator('.combat-card__chevron').click();
    await c.locator('.combat-card__chevron').click();
    await c.locator('.combat-card__chevron').click();
    await page.waitForTimeout(1200);
    expect(await naoSalvoVisivel(page)).toBe(false);
  });

  test('persistência de combate, magia, poder e item depois de salvar e recarregar', async ({ page }) => {
    await abrirFichaNova(page, 'Lembra2');

    // Combate: ataque, reação, bônus (abrimos) e um segundo ataque (fica fechado)
    await irPara(page, 'combate');
    await page.click('#add-ataque-btn');
    await page.click('#add-reacao-btn');
    await page.click('#add-bonus-onus-btn');
    const ataques = page.locator('#ataques-container .combat-card--ataque');
    await ataques.nth(0).locator('.combat-card__chevron').click(); // Porrada aberta
    await page.locator('#reacoes-container .combat-card--reacao:not([data-oportunidade])').locator('.combat-card__chevron').click();
    await page.locator('#bonus-onus-container .combat-card--bonus .combat-card__chevron').click();

    // Poder (nasce aberto): fechamos um, deixamos outro aberto
    await irPara(page, 'habilidades');
    await page.click('#btn-add-power');
    await page.click('#btn-add-power');
    const poderes = page.locator('.powers-container .card-power');
    await expect(poderes).toHaveCount(2);
    await poderes.nth(0).locator('.btn-summarize').click(); // fecha o primeiro

    // Magia escrita do zero: já nasce aberta para preencher
    await irPara(page, 'magias');
    await page.locator('.magic-searchbox input').fill('Minha magia');
    await page.click('#btn-add-magic');
    const magias = page.locator('.magic-card');
    await expect(magias).toHaveCount(1);
    await expect(magias.first().locator('.magic-card-body')).toBeVisible();

    // Item (nasce fechado): abrimos um, outro fica fechado
    await irPara(page, 'inventario');
    await page.locator('.item-searchbox input').fill('Corda');
    await page.click('#btn-add-item');
    await page.locator('.item-searchbox input').fill('Tocha');
    await page.click('#btn-add-item');
    const itens = page.locator('.item-card');
    await expect(itens).toHaveCount(2);
    await itens.nth(0).locator('.btn-item-minimize').click(); // abre o primeiro

    // O indicador "não salvo" acende por causa dos cadastros; salvamos e recarregamos.
    await salvar(page);
    await recarregar(page);

    await irPara(page, 'combate');
    await expect(ataques.nth(0).locator('.combat-card__body')).toBeVisible();
    await expect(ataques.nth(1).locator('.combat-card__body')).toBeHidden();
    await expect(page.locator('#reacoes-container .combat-card--reacao:not([data-oportunidade]) .combat-card__body')).toBeVisible();
    await expect(page.locator('#bonus-onus-container .combat-card--bonus .combat-card__body')).toBeVisible();

    await irPara(page, 'habilidades');
    await expect(poderes.nth(0).locator('.body-power')).toBeHidden();
    await expect(poderes.nth(1).locator('.body-power')).toBeVisible();

    await irPara(page, 'magias');
    await expect(page.locator('.magic-card .magic-card-body').first()).toBeVisible();

    await irPara(page, 'inventario');
    const nomes = await itens.locator('.item-nome-input').evaluateAll((els) => els.map((e) => e.value));
    const iCorda = nomes.indexOf('Corda');
    const iTocha = nomes.indexOf('Tocha');
    await expect(itens.nth(iCorda).locator('.item-card-body')).toBeVisible();
    await expect(itens.nth(iTocha).locator('.item-card-body')).toBeHidden();

    // Fechar também é lembrado, e não acende "não salvo".
    await irPara(page, 'combate');
    await ataques.nth(0).locator('.combat-card__chevron').click();
    await irPara(page, 'magias');
    await page.locator('.magic-card .btn-magic-minimize').first().click();
    expect(await naoSalvoVisivel(page)).toBe(false);
  });

  test('Feromancia: a Inertidão anotada vale no lugar de tamanho e nível, soma o LA e não suja a ficha', async ({ page }) => {
    await abrirFichaNova(page, 'Inertidao');
    await irPara(page, 'magias');
    await page.locator('.magic-searchbox input').fill('Clivar');
    await page.click('#btn-add-magic');
    const clivar = page.locator('.magic-card--feromancia');
    await clivar.locator('.btn-magic-minimize').click();
    const conta = (dt, pm) => Promise.all([
      expect(clivar.locator('.carta-miolo .carta-dt')).toHaveText(dt),
      expect(clivar.locator('.magic-custo')).toHaveText(pm),
    ]);
    await conta('10', '3 PM'); // médio 7 + nível 1 + LA 2; um terço em PM
    await salvar(page);
    await clivar.locator('.carta-inertidao').fill('28');
    await conta('30', '10 PM');
    await clivar.locator('.apr-item label').first().click(); // +2 PM pesa no custo e na DT
    await conta('32', '12 PM');
    await clivar.locator('.carta-inertidao').fill('');
    await conta('12', '5 PM');
    expect(await naoSalvoVisivel(page)).toBe(false);
  });

  test('Arcanismo: com Truque marcado a magia gasta 1 PM', async ({ page }) => {
    await abrirFichaNova(page, 'Truque');
    await irPara(page, 'magias');
    await page.locator('.magic-searchbox input').fill('Ilusão');
    await page.click('#btn-add-magic');
    const ilusao = page.locator('.magic-card--arcanismo');
    await expect(ilusao.locator('.magic-custo')).toHaveText('2 PM');
    await ilusao.locator('.btn-magic-minimize').click();
    await ilusao.locator('.apr-item', { hasText: 'simplificada' }).locator('label').click();
    await expect(ilusao.locator('.magic-custo')).toHaveText('1 PM');
  });

  test('nome da magia aparece inteiro no cartão fechado, no celular e em janela estreita', async ({ page }) => {
    await abrirFichaNova(page, 'Nomes');
    await irPara(page, 'magias');
    await page.locator('.magic-searchbox input').fill('Aprimoramento Forçado');
    await page.click('#btn-add-magic');
    const nome = page.locator('.magic-card[data-collapsed="true"] .magic-nome');
    await expect(nome).toHaveText('Aprimoramento Forçado');
    for (const width of [360, 861, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await nome.evaluate(el => el.scrollWidth <= el.clientWidth && getComputedStyle(el).whiteSpace !== 'nowrap'), `${width}px`).toBe(true);
    }
  });

  test('magia: clicar no campo edita ali mesmo, salva como foi escrito e só exclui com dois cliques', async ({ page }) => {
    await abrirFichaNova(page, 'EditaMagia');
    await irPara(page, 'magias');
    await page.locator('.magic-searchbox input').fill('Raio Mágico');
    await page.click('#btn-add-magic');
    const raio = page.locator('.magic-card--arcanismo');
    await raio.locator('.btn-magic-minimize').click();
    await salvar(page);

    // a descrição formatada mostra o texto cru para editar, e volta formatada
    const descricao = raio.locator('.magic-desc-unica');
    await descricao.click();
    await expect(descricao).toContainText('2d6');
    await descricao.fill('Queima **tudo** em 3d6.');
    expect(await naoSalvoVisivel(page)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(descricao.locator('strong')).toHaveText('tudo');

    // a bolinha marca, o texto edita: mexer no texto não desmarca, e o custo novo pesa na hora
    const segundo = raio.locator('.apr-item').nth(1);
    await segundo.locator('label').click();
    await expect(raio.locator('.magic-custo')).toHaveText('4 PM');
    await segundo.locator('.apr-desc').click();
    await segundo.locator('.apr-custo').fill('+5 PM');
    await expect(raio.locator('.magic-custo')).toHaveText('7 PM');
    await page.keyboard.press('Enter');
    await expect(segundo.locator('input')).toBeChecked();

    // sem custo escrito, vale o do livro: LA × 2
    await segundo.locator('label').click();
    await raio.locator('.magic-custo').click();
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter');
    await expect(raio.locator('.magic-custo')).toHaveText('2 PM');
    // o símbolo atrás do custo é o do grau: trocar o grau troca o símbolo na hora
    const basico = await raio.locator('.carta-simbolo').innerHTML();
    await raio.getByLabel('Grau', { exact: true }).selectOption('3');
    expect((await raio.locator('.carta-simbolo').innerHTML()).length).toBeGreaterThan(basico.length);

    await salvar(page);
    await recarregar(page);
    await irPara(page, 'magias');
    await expect(page.locator('.grau3 .magic-card--arcanismo')).toHaveCount(1);
    await expect(raio.locator('.magic-desc-unica strong')).toHaveText('tudo');
    await expect(raio.locator('.apr-custo').nth(1)).toHaveText('+5 PM');

    const excluir = raio.locator('.combat-card__excluir');
    await excluir.click();
    await expect(raio).toHaveCount(1);
    await excluir.click();
    await expect(raio).toHaveCount(0);
    await page.getByRole('button', { name: 'Desfazer' }).click();
    await expect(raio.locator('.magic-nome')).toHaveText('Raio Mágico');
  });

  test('o estado fechado sobrevive ao recarregar sem salvar à mão (salvamento silencioso)', async ({ page }) => {
    await abrirFichaNova(page, 'Lembra3');
    await irPara(page, 'combate');
    await page.click('#add-ataque-btn');
    await salvar(page);
    const c = page.locator('#ataques-container .combat-card--ataque').nth(1);
    await c.locator('.combat-card__chevron').click(); // abre, sem editar nada
    // O main.js grava em silêncio depois de uma pausa, sem acender "não salvo".
    expect(await naoSalvoVisivel(page)).toBe(false);
    await esperarGravar(page, 'ataque:');
    expect(await naoSalvoVisivel(page)).toBe(false);
    await recarregar(page);
    await irPara(page, 'combate');
    await expect(page.locator('#ataques-container .combat-card--ataque').nth(1).locator('.combat-card__body')).toBeVisible();
  });

  test('outra pessoa na mesma ficha tem os seus próprios cartões abertos', async ({ browser }) => {
    const dono = await novaPessoa(browser);
    await abrirFichaNova(dono, 'Compartilhada', novoEmail('dono'));
    const url = dono.url();

    // A segunda pessoa precisa ter conta antes de receber a ficha.
    const outra = await novaPessoa(browser);
    const emailOutra = novoEmail('outra');
    await criarContaDireto(outra, emailOutra);

    // O dono abre o ataque e salva; depois divide a ficha com permissão de edição.
    await irPara(dono, 'combate');
    await dono.locator('#ataques-container .combat-card--ataque').first().locator('.combat-card__chevron').click();
    await dono.click('#add-ataque-btn'); // algo para salvar
    await salvar(dono);
    await dono.evaluate(() => document.getElementById('share-btn')?.click());
    await dono.fill('#share-email-input', emailOutra);
    await dono.selectOption('#share-perm-select', 'edit');
    await dono.click('#share-add-btn');
    await expect(dono.locator('#share-users-list')).toContainText(emailOutra);

    await outra.goto(url);
    await esperarFicha(outra);
    await irPara(outra, 'combate');
    // A outra pessoa vê os cartões fechados, mesmo com o dono tendo salvo um aberto.
    await expect(outra.locator('#ataques-container .combat-card--ataque').first().locator('.combat-card__body')).toBeHidden();

    // Ela abre o outro cartão e o dono não é afetado depois de recarregar.
    await outra.locator('#ataques-container .combat-card--ataque').nth(1).locator('.combat-card__chevron').click();
    // Gravado: agora a ficha guarda os cartões de duas pessoas (a do dono e a dela).
    await expect.poll(async () => Object.keys(JSON.parse(await cartoesGravados(outra)).mapValue?.fields ?? {}).length,
      { timeout: 45_000, intervals: [1000] }).toBe(2);
    await recarregar(dono);
    await irPara(dono, 'combate');
    await expect(dono.locator('#ataques-container .combat-card--ataque').first().locator('.combat-card__body')).toBeVisible();
    await expect(dono.locator('#ataques-container .combat-card--ataque').nth(1).locator('.combat-card__body')).toBeHidden();

    // E a outra pessoa continua com o seu estado depois de recarregar.
    await recarregar(outra);
    await irPara(outra, 'combate');
    await expect(outra.locator('#ataques-container .combat-card--ataque').nth(1).locator('.combat-card__body')).toBeVisible();
    await expect(outra.locator('#ataques-container .combat-card--ataque').first().locator('.combat-card__body')).toBeHidden();
  });
});

test('restaura o efeito visual da condição ao reabrir a ficha', async ({ page }) => {
  await abrirFichaNova(page, 'Condição persistente');
  await irPara(page, 'combate');
  await page.locator('#add-condicao-btn').click();
  const condicao = page.getByLabel('Nome da condição', { exact: true });
  await condicao.fill('Envenenado');

  const efeito = page.locator('#global-effect-overlay');
  const aviso = page.locator('#popup-condicao');
  const toggle = page.getByRole('button', { name: 'Efeitos visuais de condição' });
  await expect(efeito).toHaveCSS('backdrop-filter', /hue-rotate\(42deg\)/);
  await expect(aviso).toContainText('Envenenado');
  await salvar(page);

  const url = page.url();
  async function reabrir() {
    await page.goto('about:blank');
    await page.goto(url);
    await expect(condicao).toHaveValue('Envenenado');
    await irPara(page, 'combate');
  }

  await reabrir();
  await expect(efeito).toHaveCSS('backdrop-filter', /hue-rotate\(42deg\)/);
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText('Envenenado');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await salvar(page);

  await reabrir();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(efeito).toHaveCSS('backdrop-filter', 'none');
});

test('Alquebrado soma 1 PM direto no custo de magias e poderes, sem mudar o que é salvo', async ({ page }) => {
  await abrirFichaNova(page, 'Alquebrado');
  await irPara(page, 'habilidades');
  await page.click('#btn-add-power');
  const visor = page.locator('.card-power [data-visor="custo"]'), base = page.locator('.card-power .other-costs-input');
  await visor.fill('-8');
  await visor.blur();
  await irPara(page, 'magias');
  await page.locator('.magic-searchbox input').fill('Ilusão');
  await page.click('#btn-add-magic');
  const magia = page.locator('.magic-card--arcanismo .magic-custo');
  await expect(magia).toHaveText('2 PM');

  await irPara(page, 'combate');
  await page.locator('#add-condicao-btn').click();
  await page.getByLabel('Nome da condição', { exact: true }).fill('Alquebrado');
  await page.getByLabel('Nome da condição', { exact: true }).blur(); // a condição vale ao sair do campo
  await expect(magia).toHaveText('3 PM');
  await expect(visor).toHaveValue('-9 PM');
  await expect(base).toHaveValue('-8 PM');

  await salvar(page);
  await recarregar(page);
  await expect(visor).toHaveValue('-9 PM');
  await expect(base).toHaveValue('-8 PM');
  await irPara(page, 'habilidades');
  await visor.focus(); // ao editar, aparece o custo escrito
  await expect(visor).toHaveValue('-8 PM');
  await visor.blur();
  await expect(visor).toHaveValue('-9 PM');

  await irPara(page, 'combate');
  await page.getByLabel('Nome da condição', { exact: true }).fill('');
  await page.getByLabel('Nome da condição', { exact: true }).blur();
  await expect(visor).toHaveValue('-8 PM');
  await expect(magia).toHaveText('2 PM');
});
