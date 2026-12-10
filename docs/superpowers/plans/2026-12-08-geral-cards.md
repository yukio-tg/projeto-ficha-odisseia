# Aba Geral em cards arrastáveis — Plano de implementação

> **Para quem executa:** use superpowers:executing-plans (ou subagent-driven-development) e acompanhe as caixas `- [ ]`. **Sem commits** até o usuário pedir (regra do usuário nesta sessão).

**Objetivo:** transformar a aba Geral em 6 cards sempre arrastáveis, com encaixe em grade de 12 colunas, redimensionamento pelas bordas, reflow interno e retrato com editor em tela cheia.

**Arquitetura:** módulo puro de posicionamento (`core/geral-layout-state.js`) + controlador de DOM (`ui/geral-blocos.js`) + visualizador do retrato (`ui/retrato-viewer.js`). O HTML ganha invólucros `.card-geral` em volta do que já existe; o CSS novo fica em `css/geral-blocos.css`, escopado em `#tab-geral`.

**Stack:** JS e CSS vanilla (módulos ES), testes `node --test`, verificação no navegador com `?mock=1`.

**Spec:** `docs/superpowers/specs/2026-12-08-geral-cards-design.md`

Raiz do app: `actual-development/ficha/` (todos os caminhos abaixo são relativos a ela). Servidor de teste: `node scripts/dev-server.mjs` na raiz do repositório; URL `http://127.0.0.1:4173/ficha/ficha.html?mock=1` (a tela de abertura dura ~7 s).

## Restrições globais

- Grade de 12 colunas; linhas de **8 px**; sem `gap` de linha (a folga entre cards vem do invólucro).
- 6 cards, ids: `retrato`, `identidade`, `origem`, `vitais`, `combate`, `atributos`.
- Larguras mínimas (colunas): retrato 2, identidade 4, origem 3, vitais 3, combate 3, atributos 3; máxima 12.
- Todo `id`, `data-field` e classe usado pelo JS existente permanece. Nenhuma regra de CSS existente é editada; só `css/geral-blocos.css` é alterado.
- Estado salvo em `layoutGeral` versão 2: `{ v: 2, cards: { id: { col, row, w, h } }, retrato: { z, x, y, r } }`; `h` nulo = altura do conteúdo; `r` = arredondamento da moldura, 0–100 %.
- Celular (< 760 px): coluna única na ordem (linha, coluna), sem arrastar nem redimensionar.
- Arraste por pointer events (nada de HTML5 drag). A alça ⋮⋮ fica à esquerda do card, sempre visível.
- Ícones SVG (`#i-*` do sprite em `ficha.html`) e seletor de classe/ramo/herança (`js/ui/seletor.js`) não mudam.
- Textos da interface em português do Brasil.

## Foco da revisão

Entradas que o desenho implica mas nenhuma tarefa "óbvia" exercita (a ordem é a da probabilidade; cada uma ganha um teste na tarefa dona):

1. Ficha salva com o layout antigo (`ordem`/`w`/`h` da tentativa anterior) ou sem `layoutGeral`: abre no padrão, sem erro. (Tarefa 1)
2. Card cresce depois de montado (ex.: "+" em casos especiais da Defesa): ninguém sobrepõe, compactação reposiciona. (Tarefas 1 e 4)
3. Layout salvo com `col + w > 12`, `w` abaixo do mínimo ou números inválidos/NaN: é corrigido, não quebra a grade. (Tarefa 1)
4. Retrato sem imagem ou com URL que falha: clicar não abre o visualizador vazio e o card continua mostrando o campo de URL. (Tarefa 5)
5. Cruzar o limite de 760 px com a janela aberta (ou girar o celular): alterna entre grade e coluna única sem perder o layout salvo. (Tarefa 4)

---

### Tarefa 1: Modelo puro de posicionamento

**Arquivos:**
- Reescrever: `js/core/geral-layout-state.js`
- Reescrever: `js/core/geral-layout-state.test.mjs`

**Interfaces:**
- Produz (todas exportadas, puras, sem DOM):
  - `COLUNAS = 12`, `ZOOM_MIN = 1`, `ZOOM_MAX = 3`, `CARD_IDS: string[]`, `LARGURA_MIN: Record<string, number>`
  - `PADRAO: Record<string, { col: number, row: number, w: number, h: number | null }>` — retrato `{0,0,3,h:48}`, identidade `{3,0,9,null}`, origem `{3,100,4,null}`, vitais `{7,100,5,null}`, combate `{0,200,7,null}`, atributos `{7,200,5,null}` (os `row` só definem a ordem; a compactação os sobe)
  - `normalizarLayout(raw: unknown): { v: 2, cards: Record<string, Card>, retrato: { z, x, y, r } }`
  - `posicionar(cards: Record<string, Card>, alturas: Record<string, number>, id: string, col: number, row: number): Record<string, Card>` — `alturas` = altura efetiva em linhas de cada card
  - `compactar(cards, alturas): Record<string, Card>`
  - `redimensionar(cards, alturas, id: string, w: number, h: number | null): Record<string, Card>` — respeita `LARGURA_MIN`/12 e recompacta
  - `enquadramento(z, x, y)` (mantém: zoom 1–3, deslocamento limitado a ±(z−1)·50 %) e `moldura(r: number): number` (limita a 0–100; NaN vira 0)

