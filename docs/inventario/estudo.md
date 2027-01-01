# Aba Inventário: estudo antes da reformulação

29/12/2026 · branch `reformulacao-inventario` · só estudo, nenhum código foi alterado.

Fontes: o código da aba, o catálogo do site (62 itens), o livro *Odisseia 0.2* (Google Docs) e testes na ficha de demonstração (`?mock=1`). Onde eu escrevo **proposta**, é opinião minha para você aprovar ou recusar. O resto é fato conferido.

## 1. Conclusões principais

1. **Os números do catálogo estão certos; o problema é a ficha não saber usá-los.** Raridade, peso, dano, crítico, defesa e RD batem com o livro, com uma exceção: a Faca, que entra com 1d4 em vez de 1d6. Mas o item guarda só dois textos soltos ("Valor 1" e "Valor 2"), então um item criado pelo jogador nunca funciona de verdade.
2. **A ficha confunde "ter" com "usar".** Toda proteção da mochila soma na Defesa. Armadura Leve + Armadura Pesada + Escudo Leve deram Defesa 27 e RD 11 no teste.
3. **Personalizar quebra o item.** Renomear "Mochilão" para "Mochilão do Vô" desliga o +5 de inventário, porque o efeito é achado pelo nome exato.
4. **Um capítulo inteiro do livro não existe na ficha:** Modificações (16) e Encantamentos (13). É a parte que mais entrega "itens completos" e "customização" de uma vez.
5. **Nenhum item pode ser usado.** Poção, bomba, munição, antídoto: tudo é descontado à mão.
6. **Recomendação:** dar ao item campos reais, uma situação (em mãos, vestido, na mochila), um botão Usar e melhorias, vestido por um cartão no espírito do que fizemos em Magias. Em fases, começando pelos defeitos que hoje dão número errado (seção 8).

## 2. O que existe hoje na aba

| Print | O que mostra |
|---|---|
| [1](prints/1-lista-fechada.jpg) | Lista fechada, com topo, contadores e cartões |
| [2](prints/2-cartoes-abertos.jpg) | Cartões abertos: proteção, arma, fonte, vestimenta |
| [3](prints/3-vestimenta-equipado.jpg) | Vestimenta com "Equipado" e a escolha de perícia |
| [4](prints/4-pocao-cronos-raridade.jpg) | Poção Cronos (épica) mostrada como Banal |
| [5](prints/5-combate-ataque-duplicado.jpg) | Ataque duplicado em Combate depois de desfazer |
| [6](prints/6-celular-topo.jpg) | Celular: o que aparece antes do primeiro item |
| [7](prints/7-celular-cartao-aberto.jpg) | Celular: cartão aberto |
| [8](prints/8-com-grimorio-aberto.jpg) | Aba com o Grimório aberto ao lado |

**Topo:** busca, botão +, peso atual/máximo, Fortuna em A$, Hierarquia, contador das seis raridades e o aviso de limite.

**Cartão fechado:** peso, nome, quantidade e lixeira. A raridade é só uma faixa fina na lateral. O dano da espada e a Defesa da armadura não aparecem.

**Cartão aberto:** raridade e estado (padrão, anular, comprado), descrição, categoria, Valor 1 e Valor 2.

### 2.1 De onde vem cada informação

| Informação | Como é calculada hoje | Onde vive |
|---|---|---|
| Inventário máximo | Classe + Força + incrementos (Mochilão, poderes) | `core/calculation.js` |
| Peso atual | Soma de quantidade × peso, mais o peso extra de poderes | `ui/inventory.js` |
| Limite por raridade | Tabela da Hierarquia; igual à do livro | `ui/inventory.js` |
| Contagem de raridade | 1 por cartão no estado "padrão", seja qual for a quantidade | `ui/inventory.js` |
| Arma → Combate | Cria um cartão de ataque **uma vez**, ao entrar | `core/item-effects.js` |
| Proteção → Defesa, RD, deslocamento | Soma **todas** as proteções da lista | `core/item-effects.js` |
| Fonte → Teurgia | LA e grau pela raridade; igual à tabela do livro | `core/item-effects.js` |
| Efeito passivo | Só 5 itens, pelo nome exato | `core/efeitos-passivos.js` |
| Catálogo | 62 itens: 30 básicos, 26 armas, 5 proteções, 1 fonte | `data/itens.json` |
| Imagem do item | **Não existe.** Só a letra da raridade e o ícone da categoria | - |

