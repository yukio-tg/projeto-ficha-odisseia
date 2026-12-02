import { test, expect } from './fixtures.mjs';
import { criarConta, criarFicha, novoEmail, SENHA } from './helpers.mjs';

test('dashboard: cada ficha vira um livro 3D, com lista e botão de nova ficha', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Livro Um');
  await criarFicha(page, 'Livro Dois');
  await expect(page.locator('canvas.lv-canvas')).toBeVisible();
  await expect(page.locator('.dash-lista-total')).toHaveText('2');
  // dois livros e o livro de "nova ficha"
  await expect(page.locator('.dash-slide')).toHaveCount(3);
  // a ficha criada por último fica na frente; a ordem é alfabética
  await expect(page.locator('.dash-slide.is-active .ficha-nome')).toHaveText('Livro Dois');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.dash-slide.is-active .ficha-nome')).toHaveText('Livro Um');
  expect(erros).toEqual([]);
});

test('abrir: o livro abre, aparece o carregamento e a ficha só surge já preenchida', async ({ page }) => {
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Pronta');
  // A tela de carregamento do dashboard dura menos de 1 s antes de ir para a ficha:
  // marca no próprio navegador se ela apareceu, para o teste não depender de pegar o instante.
  await page.evaluate(() => {
    const carga = document.querySelector('.lv-carga');
    new MutationObserver(() => { if (carga.classList.contains('is-on')) sessionStorage.setItem('viu-carga', '1'); })
      .observe(carga, { attributes: true, attributeFilter: ['class'] });
  });
  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  expect(await page.evaluate(() => sessionStorage.getItem('viu-carga'))).toBe('1');

  // A tela de carregamento continua com o nome do livro.
  const carga = page.locator('#ficha-carga');
  await expect(carga.locator('.fc-nome')).toHaveText('Pronta');
  // Quando ela sai, os dados já estão na página.
  await expect(carga).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator('input[data-field="personagem-nome"]')).toHaveValue('Pronta');
  await expect(page.locator('html')).not.toHaveClass(/ficha-carregando/);
});

test('a tela de carregamento cobre a ficha até os dados estarem na página', async ({ page }) => {
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Lenta');
  const id = await page.locator('.dash-slide.is-active').getAttribute('data-id');
  // Anota o que havia na página no instante em que a tela de carregamento saiu.
  await page.addInitScript(() => {
    const ver = () => {
      const carga = document.getElementById('ficha-carga');
      if (carga) { window.__cobriaNoInicio = true; return; }
      if (window.__cobriaNoInicio && window.__valorNaSaida === undefined) {
        window.__valorNaSaida = document.querySelector('input[data-field="personagem-nome"]')?.value;
      }
    };
    new MutationObserver(ver).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/ficha?sheetId=' + id);
  await expect(page.locator('#ficha-carga')).toHaveCount(0, { timeout: 25_000 });
  expect(await page.evaluate(() => window.__cobriaNoInicio)).toBe(true);
  expect(await page.evaluate(() => window.__valorNaSaida)).toBe('Lenta');
});

test('modo leve: sem 3D, a mesma capa em imagem, a escolha fica salva e Abrir funciona', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Leve');
  const chave = page.getByRole('switch', { name: 'Modo leve' });
  await expect(chave).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('canvas.lv-canvas')).toHaveCount(1);

  await chave.click();
  await expect(chave).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('canvas.lv-canvas')).toHaveCount(0);
  await expect(page.locator('.dash-slide.is-active .lv-capa2d-capa')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/qualidade-baixa/);

  await page.reload();
  await expect(page.locator('.dash-slide.is-active .lv-capa2d-capa')).toBeVisible();
  await expect(page.locator('canvas.lv-canvas')).toHaveCount(0);

  await page.getByRole('button', { name: 'Abrir' }).click();
  await page.waitForURL(/\/ficha\?sheetId=/);
  await expect(page.locator('#ficha-carga')).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator('input[data-field="personagem-nome"]')).toHaveValue('Leve');

  await page.goto('/');
  await page.getByRole('switch', { name: 'Modo leve' }).click();
  await expect(page.locator('canvas.lv-canvas')).toHaveCount(1);
  await expect(page.locator('.lv-capa2d')).toHaveCount(0);
  expect(erros).toEqual([]);
});

