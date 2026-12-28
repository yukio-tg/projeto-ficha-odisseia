// core/data-loader.js — Generic JSON data loader
'use strict';

/**
 * Creates a managed data loader for a JSON endpoint.
 * Encapsulates the loading/error/data state that was duplicated across
 * inventory.js, powers.js, and magias.js.
 *
 * @param {string} path        URL path to the JSON file
 * @param {string} label       Human-readable label for console logs (e.g. "Inventário")
 * @param {string} [arrayKey]  If the JSON wraps the array in an object, the key to extract (e.g. "itens", "magias")
 * @param {{ onError?: (err: unknown) => void }} [hooks]  Optional. onError runs after a failed fetch; existing callers can omit it.
 * @returns {object}           { load(), getData(), isLoading(), hasError() }
 *
 * Usage:
 *   const loader = createDataLoader('/data/itens.json', 'Inventário', 'itens');
 *   await loader.load();
 *   const items = loader.getData(); // []
 *   if (loader.hasError()) { ... }
 */
export function createDataLoader(path, label, arrayKey = null, hooks = null) {
    let data = [];
    let loading = true;
    let error = false;

    async function load() {
        try {
            const response = await fetch(path, { cache: 'no-cache' }); // o catálogo tem de ser o da mesma versão do código
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const json = await response.json();
            if (arrayKey && json[arrayKey]) {
                data = Array.isArray(json[arrayKey]) ? json[arrayKey] : [];
            } else if (Array.isArray(json)) {
                data = json;
            } else {
                data = [];
            }
            error = false;
            console.log(`[${label}] Carregados ${data.length} registros`);
        } catch (err) {
            console.error(`[${label}] Erro ao carregar ${path}:`, err);
            data = [];
            error = true;
            try {
                hooks?.onError?.(err);
            } catch (hookErr) {
                console.error(`[${label}] onError falhou:`, hookErr);
            }
        } finally {
            loading = false;
        }
    }

    return {
        load,
        getData: () => data,
        isLoading: () => loading,
        hasError: () => error
    };
}