Os cinco itens com efeito automático são Mochilão, Calçado de Marcha, Escudo de Pulso, Utensílio e Vestimenta.

**O que fica salvo em cada item:** nome, quantidade, peso, raridade, estado, categoria, descrição, Valor 1, Valor 2, equipado, escolha e uma **cópia congelada** do catálogo. Por causa dessa cópia, corrigir um item no catálogo não corrige as fichas que já o têm.

**Outras partes que tocam em itens:** o Grimório filtra por hierarquia, peso e cota; poderes como Contrabando, Item de Sucata, Podre de Rico e Bolso Mágico já mexem no inventário; a Besta tem um inventário próprio, separado e preenchido à mão; a visão de jogo não mostra itens.

## 3. O que está errado hoje

Todos vistos acontecendo na ficha de demonstração, salvo quando indico "código".

**Dão número errado na mesa**

| # | Defeito | Exemplo |
|---|---|---|
| 1 | Toda proteção soma, mesmo guardada | Três proteções: Defesa 27, RD 11 |
| 2 | Teurgista e Treinador com o inventário trocado (código) | Teurgista: ficha 5+FOR, livro 2+FOR. Treinador: ficha 2+FOR, livro 5+FOR |
| 3 | Sobrecarga só pinta de vermelho | 35/2 e nenhuma penalidade |
| 4 | Faca causa 1d4 | O livro diz 1d6 |
| 5 | Deslocamento perde a casa decimal | Armadura Pesada: 9 m vira 4, deveria ser 4,5 |
| 6 | Vestimentas iguais acumulam | Duas na mesma perícia dão +4; pelo livro, a mesma origem não acumula |
| 7 | "Épico" com acento não é reconhecido | Poção Cronos vira Banal e foge do limite |
| 8 | Contador de Banal sempre em 0 | Com dois itens banais na lista |

**Perdem ou desligam informação**

| # | Defeito |
|---|---|
| 9 | "Valor 2" nunca chega ao cartão nos itens do catálogo (31 itens, incluindo o dano de toda arma) |
| 10 | Mudar nome ou dano do item não muda o ataque: "Montante do Rei" 3d8 continuou "Montante" 2d8 |
| 11 | Remover a arma mantendo o ataque e depois desfazer duplica o ataque |
| 12 | Desfazer esquece o "Equipado" |
| 13 | Renomear um dos 5 itens com efeito desliga o efeito |
| 14 | Armadura criada pelo jogador não muda nada, mesmo escrevendo "DEF +12 / RD +12" |
| 15 | Munição é um número solto no ataque; não conversa com Flecha/Virote nem Munição |

**Atrapalham o uso**

| # | Defeito |
|---|---|
| 16 | No celular, cinco blocos aparecem antes do primeiro item |
| 17 | Botões + e − com 14 × 14 px no celular; o recomendado é perto de 44 px |
| 18 | "Fortuna" e "Hierarquia" quase ilegíveis sobre o fundo escuro |
| 19 | "Raridade" e "Estado" dividem o mesmo selo; nada indica que são dois controles |
| 20 | A lista tem só uma ordem fixa: sem filtro, seções ou arrastar |

**Descrições:** das 62, 27 são iguais às do livro e 35 diferem. Cerca de 5 são só correção de texto; as outras cerca de 30 resumiram demais e **perderam regra**. Exemplos: a Poção de Cura perdeu o arremesso a 6 m; o Frasco de Veneno perdeu a metade no sucesso, a DT 18 para notar e o dano por turno; o Montante perdeu o acúmulo de dano.

## 4. O que o livro tem e a aba não usa

### 4.1 Modificações: +1 raridade cada