/** Caixas de todos os controles visíveis; nenhuma pode encostar em outra nem sair da tela. */
async function semSobreposicao(page, w, h) {
  const caixas = await page.evaluate(() => {
    const sel = ['.dash-brand', '.dash-wiki', '.dash-qualidade', '.dash-sair', '.dash-slide.is-active .lv-acoes button',
      '.dash-lista-toggle', '.dash-nova-fixo', '.dash-dots', '.dash-arrow:not([disabled])'];
    return sel.flatMap((s) => [...document.querySelectorAll(s)]).filter((el) => el.offsetParent && getComputedStyle(el).opacity !== '0')
      .map((el) => { const r = el.getBoundingClientRect(); return { nome: el.className || el.textContent, x: r.x, y: r.y, w: r.width, h: r.height }; });
  });
  for (const c of caixas) {
    expect(c.x, c.nome).toBeGreaterThanOrEqual(0);
    expect(c.x + c.w, c.nome).toBeLessThanOrEqual(w + 0.5);
    expect(c.y + c.h, c.nome).toBeLessThanOrEqual(h + 0.5);
  }
  for (let a = 0; a < caixas.length; a++) for (let b = a + 1; b < caixas.length; b++) {
    const A = caixas[a], B = caixas[b];
    const cruza = A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h;
    expect(cruza, `${A.nome} × ${B.nome}`).toBe(false);
  }
}

for (const [w, h] of [[390, 800], [360, 640]]) {
  for (const leve of [false, true]) {
    test(`celular ${w}×${h} (${leve ? 'modo leve' : '3D'}): nada se sobrepõe e Abrir funciona`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      if (leve) await page.addInitScript(() => localStorage.setItem('odisseia-qualidade', 'baixa'));
      await criarConta(page, novoEmail());
      await criarFicha(page, 'Bolso');
      await criarFicha(page, 'Mochila');
      if (leve) await expect(page.locator('.dash-slide.is-active .lv-capa2d-capa')).toBeVisible();
      else await expect(page.locator('canvas.lv-canvas')).toBeVisible();
      await page.waitForTimeout(900); // o carrossel termina de andar
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await semSobreposicao(page, w, h);
      // o livro não fica por cima dos botões dele
      const livro = await page.locator('.dash-slide.is-active').boundingBox();
      const abrir = await page.getByRole('button', { name: 'Abrir' }).boundingBox();
      expect(livro.y + livro.height).toBeLessThan(abrir.y);
      await page.getByRole('button', { name: 'Abrir' }).click();
      await page.waitForURL(/\/ficha\?sheetId=/);
      await expect(page.locator('#ficha-carga')).toHaveCount(0, { timeout: 20_000 });
    });
  }
}

test('modo leve: o livro tem o mesmo tamanho do 3D', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Tamanho');
  const alta = await page.locator('.dash-slide.is-active').boundingBox();
  await page.getByRole('switch', { name: 'Modo leve' }).click();
  await page.waitForTimeout(500);
  const baixa = await page.locator('.dash-slide.is-active').boundingBox();
  expect(Math.abs(baixa.height - alta.height)).toBeLessThan(alta.height * 0.05);
  expect(baixa.height).toBeGreaterThan(900 * 0.55);
});

