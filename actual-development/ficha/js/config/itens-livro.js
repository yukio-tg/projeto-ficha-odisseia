// O que data/itens.json não diz de cada item do livro: o ícone, a gravura e os campos que o texto traz por extenso.

/** Nome no livro → ícone (config/icones-poder.js). */
export const ICONE_ITEM = {
    'Poção de Cura': 'health-potion', 'Espada Longa': 'broadsword', 'Faca': 'bowie-knife', 'Arco Longo': 'bow-arrow', 'Alabarda': 'sharp-halberd', 'Armadura Leve': 'leather-armor',
    'Armadura Pesada': 'breastplate', 'Escudo Leve': 'round-shield', 'Armadura Média': 'chain-mail', 'Fonte': 'crystal-ball', 'Gancho com Corda': 'grapple', 'Flecha/Virote': 'quiver',
    'Cajado': 'wizard-staff', 'Chicote': 'whip', 'Espada Curta': 'gladius', 'Florete': 'stiletto', 'Clava': 'wood-club', 'Machadinha': 'hatchet', 'Lança': 'spear-hook', 'Marreta': 'warhammer',
    'Manoplas': 'gauntlet', 'Montante': 'two-handed-sword', 'Machado': 'battle-axe', 'Katana': 'katana', 'Kusarigama': 'kusarigama', 'Foice': 'scythe', 'Arco Curto': 'pocket-bow',
    'Balestra Leve': 'crossbow', 'Balestra Grande': 'ballista', 'Revólver': 'revolver', 'Espingarda': 'sawed-off-shotgun', 'Rifle': 'winchester-rifle', 'Shuriken': 'shuriken',
    'Arma Improvisada': 'broken-bottle', 'Escudo Pesado': 'templar-shield', 'Munição': 'municao', 'Amolador': 'sword-smithing', 'Antídoto': 'drink-me', 'Armadilha de Espinhos': 'wolf-trap',
    'Bomba': 'unlit-bomb', 'Calçado de Marcha': 'walking-boot', 'Conjunto Cirúrgico': 'first-aid-kit', 'Escudo de Pulso': 'bracer', 'Frasco de Veneno': 'poison-bottle', 'Lamparina': 'old-lantern',
    'Mochilão': 'knapsack', 'Utensílio': 'toolbox', 'Vestimenta': 'shirt', 'Capa Anti-queda': 'wing-cloak', 'Cetro': 'orb-wand', 'Concha Chorosa': 'spiral-shell', 'Pedra Magno': 'magnet',
    'Contra-temporal': 'pocket-watch', 'Lampião Carmesim': 'lantern-flame', 'Pó de Sumiço': 'powder-bag', 'Cabeça de Medusa': 'medusa-head', 'Poção de Sonhada': 'potion-of-madness',
    'Poção de Veia-Pedra': 'square-bottle', 'Poção de Dano': 'fizzing-flask', 'Poção de Mana': 'round-bottom-flask', 'Poção Mística': 'potion-ball', 'Poção Cronos': 'hourglass',
};

