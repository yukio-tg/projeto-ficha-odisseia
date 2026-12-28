// js/config/condicoes.js
// `efeitos` são as linhas que a condição escreve nos Incrementos (mesmos campos de core/incrementos.js);
// `inclui` são as condições que vêm junto; `agrava`, a que ela vira ao ser recebida de novo; `duracao`, o tipo padrão.
// O que depende da mesa (dano por rodada, alvo, tipo de dano) fica só no texto.
const SEM_ACOES = [
  { campo: 'acao-coesao', tipo: 'pct', valor: -100 },
  { campo: 'acao-prot', tipo: 'pct', valor: -100 },
  { campo: 'acao-reacao', tipo: 'pct', valor: -100 },
];

export const CONDICOES_LISTA = [
  {
    nome: "Asfixiado",
    desc: "O personagem não consegue respirar. No começo de toda rodada que um personagem está Asfixiado ele deve realizar um teste de Esforço DT 5, a cada rodada que o personagem está Asfixiado a DT aumenta em +10. Se um personagem falha neste teste ele fica Inconsciente. Se no começo de uma rodada um personagem está Asfixiado e Inconsciente, ele entra em Morrendo, só podendo ser salvo se for tirado da primeira condição. Se um personagem começa sua rodada Asfixiado e Morrendo, ele morre."
  },
  {
    nome: "Caído",
    desc: "O personagem está deitado no chão. Ele sofre -5 em testes de Luta, mas recebe +5 de Defesa contra testes de ataque à distância. Seu deslocamento é reduzido para 1,5m.",
    efeitos: [
      { campo: 'pericia:Lutar', valor: -5 },
      { campo: 'desl-limite:caido', valor: 1 },
      { campo: 'def:distância', valor: 5 },
    ]
  },
  {
    nome: "Debilitado",
    desc: "Sofre -10 em testes de Destreza, Força e Constituição. Se ficar Debilitado novamente, fica Inconsciente.",
    agrava: "Inconsciente",
    efeitos: [
      { campo: 'pericias:DES', valor: -10 },
      { campo: 'pericias:FOR', valor: -10 },
      { campo: 'pericias:CON', valor: -10 },
    ]
  },
  {
    nome: "Desprevenido",
    desc: "Despreparado para reagir. Você não pode usar Reações Complexas e tem -5 em testes de Reflexos.",
    efeitos: [
      { campo: 'acao-reacao', tipo: 'pct', valor: -100 },
      { campo: 'pericia:Reflexos', valor: -5 },
    ]
  },
  {
    nome: "Doente",
    desc: "Sob efeito de uma doença."
  },
  {
    nome: "Em Chamas",
    desc: "O personagem está pegando fogo. Todo começo de rodada você sofre 1d8+2 pontos de dano de Fogo. Você ou um aliado adjacente pode gastar uma ação protagonista para apagar as chamas. Imersão em água também apaga as chamas."
  },
  {
    nome: "Enjoado",
    desc: "O personagem não pode realizar ações de coesão.",
    efeitos: [
      { campo: 'acao-coesao', tipo: 'pct', valor: -100 },
    ]
  },
  {
    nome: "Envenenado",
    desc: "O efeito da condição varia de acordo com o veneno. Venenos podem se acumular. Quando não há especificação da duração, adote “cena”. Quando não há especificação do dano, adote “perde 1d4 pontos de vida todo começo de turno”.",
    duracao: "cenas"
  },
  {
    nome: "Fraco",
    desc: "Tem desvantagem em testes baseados em Destreza, Força e Constituição.",
    efeitos: [
      { campo: 'vantagem:DES', valor: -1 },
      { campo: 'vantagem:FOR', valor: -1 },
      { campo: 'vantagem:CON', valor: -1 },
    ]
  },
  {
    nome: "Inconsciente",
    desc: "O personagem está desacordado. Não pode fazer ações. Balançar um ser e acordá-lo é uma ação protagonista.",
    efeitos: SEM_ACOES
  },
  {
    nome: "Indefeso",
    desc: "Falha automaticamente em testes de Reflexos, é considerado desprevenido, mas sofre -10 em sua Defesa. Pode sofrer golpes de misericórdia.",
    inclui: ["Desprevenido"],
    efeitos: [
      { campo: 'def', valor: -10 },
      { campo: 'aviso:reflexos-falha', valor: 1 },
    ]
  },
  {
    nome: "Machucado",
    desc: "O personagem tem menos da metade de seus pontos de vida totais."
  },
  {
    nome: "Morrendo",
    desc: "Com 0 ou menos pontos de vida. Um personagem Morrendo está Inconsciente. A condição se encerra caso o personagem ficar pontos de vida igual ou acima de 1."
    // Inconsciente entra em cartão próprio (combat.js, sincronizarInconsciente), porque Motor Imóvel o evita
  },
  {
    nome: "Petrificado",
    desc: "O personagem fica inconsciente e recebe resistência a dano 10.",
    inclui: ["Inconsciente"],
    efeitos: [
      { campo: 'rd', valor: 10 },
    ]
  },
  {
    nome: "Sangrando",
    desc: "Com um ferimento aberto. No início de seus turnos, o personagem perde 1d8+2 pontos de vida. A condição se encerra caso o personagem recuperar pelo menos 1 PV. A condição não desfere dano letal, se encerrando quando alcançar 1 PV."
  },
  {
    nome: "Surpreendido",
    desc: "Não ciente de seus inimigos. O personagem fica Desprevenido e não pode fazer ações. Dura uma rodada.",
    inclui: ["Desprevenido"],
    efeitos: SEM_ACOES
  },
  {
    nome: "Vulnerável à dano",
    desc: "O personagem sofre dano dobrado de um tipo de dano específico."
  },
  // Condições de Fadiga
  {
    nome: "Exausto",
    desc: "O personagem fica Debilitado, lento e com -5 de Defesa. Se ficar Exausto novamente, fica Inconsciente.",
    inclui: ["Debilitado", "Lento"],
    agrava: "Inconsciente",
    efeitos: [
      { campo: 'def', valor: -5 },
    ]
  },
  {
    nome: "Fatigado",
    desc: "O personagem fica Fraco e com -2 na Defesa. Se o personagem ficar fatigado novamente, fica Exausto.",
    inclui: ["Fraco"],
    agrava: "Exausto",
    efeitos: [
      { campo: 'def', valor: -2 },
    ]
  },
  // Condições de Paralisia
  {
    nome: "Agarrado",
    desc: "O personagem fica desprevenido e imóvel, sofre desvantagem em testes de ataque e só pode atacar com armas leves. Um personagem atacando à distância contra um alvo envolvido na manobra de agarrar tem 50% de chance de acertar o alvo errado.",
    inclui: ["Desprevenido", "Imóvel"],
    efeitos: [
      { campo: 'vantagem:ataque', valor: -1 },
    ]
  },
  {
    nome: "Enredado",
    desc: "O personagem fica Lento, -10 na Defesa e sofre desvantagem em testes de ataque.",
    inclui: ["Lento"],
    efeitos: [
      { campo: 'def', valor: -10 },
      { campo: 'vantagem:ataque', valor: -1 },
    ]
  },
  {
    nome: "Imóvel",
    desc: "Todas as formas de deslocamento do personagem são reduzidas a 0m.",
    efeitos: [
      { campo: 'desl-limite:zero', valor: 1 },
    ]
  },
  {
    nome: "Lento",
    desc: "Todas as formas de deslocamento do personagem são reduzidas à metade.",
    efeitos: [
      { campo: 'desl-limite:metade', valor: 1 },
    ]
  },
  {
    nome: "Paralisado",
    desc: "O personagem fica Imóvel e Indefeso e só pode realizar ações puramente mentais.",
    inclui: ["Imóvel", "Indefeso"]
  },
  // Condições de Sentidos
  {
    nome: "Cego",
    desc: "O personagem fica Desprevenido e Lento, não pode fazer testes de Perspicácia para observar e sofre -5 em todos os testes de Destreza, Força e de ataque. Todos os alvos de seus ataques recebem camuflagem total. Você é cego quando está numa área de escuridão total, a menos que haja luz.",
    inclui: ["Desprevenido", "Lento"],
    efeitos: [
      { campo: 'pericias:DES', valor: -5 },
      { campo: 'pericias:FOR', valor: -5 },
      { campo: 'acerto:magia', valor: -5 },
      { campo: 'aviso:nao-observa', valor: 1 },
    ]
  },
  {
    nome: "Ofuscado",
    desc: "O personagem sofre -5 em testes de ataque e Perspicácia.",
    efeitos: [
      { campo: 'acerto:todos', valor: -5 },
      { campo: 'pericia:Perspicácia', valor: -5 },
    ]
  },
  {
    nome: "Surdo",
    desc: "O personagem não pode fazer testes de Perspicácia para ouvir e sofre -5 em testes de Reflexos.",
    efeitos: [
      { campo: 'aviso:nao-ouve', valor: 1 },
      { campo: 'pericia:Reflexos', valor: -5 },
    ]
  },
  // Condições Mentais
  {
    nome: "Abalado",
    desc: "O personagem sofre desvantagem em testes. Se ficar Abalado novamente, fica Apavorado.",
    agrava: "Apavorado",
    efeitos: [
      { campo: 'vantagem:todas', valor: -1 },
    ]
  },
  {
    nome: "Alquebrado",
    desc: "Aumenta todo gasto de PM em +1.",
    efeitos: [
      { campo: 'custo-pm:mais1', valor: 1 },
    ]
  },
  {
    nome: "Apavorado",
    desc: "O personagem sofre -10 em testes. Deve fugir da fonte de medo da maneira mais eficiente possível (só parando quando não tem mais visão ou estiver além de alcance médio) e não pode se aproximar voluntariamente dela.",
    efeitos: [
      { campo: 'pericias:todas', valor: -10 },
    ]
  },
  {
    nome: "Atordoado",
    desc: "O personagem fica desprevenido e não pode fazer ações.",
    inclui: ["Desprevenido"],
    efeitos: SEM_ACOES
  },
  {
    nome: "Confuso",
    desc: "O personagem comporta-se de modo aleatório. Role 1d6 no inicio de seus turnos: 1) O personagem corre para uma direção aleatória (role 1d4); 2) O personagem não pode realizar ações; 3) Ataca o ser mais próximo independente de ser ou não aliado; 4) O personagem larga qualquer item que empunhar em suas mãos e não o poderá pegar até o fim da condição; 5) O personagem se joga no chão, sofrendo 1d4 pontos de dano de Impacto e ficando Caído; 6) A condição se encerra."
  },
  {
    nome: "Esmorecido",
    desc: "O personagem sofre -10 em testes de Inteligência, Carisma e Sabedoria.",
    efeitos: [
      { campo: 'pericias:INT', valor: -10 },
      { campo: 'pericias:CAR', valor: -10 },
      { campo: 'pericias:SAB', valor: -10 },
    ]
  },
  {
    nome: "Fascinado",
    desc: "Com a atenção presa a alguma coisa. O personagem sofre -10 em testes de Perspicácia e não pode fazer ações, exceto observar aquilo que o fascinou. Qualquer ação hostil contra o personagem anula esta condição. Balançar um ser fascinado para tirá-lo desse estado é uma ação protagonista.",
    efeitos: [
      { campo: 'pericia:Perspicácia', valor: -10 },
      ...SEM_ACOES,
    ]
  },
  {
    nome: "Frustrado",
    desc: "O personagem tem desvantagem em testes de Inteligência, Carisma e Sabedoria.",
    efeitos: [
      { campo: 'vantagem:INT', valor: -1 },
      { campo: 'vantagem:CAR', valor: -1 },
      { campo: 'vantagem:SAB', valor: -1 },
    ]
  },
  {
    nome: "Pasmo",
    desc: "O personagem não pode fazer ações.",
    efeitos: SEM_ACOES
  }
];