test('janela própria: renomear mostra o nome atual, Esc cancela e nada de caixa do navegador', async ({ page }) => {
  let caixaDoNavegador = false;
  page.on('dialog', (d) => { caixaDoNavegador = true; d.dismiss(); });
  await criarConta(page, novoEmail());
  await criarFicha(page, 'Original');
  await page.getByRole('button', { name: 'Renomear' }).click();
  const janela = page.getByRole('dialog');
  await expect(janela.locator('input')).toHaveValue('Original');
  await expect(janela.locator('input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(janela).toHaveCount(0);
  await expect(page.locator('.dash-slide.is-active .ficha-nome')).toHaveText('Original');
  // renomear com nome vazio não passa
  await page.getByRole('button', { name: 'Renomear' }).click();
  await janela.locator('input').fill('');
  await janela.locator('.pp-ok').click();
  await expect(janela.locator('.pp-erro')).not.toBeEmpty();
  await janela.locator('.pp-cancelar').click();
  await expect(janela).toHaveCount(0);
  expect(caixaDoNavegador).toBe(false);
});

test('a roda de feitiço gira de uma vez e trava seco, só ao passar de livro, para o lado da passagem, e brilha nas linhas', async ({ page }) => {
  await criarConta(page, novoEmail());
  await criarFicha(page, 'A1');
  await criarFicha(page, 'B2');
  await page.keyboard.press('Home');
  await page.waitForTimeout(1800);
  const angulo = () => page.locator('.tm-roda-giro').evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI * 10) / 10;
  });
  const parado = await angulo();
  await page.waitForTimeout(1200);
  expect(await angulo()).toBe(parado); // parado sem fazer nada
  await page.keyboard.press('ArrowRight');
  // Um giro só, que acelera até o fim e para seco: anda pouco no começo e muito logo antes de travar.
  const giro = await page.evaluate(() => {
    const el = document.querySelector('.tm-roda-giro');
    const anim = el.getAnimations()[0];
    const dur = anim.effect.getTiming().duration;
    const em = (f) => { anim.currentTime = dur * f; const m = new DOMMatrix(getComputedStyle(el).transform); return Math.atan2(m.b, m.a) * 180 / Math.PI; };
    anim.pause();
    const r = { dur, comeco: em(0.15) - em(0.05), fim: em(0.85) - em(0.75) };
    anim.play();
    return r;
  });
  expect(giro.dur).toBeLessThan(700);
  expect(giro.fim).toBeGreaterThan(giro.comeco * 3);
  await page.waitForTimeout(1500);
  expect(await angulo() - parado).toBeCloseTo(45, 0); // horário
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(1800);
  expect(await angulo()).toBeCloseTo(parado, 0); // volta
  // o texto fecha o círculo
  const voltas = await page.locator('.tm-sigilo textPath').evaluateAll((els) => els.map((e) => e.getAttribute('textLength')));
  expect(voltas.length).toBe(2);
  voltas.forEach((v) => expect(Number(v)).toBeGreaterThan(2000));
  // o brilho é uma cópia das mesmas linhas, por cima delas, pulsando
  await expect(page.locator('.tm-roda-giro .tm-sigilo-luz circle')).toHaveCount(4);
  expect(await page.locator('.tm-sigilo-luz').evaluate((el) => getComputedStyle(el).animationName)).toBe('tm-pulso');
});

test('modo leve fica salvo na conta: outra aba acompanha e outro navegador já abre leve', async ({ page, browser }) => {
  const email = novoEmail();
  await criarConta(page, email);
  await criarFicha(page, 'Pref');
  const outraAba = await page.context().newPage();
  await outraAba.goto('/');
  await expect(outraAba.locator('canvas.lv-canvas')).toHaveCount(1);

  await page.getByRole('switch', { name: 'Modo leve' }).click();
  await expect(page.getByRole('switch', { name: 'Modo leve' })).toHaveAttribute('aria-checked', 'true');
  // a aba que já estava aberta muda sozinha
  await expect(outraAba.getByRole('switch', { name: 'Modo leve' })).toHaveAttribute('aria-checked', 'true');
  await expect(outraAba.locator('canvas.lv-canvas')).toHaveCount(0);

  // outro navegador, sem nada guardado: a conta traz a escolha
  const ctx = await browser.newContext({ baseURL: 'http://127.0.0.1:5050' });
  const outro = await ctx.newPage();
  await outro.goto('/');
  await outro.fill('#email', email);
  await outro.fill('#password', SENHA);
  await outro.getByRole('button', { name: 'Entrar' }).click();
  await expect(outro.getByRole('switch', { name: 'Modo leve' })).toHaveAttribute('aria-checked', 'true');
  await expect(outro.locator('.dash-slide.is-active .lv-capa2d-capa')).toBeVisible();
  await expect(outro.locator('canvas.lv-canvas')).toHaveCount(0);
  await ctx.close();
});

