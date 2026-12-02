// classes-dados.js — as 8 classes para a tela de criação.
// Textos copiados do Livro de Regras (capítulo de cada classe): a citação de abertura (narrativa)
// e o parágrafo seguinte (como é jogar). `lema`, `asas` e `confianca` (a frase da voz depois
// da escolha) foram escritos para a criação, não estão no livro;
// as asas seguem as notas "ADICIONAR EMBLEMA COM ASAS DE ..." do próprio livro.

export const CLASSES = [
  {
    slug: 'certeiro', nome: 'Certeiro', lema: 'Distância é vitória', asas: null, motivo: 'mira',
    confianca: 'Olhos de falcão, mãos que não tremem. Você será... inevitável.',
    narrativa: 'Num campo de batalha, um bom posicionamento, distância e precisão são vantagens inquestionáveis e determinantes. Aqueles que se adaptaram à este estilo de combate dedicaram a maior parte de suas vidas ao treino de seus olhos e mãos. Flecha por flecha ou bala por bala, seja como for, inimigos serão destroçados antes de sequer terem chance de revidar.',
    mecanica: 'Essa classe visa jogadores que preferem utilizar longas distâncias e o terreno ao seu favor. Com uma gama considerável de habilidades e danos altíssimos o foco é manter o inimigo sob a maior pressão possível. Entretanto, é importante lembrar que seu forte nunca será o corpo-a-corpo, e por isso, não deixe que eles se aproximem.',
  },
  {
    slug: 'coracao', nome: 'Coração', lema: 'Continuar se levantando', asas: 'falcao', motivo: 'escudo',
    confianca: 'Um escudo, uma fortaleza. Você será... especial.',
    narrativa: 'A resistente linha de frente, iniciadora de confrontos e coração de todo o time. Você sangra para outros não terem que sangrar, você se sacrifica para outros não terem que se sacrificar. Para àqueles que tanto sofreram, mas também tanto aguentaram, finalmente entenderam que a chave para vencer qualquer luta, é só continuar se levantando, não importa o quê.',
    mecanica: 'Aqueles que jogam de Coração devem estar cientes que serão sempre os mais resistentes de seus times, a classe tem foco em aguentar a maior quantidade de dano possível. Sua avassaladora resistência em combate é compensada pela falta de habilidades e pouca Mana. Em outro fronte, essa é sem dúvidas a classe mais intuitiva e fácil do sistema, sendo excelente para iniciantes.',
  },
  {
    slug: 'terrivel', nome: 'Terrível', lema: 'Respeito pelo sangue', asas: null, motivo: 'garras',
    confianca: 'Aço, fúria e sangue. Você será... temido.',
    narrativa: '‘Terrível’ foi o apelido dado às primeiras infantarias dos grandes reinos, soldados rápidos e fortes. Focados não só na estratégia tática como na força de suas almas. Aquele apelido, foi adotado como título para aqueles que seriam capazes de destroçar exércitos inteiros sozinhos. Afinal, o respeito só poderá ser atingido através do sangue de seus inimigos.',
    mecanica: 'DPS, ou dano por segundo, é um termo utilizado em mesas de rpg para aqueles que são responsáveis por carregarem o maior potencial letal contra inimigos. Essa classe faz-se analoga a esse termo, pois visa maximizar o dano desferido por seus usuários em combates corpo-a-corpo. Mesmo sendo uma classe consideravelmente versátil, suas opções de combo e manutenção de ações podem torná-las confusas para jogadores iniciantes.',
  },
  {
    slug: 'arcanista', nome: 'Arcanista', lema: 'A magia sem forma', asas: 'borboleta', motivo: 'estrelas',
    confianca: 'A Mana obedece a quem a entende. Você será... brilhante.',
    narrativa: 'A Mana é o nome dado à magia sem forma. E você não só estudou isso como aperfeiçoou seu controle sobre a Mana para inovar muito além da mágica. Seu futuro ou seu passado, só poderá ser ditado pelo arcano, e disso você entende. Mesmo que custoso, o limite da magia é uma mera questão de afinidade prática e um pouco de criatividade. E você não terá medo de mostrar seu potencial criativo.',
    mecanica: 'Em contos medievais, a presença de um mago sempre será bem-vinda e essa classe abrange justamente esse ponto. Focado em versatilidade de ações seja para dar suporte aos aliados ou desferir o máximo de dano possível, aqueles que escolheram essa classe sempre terão que lidar com o enorme arcabouço das magias arcanas. Ainda assim, é importante salientar que é uma classe frágil em resiliência e com altíssimo custo de Mana para habilidades. Ou seja, cada ação deve ser calculada.',
  },
  {
    slug: 'feromantico', nome: 'Feromântico', lema: 'O presságio da evolução', asas: 'ossos', motivo: 'almas',
    confianca: 'Almas são barro em suas mãos. Você será... inesquecível.',
    narrativa: 'Magia profana? Não, definitivamente não. A Feromancia foi encarada pela igreja e estudiosos como algo à ser repudiado. Mas você, viu o verdadeiro potencial na manipulação de almas. Seja como for, você não a teme mais, a perturbação e a mutação de almas não só é uma técnica, é o presságio da evolução. Então você garante a si mesmo que transformará tudo o que puder tocar, seja para bom, seja para mal.',
    mecanica: 'Algumas mitologias sempre abrangem à magia como um fruto da distorção da alma, e essa classe trabalha justamente esse fundamento. Para aqueles que preferem lidar com uma magia caótica e imprevisível, essa classe pode oferecer o sentimento de perigo que tanto buscam em magias desconhecidas. Os riscos à serem tomados serão todos seus.',
  },
  {
    slug: 'teurgista', nome: 'Teurgista', lema: 'A vontade dos deuses', asas: null, motivo: 'elementos',
    confianca: 'Os deuses já olham para você. Você será... abençoado.',
    narrativa: 'Diferente do que os arrogantes Arcanistas ou Feromânticos pensem, a magia nasce não dos homens e sim do fruto das vontades divinas. Os contos dos primórdios dessa terra nascem em tabuletas naturais sob línguas divinas, e essas são a sua fonte de conhecimento e poder. Seja como for, o ato de se curvar perante a magia não é um ato antiquado ou fraco, e você os fará lembrar do esquecido medo das vontades divinas.',
    mecanica: 'A presença das divindades naturais sempre se manteve presente nesse mundo, e essa classe foca justamente nesse poder ancestral. Essa classe busca mesclar o controle com o imprevisível e a mecânica com a interpretação. Teurgistas precisam constantemente agradar seus deuses e se devotar à um dos 4 elementos naturais, o nível de suas devoções qualifica o nível de suas magias. Afinal de contas, quando se é um mal-servo às entidades podem não lhe emprestar os poderes.',
  },
  {
    slug: 'engenhoso', nome: 'Engenhoso', lema: 'A revolução que cria', asas: 'inseto', motivo: 'engrenagem',
    confianca: 'Onde outros desistem, você cria. Você será... indispensável.',
    narrativa: 'O mundo se banha em ódio, morte e sangue, e por isso aqueles que são incapazes de usar magia ou atuar no fronte de batalha são considerados inúteis. Mas mesmo diante dessas expectativas, você decidiu ir contra elas e testar novas rotas e caminhos. Atuar, criar ou cuidar são habilidades carentes nesse mundo, e diante de tanta politicagem talvez a revolução precisasse partir de você. E assim, você a fez.',
    mecanica: 'Essa classe foca em um tom versátil e narrativo para a história, oferecendo um personagem de potencial mecânico-narrativo ilimitado. Suas habilidades são focadas em atitudes fora de combate, recuperação do time, relações interpessoais e diplomáticas ou até mesmo na criação de ferramentas únicas. Essa classe vai interessar à todos que valorizem um personagem cujo foco são resoluções criativas.',
  },
  {
    slug: 'treinador', nome: 'Treinador', lema: 'Fera e humano, um só', asas: 'dragao', motivo: null,
    confianca: 'Uma fera ao seu lado, um laço que não se quebra. Você será... lendário.',
    narrativa: 'Nas terras de Ascalon residem inúmeras feras, essas mais poderosas que qualquer humano. Essa diferença de poder foi enxergada por você não como assustadora, e sim intrigante. O que a aliança entre monstro e humano poderia gerar? Você decidiu responder a essa pergunta, deixando que uma fera conquiste seu coração e você conquistando o dela.',
    mecanica: 'Essa classe é uma de potencial coringa, com poucas habilidades de combate e alta versatilidade, entretanto, o fato de possuir uma besta ao seu lado é definitivamente desequilibrado. O potencial destrutivo e versátil de sua dupla é convencionalmente limitado pelas regras desse mundo e a complexidade de jogar com duas fichas (ou mais).',
  },
];

