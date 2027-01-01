# Inventário: estudo da interface

Segunda etapa. A primeira ([estudo.md](estudo.md)) levantou regras e dados. Esta cruza as oito referências com a nossa tela e mostra, em imagens, como a aba pode ficar.

As imagens são esboços montados dentro da ficha local, com as medidas, fontes e cores reais. Nada foi alterado na ficha: os botões ainda não funcionam.

## 1. Resumo

- **Recomendo a direção A, a mochila aberta.** A aba vira uma bolsa de couro: bolsos em grade, uma cinta que mede o peso e o item aberto em papel, logo abaixo de onde se tocou.
- **O espaço útil é de 820 px no computador e 362 px no celular.** Por isso o detalhe abre dentro da grade, e não numa coluna ao lado.
- **O cartão é um só.** O tipo do item troca uma peça dele, e a raridade acrescenta acabamento à mesma moldura.
- **Modificações e encantamentos já têm lugar:** são os fios que saem do desenho da arma. A próxima fase preenche esse lugar, sem redesenhar.

![De onde veio cada parte](esbocos/rodada-1/0-de-onde-veio-cada-parte.jpg)

## 2. O que cada referência entrega

| # | Referência | Entra | Muda para caber | Fica de fora |
|---|---|---|---|---|
| 1 | Caderno desenhado | Círculo a lápis no item aberto; contagem "3/4" | O detalhe vai para baixo do item | Duas páginas lado a lado: não cabem no celular |
| 2 | Colagem gótica | Papel claro sobre fundo escuro; vermelho só para ônus | Uma folha aberta por vez | Sobreposição de papéis, que esconde informação |
| 3 | Bolsa antiga, dourado no preto | Fios que apontam partes; etiqueta pendurada; acabamento das gravuras | Até três fios por item | Textos miúdos em volta do desenho |
| 4 | Mochila em quadrados | A grade; quantidade no canto; moedas à parte | Ela se arruma sozinha | Encaixar peça por peça |
| 5 | Ficha do Mausritter | Mãos, corpo e mochila em zonas separadas | Duas mãos viram dois bolsos | Cartas soltas para recortar |
| 6 | Mochila de 24 espaços | Peso contado em espaços | Vira a cinta com um furo por espaço | Um bolso por espaço: a Armadura Pesada comeria dez |
| 7 | Bolsa costurada | Costura, alça, aba, fecho e fivela | Só onde separam ou medem algo | O traço de desenho animado |
| 8 | Ficha OSR com sacos | Total carregado; bolsa de moedas | Fica no topo da aba | Os sacos com limite próprio, que servem depois para a Besta |

As referências 5 a 8 têm traço de desenho animado, que você já disse não querer. Delas aproveitei a organização. O acabamento vem da 3.

## 3. Três direções

| | A. Mochila aberta | B. Caderno | C. Catálogo |
|---|---|---|---|
| Referências | 3, 4, 5, 6 e 7 | 1 e 2 | 3 e 8 |
| Ponto forte | Vê tudo de uma vez; mostra o que está em uso | O mais leve e delicado | O melhor para ler números e comparar |
| Ponto fraco | Os números dos itens guardados só aparecem ao abrir | Sem nomes na grade; no celular o detalhe vai para longe do item | O mais comprido; é a lista de hoje, mais bonita |
| Celular | Igual, com 4 colunas | Precisa de outro desenho | Uma coluna longa |

**Por que A:** é a única que responde "o que estou usando?" sem ler nada, e a mesma regra de grade serve do celular ao computador. Ela já leva o melhor das outras: o círculo a lápis de B e a prancha com fios de C.

[Direção B](esbocos/rodada-1/10-direcao-b-caderno.jpg) · [Direção C](esbocos/rodada-1/11-direcao-c-catalogo.jpg)

## 4. Como a direção A funciona

![A mochila aberta](esbocos/rodada-1/1-mochila-aberta.jpg)

### 4.1 De cima para baixo

1. **Busca, dinheiro e Hierarquia.** Um campo só: mostra primeiro o que você tem, depois o que existe no livro. O bolso com **+** abre a mesma busca.
2. **Cinta de peso.** Um furo por espaço e a fivela no peso atual. Furos claros são mãos e corpo; dourados são a mochila; vazios são o que ainda cabe. O número exato fica ao lado.
3. **Em mãos e No corpo.** Só aqui o item mostra o número que importa: dano, Defesa, deslocamento.
4. **Aba da mochila.** Os rebites contam as raridades. Tocar em um acende os itens que contam no limite.
5. **Bolsos.** Desenho, nome e etiqueta. Um losango marca item melhorado.

Numa tela de 720 px de altura aparecem, sem rolar, mãos, corpo e a primeira fileira da mochila.

### 4.2 Tamanho dos bolsos

| Peso de uma unidade | Bolso |
|---|---|
| 0 ou 1 | um |
| 2 a 4 | dois, deitado |
| 5 ou mais | quatro, em quadrado |

O tamanho é uma pista do peso, não a conta. No corpo todo item ocupa um bolso; em mãos, um por mão.

### 4.3 Ações

| Quero | Computador | Celular |
|---|---|---|
| Ver o item | Clicar | Tocar |
| Equipar ou guardar | Arrastar, ou abrir e clicar no botão | Abrir e tocar no botão |
| Usar uma dose | Abrir, **Usar** | Abrir, **Usar** |
| Mudar a ordem | Arrastar | Segurar e arrastar |
| Editar um campo | Clicar no campo, com o cartão aberto | Tocar no campo |
| Excluir | Lixeira, dois cliques | Lixeira, dois toques |

Tudo que se faz arrastando tem um botão equivalente. Depois de usar, a ficha oferece desfazer.

### 4.4 O item aberto