test('criar ficha: tela escura, a frase pede o nome, a voz responde e o livro aparece', async ({ page }) => {
  test.setTimeout(150_000);
  await criarConta(page, novoEmail());
  await page.getByRole('button', { name: 'Nova ficha' }).click();
  const tela = page.locator('.cr');
  await expect(tela).toHaveClass(/is-on/);
  await expect(page.getByRole('button', { name: 'Voltar' })).toBeVisible();
  // os botões do dashboard somem
  await expect(page.locator('.dash-top')).toHaveCSS('opacity', '0');
  await expect(page.locator('.dash-nova-fixo')).toHaveCSS('opacity', '0');
  await expect(page.locator('.cr-titulo')).toHaveAttribute('aria-label', 'Nomeie nossa criação');
  const campo = page.getByRole('textbox', { name: 'Nome do personagem' });
  await expect(campo).toBeFocused({ timeout: 5000 });
  // vazio não passa
  await campo.press('Enter');
  await expect(page.locator('.cr-form')).toHaveClass(/cr-treme/);
  await campo.fill('Kris');
  await campo.press('Enter');
  await expect(page.locator('.cr-fala')).toHaveText('Kris...?', { timeout: 6000 });
  await expect(page.locator('.cr-fala')).toHaveText('Sim, é um ótimo nome...', { timeout: 8000 });
  // a próxima pergunta e os 8 cartões
  await expect(page.locator('.cr-pergunta')).toHaveText('Escolha vosso modo de experiência', { timeout: 8000 });
  await expect(page.locator('.cc')).toHaveCount(8);
  for (const c of ['Certeiro', 'Coração', 'Terrível', 'Arcanista', 'Feromântico', 'Teurgista', 'Engenhoso', 'Treinador']) {
    await expect(page.locator('.cc', { has: page.locator('.cc-nome', { hasText: c }) })).toHaveCount(1);
  }
  // cada cartão tem a parte do mundo e a de jogo
  await expect(page.locator('.cc.is-ativo .cc-narrativa')).toContainText('posicionamento');
  await expect(page.locator('.cc.is-ativo .cc-mecanica')).toContainText('longas distâncias');
  // passa pelo carrossel e escolhe
  await expect(page.getByRole('button', { name: 'Escolher Certeiro' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.cc.is-ativo .cc-nome')).toHaveText('Coração');
  // clicar no cartão de lado também passa para ele
  await page.locator('.cc[data-classe="terrivel"]').click({ position: { x: 30, y: 200 } });
  await expect(page.locator('.cc.is-ativo .cc-nome')).toHaveText('Terrível');
  await page.getByRole('button', { name: 'Arcanista', exact: true }).click();
  await expect(page.locator('.cc.is-ativo .cc-nome')).toHaveText('Arcanista');
  await page.getByRole('button', { name: 'Escolher Arcanista' }).click();
  // a voz comenta a classe e dá confiança
  await expect(page.locator('.cr-fala')).toHaveText('Perfeito... um Arcanista...', { timeout: 8000 });
  await expect(page.locator('.cr-fala')).toHaveText('A Mana obedece a quem a entende. Você será... brilhante.', { timeout: 10_000 });
  // o nível: começa em 1, a roda do mouse muda, vai de 1 a 20 e o fundo cresce
  await expect(page.locator('.nv-pergunta')).toHaveText('Agora, escolha seu nível.', { timeout: 10_000 });
  const nivel = page.getByRole('spinbutton', { name: 'Nível' });
  await expect(nivel).toHaveValue('1');
  await expect(nivel).toBeFocused();
  const sec = page.locator('.cr-nivel');
  await expect(sec).not.toHaveClass(/nv-5/);
  await page.mouse.move(720, 450);
  for (let k = 0; k < 4; k++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(60); }
  await expect(nivel).toHaveValue('5');
  await expect(sec).toHaveClass(/nv-5/);
  // 3 a 7: o clima já começa (calor no pé da tela, grafismos, poeira de brasa)
  await nivel.fill('3');
  await expect(sec).toHaveClass(/nv-3/);
  expect(Number(await sec.evaluate((el) => getComputedStyle(el).getPropertyValue('--brasa')))).toBeGreaterThan(0);
  expect(Number(await sec.evaluate((el) => getComputedStyle(el).getPropertyValue('--grafos')))).toBeGreaterThan(0);
  await nivel.fill('7');
  expect(Number(await sec.evaluate((el) => getComputedStyle(el).getPropertyValue('--fogo')))).toBeGreaterThan(0);
  // o campo de verdade é invisível: nada de número do sistema por cima do desenho
  expect(await nivel.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  await nivel.fill('12');
  await expect(sec).toHaveClass(/nv-10/);
  expect(Number(await sec.evaluate((el) => getComputedStyle(el).getPropertyValue('--fogo')))).toBeGreaterThan(0);
  await nivel.press('ArrowUp'); await nivel.press('ArrowUp'); await nivel.press('ArrowUp');
  await expect(nivel).toHaveValue('15');
  await expect(sec).toHaveClass(/nv-15/);
  await nivel.fill('99');
  await expect(nivel).toHaveValue('20');
  await expect(sec).toHaveClass(/nv-20/);
  for (let k = 0; k < 3; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(60); }
  await expect(nivel).toHaveValue('17');
  // o mural: no 17, as frases dos níveis 1 a 17 estão escritas; as do 18 em diante, não
  await expect(page.locator('.nv-frase.is-on[data-nivel="1"]').first()).toHaveText('Escolhe Classe');
  await expect(page.locator('.nv-frase.is-on[data-nivel="2"]').first()).toHaveText('Escolhe Ramo');
  await expect(page.locator('.nv-frase.is-on[data-nivel="17"]').first()).toBeAttached();
  await expect(page.locator('.nv-frase.is-on[data-nivel="18"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Confirmar nível' }).click();
  // tudo se acalma e, no escuro, a página já troca para a ficha nova: a voz fala por cima dela enquanto ela carrega
  await page.waitForURL(/\/ficha\?sheetId=/, { timeout: 15_000 });
  const carga = page.locator('#ficha-carga');
  await expect(carga).toHaveClass(/fc-despertar/);
  await expect(page.locator('.fd-fala')).toHaveText('Você montou algo incrível.', { timeout: 8000 });
  await expect(page.locator('.fd-fala')).toHaveText('Kris, um Arcanista nível 17...', { timeout: 8000 });
  // a ficha já está pronta embaixo enquanto a voz ainda fala
  await expect(page.locator('#ficha-carga[data-pronta]')).toHaveCount(1, { timeout: 10_000 });
  await expect(carga).not.toHaveClass(/fd-acordando/);
  // o resto, de uma vez (movimento reduzido): ESTÁ NA HORA DE VOCÊ ACORDAR / KRIS, e o branco se desfaz na ficha
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.fd-b')).toHaveText('KRIS', { timeout: 10_000 });
  await expect(page.locator('.fd-a')).toHaveText('ESTÁ NA HORA DE VOCÊ ACORDAR');
  await expect(carga).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('input[data-field="personagem-nome"]')).toHaveValue('Kris');
  await expect(page.locator('[data-field="classe-nome"]')).toHaveValue('Arcanista');
  await expect(page.locator('#secao-radar .level-input')).toHaveValue('17');
  await expect.poll(async () => parseInt(await page.locator('[data-field="pv-total"]').inputValue(), 10) || 0).toBeGreaterThan(0);
});

test('criar ficha: o nome tem limite e a conta aparece', async ({ page }) => {
  await criarConta(page, novoEmail());
  await page.getByRole('button', { name: 'Nova ficha' }).click();
  const campo = page.getByRole('textbox', { name: 'Nome do personagem' });
  await expect(campo).toBeFocused({ timeout: 5000 });
  await campo.pressSequentially('Um nome bem comprido demais para caber');
  await expect(campo).toHaveValue('Um nome bem comprido dem');
  await expect(page.locator('.cr-conta')).toHaveText('24/24');
  await page.getByRole('button', { name: 'Voltar' }).click();
});

test('criar ficha: Voltar cancela sem criar nada', async ({ page }) => {
  await criarConta(page, novoEmail());
  await page.getByRole('button', { name: 'Nova ficha' }).click();
  await expect(page.getByRole('textbox', { name: 'Nome do personagem' })).toBeFocused({ timeout: 5000 });
  await page.getByRole('textbox', { name: 'Nome do personagem' }).fill('Nunca');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.locator('.cr')).toBeHidden({ timeout: 3000 });
  await expect(page.locator('#lista-fichas')).toContainText('Nenhuma ficha encontrada');
  await expect(page.locator('.dash-top')).toHaveCSS('opacity', '1');
});