const PROT = ['Ação', 'Protagonista'], COMPLEXA = ['Ação', 'Complexa'];
/** Campos e usos dos itens que não são arma nem proteção, tirados da descrição do livro. */
export const CAMPOS_DO_LIVRO = {
    'Poção de Cura': { campos: [['Cura', '2d8 + 3'], PROT] },
    'Gancho com Corda': { campos: [['Corda', '15 m']] },
    'Flecha/Virote': { usos: 20 },
    'Munição': { usos: 10 },
    'Antídoto': { campos: [PROT], usos: 4 },
    'Armadilha de Espinhos': { campos: [['Dano', '1d6'], ['Área', '3 x 3 m'], ['Resistência', 'Esforço DT 15'], COMPLEXA] },
    'Bomba': { campos: [['Dano', '4d8'], ['Área', 'Raio de 4,5 m'], ['Alcance', 'Curto'], PROT] },
    'Calçado de Marcha': { campos: [['Deslocamento', '+3 m']] },
    'Conjunto Cirúrgico': { campos: [['Cura', '1d8 + 3'], COMPLEXA], usos: 3 },
    'Escudo de Pulso': { campos: [['Defesa', '+1']] },
    'Frasco de Veneno': { campos: [['Dano', '2d6'], ['Resistência', 'Esforço DT 14'], COMPLEXA], usos: 3 },
    'Lamparina': { campos: [['Luz', 'Raio de 9 m'], ['Dano', '2d8']] },
    'Mochilão': { campos: [['Inventário', '+5 espaços']] },
    'Utensílio': { campos: [['Perícia', '+2']] },
    'Vestimenta': { campos: [['Perícia', '+2']] },
    'Capa Anti-queda': { campos: [['RD a Vento', '5']] },
    'Cetro': { campos: [['Conjura', 'Arcanismo']] },
    'Concha Chorosa': { campos: [['Custo', '2 PM'], PROT] },
    'Pedra Magno': { campos: [['Alcance', '6 m'], PROT] },
    'Contra-temporal': { campos: [['Usos', 'Só o Cronista sabe']], etq: '?' },
    'Lampião Carmesim': { campos: [['Luz', 'Raio de 6 m']], usos: 1 },
    'Pó de Sumiço': { campos: [['Custo', '2 PM'], ['Duração', '1d2 rodadas'], PROT] },
    'Cabeça de Medusa': { campos: [['Resistência', 'Reflexos'], PROT], usos: 5 },
    'Poção de Sonhada': { campos: [['Duração', 'Até o fim do dia'], PROT] },
    'Poção de Veia-Pedra': { campos: [['RD a dano mundano', '5'], ['Duração', 'Cena'], PROT] },
    'Poção de Dano': { campos: [['Dano', '2d8 + 3'], ['Alcance', '6 m'], PROT] },
    'Poção de Mana': { campos: [['Mana', '2d8 + 3'], PROT] },
    'Poção Mística': { campos: [['Alcance', '6 m'], PROT] },
    'Poção Cronos': { campos: [['Duração', 'Cena'], PROT] },
};

/** Ícone → gravura em /image/gravuras (duas máscaras: -c, o corpo, e -l, o risco). Sem gravura, aparece o ícone. */
export const GRAVURAS = {
    'two-handed-sword': 'montante', revolver: 'revolver', municao: 'municao', 'bowie-knife': 'faca', 'leather-armor': 'armadura', hood: 'manto', 'walking-boot': 'bota', 'health-potion': 'pocao',
    'drink-me': 'antidoto', 'poison-bottle': 'veneno', hourglass: 'cronos', 'orb-wand': 'cetro', 'old-lantern': 'lampiao', 'lantern-flame': 'braseiro', 'pocket-watch': 'tempo', knapsack: 'mochilao',
    grapple: 'corda', broadsword: 'sabre', stiletto: 'florete', gladius: 'adaga', 'round-shield': 'broquel', 'crystal-ball': 'cristal', quiver: 'flecha', 'wood-club': 'clava',
    hatchet: 'machadinha', 'spear-hook': 'lanca', gauntlet: 'manopla', 'battle-axe': 'machado', kusarigama: 'foicinha', 'sawed-off-shotgun': 'espingarda', 'winchester-rifle': 'rifle', 'templar-shield': 'escudo',
    'wolf-trap': 'estrepe', 'first-aid-kit': 'bisturi', bracer: 'escudete', 'spiral-shell': 'concha', 'medusa-head': 'medusa', 'potion-of-madness': 'garrafao', 'square-bottle': 'cantil', 'fizzing-flask': 'balao',
    'round-bottom-flask': 'galheta', 'potion-ball': 'jarra', 'sharp-halberd': 'alabarda', breastplate: 'pesada', whip: 'chicote', 'bow-arrow': 'arqueiro', crossbow: 'balestra', ballista: 'balista',
    'chain-mail': 'malha', shirt: 'gibao', warhammer: 'marreta', scythe: 'foice', 'powder-bag': 'chifre', 'sword-smithing': 'rebolo', 'wing-cloak': 'capa', toolbox: 'chave',
};