- [ ] **Passo 1: escrever os testes (falham)** em `geral-layout-state.test.mjs`:
  - `normalizarLayout descarta o layout antigo e valores inválidos` — `normalizarLayout({ ordem:['hp'], w:{nome:5} })` e `normalizarLayout(null)` igualam `PADRAO`; `v === 2`.
  - `normalizarLayout corrige col+w>12, w abaixo do mínimo e NaN` — entrada `{v:2,cards:{vitais:{col:11,row:-3,w:1,h:NaN}}}` ⇒ `vitais` com `w === 3`, `col === 9`, `row === 0`, `h === null`.
  - `posicionar empurra quem está no caminho e compacta` — dois cards lado a lado soltos em cima de um terceiro: sem sobreposição (checagem de retângulos), e o empurrado fica logo abaixo.
  - `compactar sobe cada card até encostar` — card em `row: 50` sem nada acima vai para `row: 0`.
  - `posicionar prende o card dentro da grade` — soltar em `col: 20` ⇒ `col === 12 - w`.
  - `redimensionar respeita mínimo e máximo` — pedir `w: 1` ⇒ mínimo do card; `w: 40` ⇒ 12.
  - `moldura e enquadramento limitam` — `moldura(150) === 100`, `moldura(NaN) === 0`; casos de `enquadramento` já existentes.
- [ ] **Passo 2:** rodar `node --test js/core/geral-layout-state.test.mjs`; esperado: falha (funções não existem).
- [ ] **Passo 3:** implementar as funções acima. Algoritmo de `posicionar`: aplica `(col,row)` já limitado; processa os cards em ordem (row, col); quem colide com um card já fixado desce para logo abaixo dele (repetir até não haver colisão); em seguida `compactar`. `compactar` percorre em ordem (row, col) e põe cada card na menor linha ≥ 0 onde não colide com os já colocados.
- [ ] **Passo 4:** rodar o mesmo comando e `node --test js/core/*.test.mjs`; esperado: tudo passa.

---

### Tarefa 2: Marcação — seis cards no HTML

**Arquivos:**
- Modificar: `ficha.html` (apenas `#tab-geral`)

**Interfaces:**
- Produz: seis invólucros `<section class="card-geral" data-card="ID"><div class="card-corpo">…</div></section>`, filhos diretos de `#tab-geral`. A barra `.geral-layout-barra` e o sprite SVG continuam como estão.
- Mantém dentro dos corpos, sem alterar suas classes: retrato → `.portrait-column`; identidade → `.identity-name-block` + `.identity-fields-grid`; origem → `.heranca-fieldset` + `.fortune-block`; vitais → `.vitals-column` com os três `.vital-card`; combate → `.combat-stats-row` com os três `.cstat-block`; atributos → `.radar-column`.

- [ ] **Passo 1:** conferir quais atributos `data-bloco` e `data-span` existem hoje (`grep -c data-bloco ficha.html`; esperado 13) e removê-los.
- [ ] **Passo 2:** reorganizar `#tab-geral` nos seis invólucros (script Node com troca textual e verificação de ocorrência única; o arquivo usa CRLF: normalizar para `\n` ao ler e voltar a CRLF ao gravar).
- [ ] **Passo 3:** mover o Monstro para dentro de `.identity-fields-grid` como `<fieldset class="monstro-fieldset">` com `<legend>Monstro</legend>` e a caixa de seleção compacta; manter `data-field="monstro"`; o texto "PM substitui PV, acumulando vida e mana." vira `title` do fieldset. Remover o antigo `.cstat-monstro` do HTML.
- [ ] **Passo 4:** verificar: `grep -c 'data-card=' ficha.html` = 6; `grep -c 'data-field="monstro"' ficha.html` = 1; nenhum `id` duplicado em `#tab-geral` (checagem no console do mock: `document.querySelectorAll('[id]')` sem repetidos).

---

### Tarefa 3: CSS — grade, cards, alça, bordas e reflow interno

