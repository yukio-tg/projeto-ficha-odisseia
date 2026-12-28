// core/utils.js — Shared utility functions
'use strict';

/**
 * Normalizes a string for accent-insensitive, case-insensitive comparison.
 * Used across inventory, powers, magias for search/autocomplete matching.
 */
export function normalizar(str) {
    return (str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

/**
 * Nome com o trecho procurado dentro de <mark>, já escapado. Ignora acento e maiúscula, como `normalizar`.
 */
export function marcarTrecho(nome, busca) {
    const letras = [...(nome || '').normalize('NFC')];
    const trecho = [...normalizar(busca)];
    const simples = letras.map(l => l.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
    const i = trecho.length ? simples.findIndex((_, k) => trecho.every((l, j) => simples[k + j] === l)) : -1;
    if (i < 0) return escapeHtml(nome);
    const fim = i + trecho.length;
    const parte = (a, b) => escapeHtml(letras.slice(a, b).join(''));
    return `${parte(0, i)}<mark>${parte(i, fim)}</mark>${parte(fim)}`;
}

/**
 * Escapes HTML special characters to prevent XSS in template literals.
 * Covers &, <, >, ", ' — the full set needed for attribute and content contexts.
 */
export function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
}

/**
 * Generates a compact, collision-resistant unique ID for persistence keys.
 * Format: base36-timestamp + random suffix (e.g. "lxyz1234_ab3kf")
 */
export function uid() {
    return Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

/**
 * Capitalizes the first letter of a string.
 */
export function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}
