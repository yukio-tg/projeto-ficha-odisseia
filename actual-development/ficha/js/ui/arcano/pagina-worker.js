// ui/arcano/pagina-worker.js — Processo em segundo plano que desenha a página arcana (pagina.js) e devolve as imagens.
import { criarPintor } from './pagina.js';

const pintor = criarPintor();
let vez = Promise.resolve(); // um pedido por vez, na ordem em que chegaram
onmessage = ({ data: { faz, dados } }) => {
    vez = vez.then(() => pintor[faz](dados)).catch(e => { console.warn('[Fundo] Página arcana:', e); return null; })
        .then(imagem => postMessage(imagem, imagem ? [imagem] : []));
};