![A arma aberta](esbocos/rodada-1/2-arma-aberta.jpg)

- À esquerda, o desenho; à direita, nome, números, texto e ações. No celular, um embaixo do outro.
- Uma ação forte por item, sempre no mesmo lugar: Guardar, Empunhar, Usar.
- Os números mostram o valor final. O Montante causa 2d8; com Brutal, aparece 3d8. A origem fica nos Incrementos.
- Dados saem na fonte Odisseia Dados. PV, PM, RD e os outros recursos usam a cor deles também aqui, o que os esboços ainda não mostram.
- "Entregar", nos esboços, é uma sugestão para o futuro: passar o item para outra ficha. Não entra na base.

![Consumível aberto](esbocos/rodada-1/3-consumivel-aberto.jpg)

## 5. Um cartão, seis acabamentos

![Escada de raridades](esbocos/rodada-1/5-escada-de-raridades.jpg)

| Raridade | O que a moldura ganha |
|---|---|
| Banal | Nada, só um pesponto |
| Comum | Fio simples |
| Incomum | Cantos recortados |
| Raro | Fio duplo e losangos |
| Épico | Volutas e fundo tingido |
| Lendário | Folhas nos cantos e raios gravados |

A diferença está na forma, então dá para reconhecer sem depender da cor. O cartão aberto segue a mesma escada:

![A mesma arma em três raridades](esbocos/rodada-1/6-mesma-arma-tres-raridades.jpg)

O Montante nasce Incomum. Cada melhoria sobe um passo: Brutal leva a Raro, Certeira a Épico e Furiosa a Lendário.

### 5.1 O que o tipo troca

![Cartão por tipo](esbocos/rodada-1/7-cartao-por-tipo.jpg)

| Tipo | Peça própria |
|---|---|
| Arma | Fios de melhoria; dano e crítico |
| Proteção | Escudos com Defesa e RD |
| Consumível | Doses que se esvaziam |
| Munição | Balas ou flechas, ligadas à arma |
| Cetro e Fonte | Escola que conjura; fios de melhoria |
| Acessório | A perícia ou o efeito |
| Básico | Nenhuma: o cartão limpo |

### 5.2 Preparado para modificações e encantamentos

- **Vaga livre** é um fio tracejado que já diz o próximo passo e o custo: "até Épico, A$ 700".
- **Vaga ocupada** é um fio cheio com o nome e o efeito.
- **Encantamento** aparece em vermelho, com o ônus sempre à vista.
- Tocar no fio abre a lista do que serve para aquele item, como nos aprimoramentos de Magias. O campo que muda dá o lampejo de sempre.
- **Limite do desenho:** três fios cabem bem. Se um item puder ter mais, o quarto em diante vira lista embaixo do desenho.

## 6. Situações extremas

![Sobrecarga e mochila vazia](esbocos/rodada-1/8-sobrecarga-e-vazia.jpg)

- **Sobrecarga:** a cinta dobra de escala, o excesso fica vermelho e uma frase diz a penalidade e quanto tirar.
- **Vazia:** a bolsa aparece fechada e a tela diz o que fazer.
- **Muitos itens:** a grade só ganha fileiras. A busca e os rebites filtram.

## 7. Celular

![Celular](esbocos/rodada-1/4-celular.jpg)

Quatro colunas, bolsos de cerca de 80 px e botões de 44 px. A Hierarquia desce para a aba da mochila. O item abre embaixo da própria fileira, então ninguém perde o lugar. Conferi em 390 e 360 px de largura.

No [tablet](esbocos/rodada-1/4b-tablet.jpg) a grade tem seis colunas e o item aberto também empilha.

## 8. Temas

![Quatro temas](esbocos/rodada-1/9-quatro-temas.jpg)

O primeiro teste falhou: nos temas escuros, os nomes sumiam sobre o couro. A solução foi escolher a cor do texto pelo contraste com o couro. Testei quatro temas dos 40 e cores próprias ainda não. As cores de raridade são as únicas fixas, com uma versão para papel claro e outra para papel escuro.

## 9. Desenhos

Há 20 desenhos prontos: 19 gravuras do [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Pearson_Scott_Foresman_publisher), todas em domínio público, e o Montante, que desenhei. A mesma coleção tem mais de 4 mil desenhos a pena, o que deve cobrir quase todo o catálogo. Quando faltar, entra o ícone que a ficha já tem.

Cada desenho é guardado só como forma e recebe a cor do tema. Um item criado pelo jogador escolhe um desenho da coleção, um ícone ou uma imagem própria.

## 10. Plano ajustado

| Fase | Entrega | Precisa de você |
|---|---|---|
| **1. A base** | Bolsa, cinta, zonas, prancha por tipo, molduras, celular. Inclui os dados mínimos: onde o item está, usos e o vínculo com o item do livro. Corrige os defeitos de peso, Defesa e nome | Direção; dúvida da sobrecarga |
| **2. Usar** | Botão Usar, recargas e munição ligada ao ataque | Nada |
| **3. Melhorar** | Modificações e encantamentos nos fios | Quantas cabem por item; melhorar um Lendário |
| **4. Depois** | Sacos e carga da Besta, entregar item a outra ficha | Se interessa |

No plano anterior, o visual era a terceira fase. Ele sobe, porque as zonas "em mãos" e "no corpo" resolvem ao mesmo tempo a aparência e o defeito de tudo somar na Defesa.

## 11. O que ainda não foi testado

- Arrastar, abrir e fechar: são imagens, sem movimento.
- Uso com leitor de tela e só com teclado.
- Desempenho num celular simples. Os 20 desenhos somam cerca de 460 KB; com o catálogo inteiro, a ficha deve carregar só os que aparecem na tela.
- Fichas reais com dezenas de itens.
