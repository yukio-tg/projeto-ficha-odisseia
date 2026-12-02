// despertar.js — o fim da criação de ficha, tocado POR CIMA da ficha enquanto ela carrega.
// O dashboard (js/dashboard/criacao.js) acalma tudo, escurece e troca de página com o modo 'despertar'.
// Aqui, na tela de carga (#ficha-carga.fc-despertar), a voz fala pela última vez:
//   um segundo de escuridão; "Você montou algo incrível." ... "Quem decide, é você" / "...";
//   depois "ESTÁ NA HORA DE VOCÊ ACORDAR" e o nome, em caixa alta, crescendo e tremendo,
//   enquanto o escuro vira branco até o texto sumir nele.
// Enquanto isso a ficha carrega embaixo. carga.js espera `window.odisseiaDespertar.fim` para desfazer o branco.
// Script clássico (não módulo): roda assim que o HTML chega aqui, antes do resto da ficha.
(function () {
    var tela = document.getElementById('ficha-carga');
    var c = window.odisseiaCarga;
    if (!tela || !c || c.modo !== 'despertar') return;

    // consultado a cada passo: quem liga o movimento reduzido no meio vê o resto de uma vez
    var lento = function () { return !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };
    var t = function (ms) { return lento() ? ms : Math.min(ms, 30); };
    var parado = false;
    var esperar = function (ms) {
        return new Promise(function (ok, falha) { setTimeout(function () { parado ? falha(new Error('parado')) : ok(); }, ms); });
    };

    tela.insertAdjacentHTML('beforeend',
        '<div class="fd-luz" aria-hidden="true"></div>' +
        '<p class="fd-fala" aria-live="polite"></p>' +
        '<p class="fd-fim" aria-live="polite"><span class="fd-cresce"><span class="fd-a"></span><span class="fd-b"></span></span></p>');
    var fala = tela.querySelector('.fd-fala'), fimA = tela.querySelector('.fd-a'), fimB = tela.querySelector('.fd-b');

    /** Letra por letra; os pontos demoram mais, como quem pensa. Movimento reduzido: a frase vem inteira. */
    function digitar(alvo, texto, porLetra) {
        alvo.textContent = '';
        alvo.classList.add('is-on');
        if (!lento()) { alvo.textContent = texto; return esperar(30); }
        var letras = Array.from(texto), k = 0;
        return (function proxima() {
            if (k >= letras.length) return Promise.resolve();
            var ch = letras[k++];
            alvo.textContent += ch;
            if (!lento()) { alvo.textContent = texto; return esperar(30); }
            return esperar(ch === '.' ? 280 : ch === '?' || ch === ',' ? 180 : porLetra).then(proxima);
        })();
    }

    async function tocar() {
        var nome = String(c.nome || '');
        await esperar(t(1000)); // um segundo de escuridão
        var falas = ['Você montou algo incrível.', nome + ', ' + (c.classe ? 'um ' + c.classe + ' ' : '') + 'nível ' + (c.nivel || 1) + '...',
            'Ele terá sonhos?', 'Ele terá pesadelos?', 'Ele terá uma vida longa?', 'Ou uma vida curta?', 'Quem decide, é você', '...'];
        for (var k = 0; k < falas.length; k++) {
            await digitar(fala, falas[k], 55);
            await esperar(t(k === 1 || k === 6 ? 1700 : 1200));
            fala.classList.remove('is-on');
            await esperar(t(650));
        }
        // daqui em diante: caixa alta, crescendo e tremendo; o escuro vira branco até o texto sumir nele
        // no fim, só o primeiro nome: "Bartolomeu Andarilho" vira "BARTOLOMEU"
        var NOME = (nome.trim().split(/\s+/)[0] || nome).toLocaleUpperCase('pt-BR'), porLetra = 420, frase = 'ESTÁ NA HORA DE VOCÊ ACORDAR';
        fimB.style.setProperty('--letras', Math.max(8, Array.from(NOME).length));
        var total = frase.length * 75 + 900 + Array.from(NOME).length * porLetra + 1400;
        // o branco fecha um pouco antes do fim: as últimas letras somem nele
        tela.style.setProperty('--despertar', t(total - 1100) + 'ms');
        tela.classList.add('fd-acordando');
        await digitar(fimA, frase, 75);
        await esperar(t(900));
        await digitar(fimB, NOME, porLetra);
        await esperar(t(1400));
    }

    var fim = tocar().catch(function () { /* parado por erro na carga */ });
    window.odisseiaDespertar = {
        fim: fim,
        /** A ficha não abriu: a animação para e a tela normal de carga mostra o erro. */
        parar: function () { parado = true; tela.classList.remove('fc-despertar', 'fd-acordando'); },
    };
})();
