// ui/magia-tinta-worker.js — Processo em segundo plano que pinta o couro (magia-tinta.js) e devolve as imagens.
import { pintarTinta } from './magia-tinta.js';

onmessage = ({ data }) => {
    const imagens = pintarTinta(data);
    postMessage({ id: data.id, imagens }, imagens);
};
