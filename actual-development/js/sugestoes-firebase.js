// sugestoes-firebase.js — leitura e gravação das sugestões (coleção `sugestoes`).
// Carregado só quando o pop-up abre: o dashboard usa o Firebase compat e não precisa deste SDK antes disso.
import {
    getFirestore, collection, doc, addDoc, getDocs, updateDoc,
    query, where, orderBy, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js';
import { initWikiFirebase, waitForAuth } from '../wiki/js/wiki-firebase.js';

// Conta que recebe as sugestões. O mesmo uid está em firestore.rules, que é quem protege os dados.
const UID_DONO = 'YRuyyb0ToUQp0wPxhgzv6W2GUB93';

initWikiFirebase(); // aproveita o app que a página já abriu, se houver
const sugestoes = () => collection(getFirestore(), 'sugestoes');
const lista = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

/** Conta atual (ou null) e se ela é a que recebe as sugestões. */
export async function sessao() {
    const user = await waitForAuth();
    return { user, dono: user?.uid === UID_DONO };
}

export async function enviarSugestao(user, texto, pagina) {
    // Sem rede o Firestore espera para sempre, sem dar erro.
    if (!navigator.onLine) throw new Error('sem conexão');
    await addDoc(sugestoes(), { uid: user.uid, email: user.email, texto, pagina, status: 'nao-lida', criadaEm: serverTimestamp() });
}

export async function minhasSugestoes(user) {
    // Ordena aqui: `where` com `orderBy` em outro campo pediria um índice composto.
    return lista(await getDocs(query(sugestoes(), where('uid', '==', user.uid))))
        .sort((a, b) => b.criadaEm.toMillis() - a.criadaEm.toMillis());
}

// shortcut: lê todas de uma vez, paginar se passar de umas mil.
export async function sugestoesRecebidas() {
    return lista(await getDocs(query(sugestoes(), orderBy('criadaEm', 'desc'))));
}

export const mudarStatus = (id, status) => updateDoc(doc(sugestoes(), id), { status });