**Arquivos:**
- Reescrever as seções de grade/blocos de `css/geral-blocos.css` (manter as seções de ícones `.sv-ico`, `.campo-com-seletor`/`.seletor-*` e o fundo `#f4ead2` do painel).

**Interfaces:**
- Consome: marcação da Tarefa 2.
- Produz as classes que o JS (Tarefa 4) injeta e usa: `.card-alca` (alça ⋮⋮ à esquerda), `.card-borda-d`, `.card-borda-b`, `.card-borda-c`, `.card-fantasma` (retângulo de destino), `.card-geral.arrastando`, `.card-geral.alvo-erro`.

- [ ] **Passo 1:** `#tab-geral.active`: `display:grid; grid-template-columns: repeat(12, minmax(0,1fr)); grid-auto-rows: 8px; column-gap: 10px; row-gap: 0;`. `.card-geral`: `position:relative; min-width:0; padding-bottom: 8px; container-type: inline-size`; o `.card-corpo` tem altura `auto` e `min-height: 0`.
- [ ] **Passo 2:** reflow interno com grades intrínsecas escopadas em `#tab-geral`: `.identity-fields-grid` → `repeat(auto-fit, minmax(150px,1fr))`; `.vitals-column` e `.combat-stats-row` → `repeat(auto-fit, minmax(170px,1fr))` com `display:grid`; origem empilha herança e fortuna quando estreita (`auto-fit minmax(200px,1fr)`); `.radar-column` ocupa a largura toda. Usar `@container` só para exceções (ex.: nome do personagem reduz de fonte em cards muito estreitos).
- [ ] **Passo 3:** estilo da alça (aparência discreta em repouso, destaque no hover/foco, `touch-action: none`, `cursor: grab`), das bordas (faixas de 8 px com cursores `ew-resize`/`ns-resize`/`nwse-resize`, quase invisíveis até o hover) e do retângulo-fantasma. Usar a skill `frontend-design:frontend-design` para o acabamento visual dentro da paleta existente (`--gold1`, `--p2`, `--ink*`, fundo `#f4ead2`).
- [ ] **Passo 4:** `@media (max-width: 760px)`: `grid-template-columns: 1fr; grid-auto-rows: auto;` cards com `grid-column: 1/-1 !important; grid-row: auto !important`; `.card-alca` e `.card-borda-*` com `display:none`.
- [ ] **Passo 5:** verificar com `node --test js/core/*.test.mjs` (nada deve mudar) e inspeção visual na Tarefa 4.

---

### Tarefa 4: Controlador — posição, arraste, bordas, teclado e altura automática

**Arquivos:**
- Reescrever: `js/ui/geral-blocos.js`
- Modificar: `js/main.js` (apenas se a ordem de inicialização exigir; `initGeralBlocos()` já roda antes do radar)

**Interfaces:**
- Consome: `normalizarLayout`, `posicionar`, `compactar`, `redimensionar`, `PADRAO`, `LARGURA_MIN`, `COLUNAS` (Tarefa 1).
- Produz (mantém a API que o serializer já importa): `initGeralBlocos(): void`, `getGeralLayoutState(): object | null`, `setGeralLayoutState(raw?: unknown): void`; novos: `getRetrato(): { z, x, y, r }` e `setRetrato(e: { z, x, y, r }): void` (grava no estado, reaplica e dispara o autosave).

- [ ] **Passo 1:** `initGeralBlocos`: criar a alça e as três bordas dentro de cada `.card-geral`; ligar ícones (a função `decorarIcones` atual, sem mudança); manter a barra com "Restaurar padrão" (único botão; sem "Personalizar layout").
- [ ] **Passo 2:** altura automática: um `ResizeObserver` em cada `.card-corpo` converte `offsetHeight` em linhas (`ceil(px / 8)`); `alturas[id] = max(conteúdo, h ?? 0)`; ao mudar, reaplicar `compactar`. Aplicar posição com `gridColumn = "col+1 / span w"` e `gridRow = "row+1 / span altura"`.
- [ ] **Passo 3:** arraste pela alça com pointer events (`setPointerCapture`): o card levantado segue o ponteiro (transform); calcular a célula de destino a partir do ponteiro; mostrar `.card-fantasma` na célula e os demais cards já na posição prevista por `posicionar`; soltar grava; Esc cancela. Ignorar arraste se a janela está na faixa mobile.
- [ ] **Passo 4:** bordas: arraste muda `w`/`h` via `redimensionar` (passo de coluna = largura da coluna + 10 px; passo de linha = 8 px); `h` nunca fica abaixo do conteúdo (guarda `null` se igual ao conteúdo).
- [ ] **Passo 5:** teclado na alça (foco por Tab): setas movem 1 célula, Shift+setas redimensionam; anunciar a posição em `aria-label`.
- [ ] **Passo 6:** `matchMedia('(max-width: 760px)')`: ao mudar, remover/recolocar estilos inline de posição sem alterar o estado salvo (Foco 5).
- [ ] **Passo 7:** verificar no mock (recarregar, esperar ~7 s): em 1280 px tirar captura e conferir por script que nenhum par de `.card-geral` se sobrepõe (`getBoundingClientRect`); arrastar `vitais` para cima de `identidade` com eventos reais (`pointerdown/move/up`) e conferir ausência de sobreposição e persistência de `getGeralLayoutState()`; redimensionar `combate` para largura mínima e conferir que nada vaza (`scrollWidth <= clientWidth` em cada `.card-corpo`); clicar "+" em casos especiais da Defesa e conferir que o card cresce sem sobrepor (Foco 2); repetir captura em 1024, 768 e 375 px. Esperado: tudo sem erro no console.