/* ── Desenhos de fundo de cada cartão (SVG simples, viewBox 0 0 200 120) ── */
const ASAS = {
  // asa direita; a esquerda é o espelho
  falcao: 'M100 70 C130 40 165 30 196 34 C180 44 186 50 170 56 C182 60 176 66 160 68 C170 74 160 78 146 78 C150 84 136 86 122 84 Z',
  borboleta: 'M100 64 C120 20 176 8 190 30 C200 50 168 66 132 66 C170 72 182 98 160 108 C140 116 116 96 100 70 Z',
  ossos: 'M100 66 L188 30 M118 59 L150 80 M140 50 L178 74 M162 41 L196 58 M100 66 L170 96',
  inseto: 'M100 64 C130 30 180 22 194 36 C190 52 150 64 104 68 Z M100 70 C130 82 168 96 178 108 C150 110 116 94 100 72 Z',
  dragao: 'M100 70 L130 26 L196 18 L176 40 L190 50 L166 58 L180 70 L152 72 L160 86 L122 80 Z',
};
const MOTIVOS = {
  mira: '<circle cx="100" cy="60" r="44"/><circle cx="100" cy="60" r="26"/><circle cx="100" cy="60" r="4"/><path d="M100 4V36M100 84V116M44 60H76M124 60H156"/>',
  escudo: '<path d="M100 8 L150 22 V58 C150 88 126 106 100 114 C74 106 50 88 50 58 V22 Z"/>',
  garras: '<path d="M60 10 C82 46 84 80 70 112M94 6 C116 42 118 80 104 114M128 10 C150 46 152 80 138 112"/>',
  estrelas: '<circle cx="30" cy="22" r="2"/><circle cx="62" cy="50" r="1.5"/><circle cx="168" cy="18" r="2.4"/><circle cx="140" cy="54" r="1.4"/><circle cx="182" cy="92" r="1.8"/><circle cx="22" cy="96" r="1.6"/><path d="M30 22 L62 50 L22 96M168 18 L140 54 L182 92"/><circle cx="100" cy="60" r="40"/>',
  almas: '<path d="M40 104 C30 70 70 66 56 34 C50 20 66 12 72 24M150 108 C170 76 128 66 146 36 C152 24 138 14 132 26M96 112 C88 86 112 80 102 54"/>',
  elementos: '<circle cx="100" cy="60" r="44"/><circle class="e1" cx="100" cy="16" r="9"/><circle class="e2" cx="144" cy="60" r="9"/><circle class="e3" cx="100" cy="104" r="9"/><circle class="e4" cx="56" cy="60" r="9"/>',
  engrenagem: '<circle cx="100" cy="60" r="30"/><circle cx="100" cy="60" r="12"/><path d="M100 18V30M100 90V102M58 60H70M130 60H142M70 30L78 38M122 82L130 90M130 30L122 38M78 82L70 90"/>',
};

/** SVG do topo do cartão: motivo da classe e, se houver, as asas do emblema. */
export function desenhoDaClasse(c) {
  const asa = c.asas ? ASAS[c.asas] : '';
  const asas = asa ? `<g class="cc-asas"><path d="${asa}"/><path d="${asa}" transform="translate(200 0) scale(-1 1)"/></g>` : '';
  return `<svg class="cc-desenho" viewBox="0 0 200 120" aria-hidden="true"><g class="cc-motivo">${MOTIVOS[c.motivo] || ''}</g>${asas}</svg>`;
}