| Tipo | Modificações | O que mudaria na ficha |
|---|---|---|
| Arma | Brutal +1 dado · Certeira +2 no ataque · Cruel e Letal (margem +2 / crítico +0,5) · Pesada, dado sobe 1 passo · Tática, empunhadura cai 1 | O ataque em Combate |
| Proteção | Densa RD +2 e +1 peso · Discreta −2 peso e −2 Defesa · Reforçada +2 Defesa · Ungida RD 5 mágico | Defesa, RD, peso |
| Acessório | Aprimorado +2 vira +5 · Bolso Extra +2 inventário · Versátil, segunda perícia | Perícias, inventário |
| Cetro e Fonte | Canalizador +5 dano e cura · Reduzido, peso 0 · Uso-duplo, vira arma | Magias, peso, ataque |

Travas do livro: Pesada não entra em arma de 1d12; Tática não entra em arma Leve; Discreta não entra em Armadura Pesada.

### 4.2 Encantamentos: +1 raridade e um ônus

| Tipo | Encantamentos |
|---|---|
| Arma (máx. 2) | Definidora · Possuída · Peso-Pena · Espectral · Imbuída · Furiosa |
| Proteção | Espinhenta · Protetora · Sem-Brecha · Viva |
| Acessório | Absoluta · Baú · Da Sorte |

O ônus, por padrão, dura até o próximo Descanso **mesmo se a pessoa largar o item**. Isso é difícil de lembrar na mesa, e é o tipo de coisa que a ficha deve lembrar.

**Custo para subir a raridade:** B→C A$20 · C→I A$80 · I→R A$200 · R→E A$700 · E→L A$2.000.

**Detalhe que muda o desenho:** as magias Aprimoramento Forçado e Encantamento Forçado põem melhorias por uma cena. Logo, toda melhoria precisa poder ser **permanente ou temporária**.

### 4.3 Usar, sacar e vestir

| Regra | Itens |
|---|---|
| Uso único | Poções, Bomba, Pó de Sumiço |
| Usos contados | Antídoto 4 · Cabeça de Medusa 5 · Conjunto Cirúrgico 3 · Frasco de Veneno 3 |
| Usos que só o Cronista sabe | Contra-temporal, 1d12 |
| Recarrega | Lampião Carmesim por cena · Amolador por Descanso |
| Gasta PM | Concha Chorosa 2 ou 3 · Pó de Sumiço 2 · Foice 2 · Shuriken 1 · Poção Mística |
| Gasta munição | Arco, balestra e revólver 1 · rifle e espingarda 2 |
| Kits de 20 | Flecha/Virote · Shuriken (Munição vem com 10) |

- Sacar ou guardar custa uma ação de coesão. Beber ou usar costuma custar a protagonista.
- O livro trata mãos como recurso: arma Leve, Uma mão ou Duas mãos; o escudo ocupa uma; o Cetro pede as duas.
- "Escudos acumulam com armaduras" só faz sentido se armadura com armadura **não** acumula.

### 4.4 Traços e exigências das armas

Adaptável, Ágil, Alongada, Desbalanceada, Dupla, Versátil e arremessável são regras curtas que hoje estão perdidas no meio da descrição. O mesmo vale para as exigências: Montante pede FOR 6 (e 8 para não sofrer −1d20), Escudo Pesado pede FOR 5, Katana com uma mão pede Lutar IV.

### 4.5 Também fora da ficha

- PV e RD do item, quebrar e Consertar.
- Vender na cidade pelo preço da tabela (B 0 · C 20 · I 100 · R 300 · E 1.000 · L 3.000).
- Carga na Besta. Ingredientes para Cozinhar, que nem existem no catálogo.
- Poderes sobre itens ainda sem automação: Lucro, Orgulho dos Achados, Inovação Congênita, Recuperar Munição, Armazém do Mago, Homebrew, Jóia da Alma, Consertador, Estilo de Duas Armas, Máquina Retida.
- Cetro Especial e Conjuração Inerte não conferem se há mesmo um Cetro na ficha.

## 5. Decisões que eu tomaria (propostas)

**Precisa entrar**