---

### Tarefa 5: Retrato — visualizador em tela cheia com editor

**Arquivos:**
- Criar: `js/ui/retrato-viewer.js`
- Modificar: `js/main.js` (importar e chamar `initRetratoViewer()` logo após `initPortrait()`)
- Modificar: `css/geral-blocos.css` (seção do visualizador e remoção do que era do slider/arraste no card)
- Modificar: `js/ui/geral-blocos.js` (remover o controle de zoom, a roda e o arraste de enquadramento que hoje vivem no card)

**Interfaces:**
- Consome: `getRetrato()`, `setRetrato()` (Tarefa 4); `enquadramento`, `moldura` (Tarefa 1).
- Produz: `initRetratoViewer(): void`. O `border-radius` da moldura = `r / 2 %` aplicado ao `.info-img` do card e ao quadro do visualizador, via variável CSS `--retrato-raio`.

- [ ] **Passo 1:** clique (ou Enter/Espaço, com `tabindex=0` e `role="button"`) em `#retrato-img`, apenas quando a imagem está visível, abre um `div.retrato-visualizador` (`role="dialog"`, `aria-modal`) com a imagem inteira, botão Fechar (Esc também) e botão Editar. Sem imagem visível não abre nada (Foco 4).
- [ ] **Passo 2:** botão Editar mostra dois sliders: "Zoom" (1–3, passo 0,05) e "Arredondamento da moldura" (0–100 %, com valor numérico visível). Arrastar a imagem posiciona; a roda também dá zoom; prévia ao vivo da moldura no quadro. Concluir grava via `setRetrato`; Cancelar descarta; Esc em edição cancela a edição, não fecha tudo.
- [ ] **Passo 3:** URL que falha: o listener existente em `portrait.js` já limpa a imagem; garantir que o visualizador fecha se a imagem some enquanto aberto.
- [ ] **Passo 4:** verificar no mock: carregar `/image/teurgista.svg` no campo de URL; clicar abre; Editar; zoom 2×; arredondamento 100 % deixa a moldura oval; Concluir; recarregar o estado com `setGeralLayoutState(getGeralLayoutState())` e conferir `--retrato-raio` e o `transform`. Sem imagem: clicar no card não abre nada. Esperado: sem erro no console; captura de tela do visualizador e do card.

---

### Tarefa 6: Integração, limpeza e verificação final

**Arquivos:**
- Modificar: `js/core/sheet-serializer.js` (somente se a API de estado mudou; hoje usa `getGeralLayoutState`/`setGeralLayoutState`)
- Remover do CSS e do JS tudo o que ficou sem uso da tentativa anterior (`.bloco-*`, `.retrato-zoom`, `.retrato-controles`, `PADROES` antigos)

- [ ] **Passo 1:** conferir ciclo salvar/restaurar pelo serializer no mock (`serializeSheet()` → mexer em cards → `deserializeSheet(snapshot)` ⇒ posições idênticas) e que uma ficha sem `layoutGeral` abre no padrão (Foco 1).
- [ ] **Passo 2:** `node --test js/core/*.test.mjs` (esperado: tudo passa). Buscar referências mortas: `grep -rn "data-bloco\|retrato-zoom\|bloco-barra" ficha.html js css` ⇒ vazio.
- [ ] **Passo 3:** passada final com a skill `superpowers:verification-before-completion`: capturas de 1280, 1024, 768 e 375 px, console sem erros, fluxo completo (arrastar, redimensionar, retrato, seletor de classe, Monstro marcado/desmarcado afetando o cálculo de PV/PM).
- [ ] **Passo 4:** relatório ao usuário dizendo o que foi verificado e o que não foi (e2e não executáveis aqui; Firebase real não testado).
