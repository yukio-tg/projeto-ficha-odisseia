export const CLASSES_PADRAO = [
    'Coração', 'Arcanista', 'Certeiro',
    'Terrível', 'Feromântico', 'Teurgista',
    'Engenhoso', 'Treinador'
];

// Divindades do alinhamento (o campo é livre; estas são as sugestões e têm visual próprio).
export const ALINHAMENTOS_PADRAO = ['Agni', 'Aurorya', 'Gaya', 'Nixya', 'Thalasya', 'Zephyra'];

export const CLASSE_RAMOS = {
    'Coração':       ['Abençoado', 'Altruísta', 'Prudente'],
    'Arcanista':     ['da Criação', 'Raiz', 'Lúdico'],
    'Certeiro':      ['Mão Ampla', 'Mão Dupla', 'Mão Nula'],
    'Terrível':      ['Atroz', 'Poderoso', 'Versátil'],
    'Feromântico':   ['Radical', 'Necromântico', 'Mulambeiro'],
    'Teurgista':     ['Milagroso', 'Ruinoso', 'Ancestral'],
    'Engenhoso':     ['da Máquina', 'do Encanto', 'da Cura'],
    'Treinador':     ['Alfa', 'Catalisador', 'Cavaleiro']
};

export const TODOS_RAMOS = Object.values(CLASSE_RAMOS).flat();