| O quê | Por quê |
|---|---|
| Campos reais por tipo de item | Tudo depende disso: arma com dano, crítico, alcance, tipo e empunhadura; proteção com Defesa, RD e penalidade |
| Situação: Em mãos, Vestido, Na mochila | Corrige a soma de proteções e dá sentido às mãos |
| Botão Usar | É o maior ganho de facilidade: gasta o uso, a unidade e o PM, e mostra a ação |
| Munição ligada à arma | Um número só, no lugar de dois que discordam |
| Modificações e Encantamentos | Maior ganho de customização, com regra pronta no livro |
| Sobrecarga de verdade | Hoje a regra mais básica da aba não acontece |
| Ícone próprio, e imagem opcional por link | O item vira "seu"; a ficha já tem 328 desenhos e o seletor pronto |

**Deve sair ou ser unido**

| O quê | Destino |
|---|---|
| Valor 1 e Valor 2 | Viram campos com nome; o texto antigo é preservado (seção 7.7) |
| Caixa "Equipado" em só 5 itens | Vira a situação, igual para todos |
| Raridade e Estado no mesmo selo | Separam-se: raridade é do item; "não conta no limite" é outra coisa |
| Aviso "Limite de raridade excedido!" | O próprio contador da raridade já avisa; sobra uma faixa de altura |
| Estilos mortos da aba | Limpar junto com o visual novo |

**Eu deixaria de fora agora**

| O quê | Por quê |
|---|---|
| Simular mercados e loja | É cena de interpretação; basta um "Vender" que soma o A$ |
| PV e RD de cada item | Muito número para algo raro; uma marca "Quebrado" resolve |
| Grade com encaixe de peças | Bonita em videogame, lenta no celular; peso já é a regra do livro |
| Criador livre de efeitos | Bom depois; as melhorias do livro cobrem quase tudo antes |
| Unir com o inventário da Besta | Merece trabalho próprio; aqui basta poder marcar "Na Besta" no futuro |

## 6. Referências

| Referência | O que levar | O que evitar |
|---|---|---|
| [D&D Beyond, recipientes](https://www.dndbeyond.com/posts/1054-its-in-the-bag-how-to-use-containers-on-your) | Bolsa com nome próprio e chave que decide se o peso conta | Vários recipientes sem necessidade |
| Foundry D&D 5e ([0.9](https://newreleases.io/project/github/foundryvtt/dnd5e/release/release-0.9.0), [1.2](https://newreleases.io/project/github/foundryvtt/dnd5e/release/release-1.2.0)) | Atacar ou usar já desconta munição e usos | Janela de confirmação a cada uso |
| [Pathfinder 2e](https://2e.aonprd.com/Rules.aspx?ID=2143) | Empunhado, vestido e guardado: quase igual às regras do Odisseia | - |
| Críticas a Baldur's Gate 3 ([Gfinity](https://www.gfinityesports.com/article/why-baldurs-gate-3s-inventory-needs-a-simpler-system), [Dexerto](https://dexerto.com/baldurs-gate/baldurs-gate-3-players-call-for-major-inventory-change-to-fix-frustrating-management-2375245), [PCGamesN](https://www.pcgamesn.com/baldurs-gate-3/mod-inventory-management)) | Filtro e busca por tipo | Lista toda igual, com ordenação ruim: é o que temos hoje |
| Aba Magias do site | Cartão básico com camadas pequenas por tipo, leitura antes de enfeite, clique no campo para editar, lampejo na mudança | - |

## 7. O desenho que junta tudo

### 7.1 A ideia

Um item responde a quatro perguntas, sempre na mesma ordem: **o que é** (tipo, ícone, raridade), **onde está** (em mãos, vestido, mochila), **o que faz** (números e botão Usar) e **o que tem de especial** (melhorias, ônus, história).

### 7.2 O item por dentro

| Grupo | Campos |
|---|---|
| Todo item | nome, ícone, imagem opcional, tipo, raridade base, peso, quantidade, situação, descrição |
| Arma | dano, tipo de dano, margem, multiplicador, alcance, empunhadura, traços, munição que usa |
| Proteção | Defesa, RD, penalidade de deslocamento, se é armadura ou escudo |
| Consumível | usos atuais e máximos, recarga, ação, PM, rolagem |
| Acessório | perícia ou efeito, valor |
| Cetro e Fonte | LA e grau, como já funciona |
| Melhorias | lista: qual, permanente ou temporária, escolha feita |

Três regras seguram o resto:

1. **O vínculo é com o item de origem, não com o nome.** "Mochilão do Vô" continua sendo um Mochilão.
2. **Raridade mostrada = raridade base + melhorias permanentes.** Tirar a melhoria devolve a raridade sozinha.
3. **O campo mostra só o valor final.** Um Brutal numa espada de 1d10 mostra 2d10; a origem aparece nos Incrementos. É a sua regra de sempre.

### 7.3 Onde está

- **Em mãos:** conta mãos. Se passar de duas, avisa e não bloqueia, porque poderes mudam isso.
- **Vestido:** uma armadura e até duas vestimentas dão bônus. As demais ficam vestidas sem efeito, com o motivo escrito.
- **Na mochila:** pesa, mas não dá bônus. O Mochilão conta como vestido.
- O ataque da arma guardada continua em Combate, apagado, com um toque para sacar.

### 7.4 Usar

- Um botão no cartão fechado, só em quem tem uso. Mostra o custo: *Usar · protagonista · 2 PM*.
- Ao tocar: rola o que houver (com a fonte de dados da ficha), desconta uso, unidade e PM, e oferece desfazer.
- Acabou: o item fica apagado com "0 usos"; não some, porque pode recarregar ou ser recomprado.
- A cura rolada não entra sozinha nos PV: a poção pode ser para outra pessoa. A ficha pergunta "aplicar em mim".
- Contra-temporal mostra "usos: só o Cronista sabe".

### 7.5 Melhorar

Funciona como os aprimoramentos de Magias: uma lista no cartão aberto, só com o que serve para aquele tipo. As proibidas aparecem apagadas com o motivo ("já é 1d12").

Ao marcar, os campos afetados brilham, a raridade sobe um passo e o custo aparece (*C → I · A$80*). Encantamentos ficam separados das modificações e mostram o **ônus sempre visível**, com a marca "ativo até o Descanso" depois do primeiro uso.

### 7.6 Visual, em palavras

**Um cartão coringa, com camadas discretas.** A base é a mesma para todos; o tipo muda pouco:

| Tipo | Camada própria |
|---|---|
| Arma | Dano grande à direita, com margem e multiplicador ao lado |
| Proteção | Defesa e RD em destaque, na cor do recurso |
| Consumível | Marcas de uso que se apagam uma a uma |
| Acessório | A perícia e o bônus |
| Cetro e Fonte | Runa no tom da Teurgia |
| Básico | Só o cartão, limpo |

**Raridade como acabamento, não só cor.** Banal sem moldura; Comum com fio simples; Incomum e Raro com cantos trabalhados; Épico e Lendário com moldura gravada. Quem não distingue cores ainda reconhece. As cores seguem o tema.

**Fechado, lê-se sem abrir:** ícone, nome, o número que importa, usos ou quantidade e o botão Usar. Peso fica pequeno. A lixeira sai da linha e vai para dentro do cartão, com dois cliques.

**Topo em uma faixa só:** barra de peso com o ponto da sobrecarga marcado, A$, Hierarquia e as seis raridades em fichinhas. Tocar numa raridade filtra a lista.

**Lista em seções:** Em mãos · Vestido · Mochila, com filtro por tipo. Cada seção pode ser recolhida, e os itens podem ser arrastados.

**Celular:** a faixa do topo vira duas linhas, os botões têm no mínimo 44 px e o primeiro item aparece sem rolar.

**Imagem:** o ícone é o padrão, com cor e desenho escolhidos no seletor que já existe. A imagem por link aparece só no cartão aberto, como gravura, para a lista não pesar.

Esboço do cartão fechado:

```
┌───────────────────────────────────────────────────────┐
│ ⚔  Montante do Rei          3d8+FOR · 20/x2.5   peso 5│
│    Raro · Brutal                          [ Guardar ] │
├───────────────────────────────────────────────────────┤
│ ⚗  Antídoto                 ● ● ● ○             peso 1│
│    Comum                          [ Usar · protag. ]  │
└───────────────────────────────────────────────────────┘
```

O Montante causa 2d8; com Brutal, o cartão mostra direto 3d8.

### 7.7 Fichas que já existem

- Nenhum dado some. Valor 1 e Valor 2 que casam com o catálogo viram campos; o que foi escrito à mão e não for entendido vai para o fim da descrição.
- Nenhum número muda ao abrir. Toda proteção que soma hoje entra como em uso; se houver duas armaduras, a ficha avisa e o jogador escolhe.
- Exceção honesta: corrigir o inventário de Teurgista e Treinador muda o limite dessas fichas. Vale avisar a mesa antes.

### 7.8 O que já temos pronto

Edição no lugar, lampejo, seletor de cor e ícone, arrastar cartões, livro de escolha de fontes, rolagem com a fonte de dados, negrito e itálico, desfazer e o registro de Incrementos. O trabalho novo é o item por dentro, não as peças em volta.

## 8. Três caminhos

| | A. Reforma da fachada | **B. Item completo, em fases (recomendo)** | C. Motor livre de itens |
|---|---|---|---|
| O que é | Corrige defeitos e troca o visual, mantendo Valor 1 e 2 | Campos reais, situação, usar, melhorias e visual | Tudo de B, e o jogador monta qualquer efeito por regras |
| Ganha | Rápido, pouco risco | Atende aos quatro objetivos; cada fase já melhora a mesa | Liberdade total |
| Perde | Item criado pelo jogador continua sem funcionar | Exige converter as fichas antigas | Grande, difícil de usar no celular e de testar |

**Por que B:** A deixa a causa dos defeitos no lugar, e o visual teria de ser refeito quando os campos mudassem. C resolve um pedido que ninguém fez ainda, e B não o impede depois.

| Fase | Entrega | Depende de |
|---|---|---|
| 1 | Defeitos 2 a 8, 11 e 12, e as descrições que perderam regra | Dúvida 5, só para a sobrecarga |
| 2 | Campos reais, vínculo com a origem, situação e fichas antigas convertidas (resolve 1, 9, 10, 13 e 14) | 1 |
| 3 | Visual novo do cartão, do topo e do celular (resolve 16 a 20) | 2 |
| 4 | Usar, recargas e munição ligada (resolve 15) | 2 |
| 5 | Modificações e Encantamentos | 2 e 3 |

## 9. Dúvidas do livro, só você pode responder

**Mudam o desenho**

1. **Pilha conta como quantos no limite de raridade?** Hoje, 3 poções num cartão contam 1.
2. **Quantas modificações cabem num item?** O livro só limita encantamentos, e só em armas (2).
3. **Dá para melhorar um item já Lendário?** Não há raridade acima.
4. **Quem paga a evolução em A$ libera o limite?** Minha leitura: sim, o passo pago não conta na Fortuna.
5. **Sobrecarga:** metade do deslocamento (capítulo Inventário) ou 3 m fixos (capítulo Movimentação)?

**Parecem erro de escrita**

6. **Cruel e Letal** estão trocadas: na tabela, Cruel dá +0,5 no crítico; no texto, dá +2 na margem.
7. **Absoluta e Da Sorte** também: a tabela diz que Absoluta leva a +7; no texto, quem faz isso é Da Sorte.
8. **Ágil** diz "Força ao invés de Destreza"; parece ser o contrário.
9. **Peso-Pena:** −2 espaços na tabela, metade do peso no texto.
10. **Poção de Sonhada:** +5 em Carisma na tabela; no texto, quem bebe recebe +2 e quem tenta influenciá-lo recebe +5.
11. **Exemplos de combate:** a alabarda aparece com 1d10 (tabela: 2d8), e a conta da espada curta usa 1d6 e 1d8 na mesma frase (tabela: 1d6).
12. **Armazém do Mago e Homebrew** citam poções Comuns e Banais, mas várias da tabela são Incomuns.
13. **Fonte:** a frase sobre evoluir de Épica para Lendária está incompleta.

## 10. Até onde este estudo foi

Li por inteiro Equipamentos, ações e regras de combate, objetos, Descansos, Cetros, Fontes, carga da Besta e condições. Poderes de classe, magias e heranças foram vistos só por busca de palavras ligadas a itens, então pode haver algum efeito que escapou. Não analisei os comentários do Google Docs. Os testes foram na ficha de demonstração, não em fichas reais.
