import { SECTION_BY_ID, WEEKLY_SECTION } from '../config/sections.js';

/** Dirección compartible de la sección semanal dentro de la propia aplicación. */
export function viewToAddress(view) {
  if (view?.type !== 'section' || !SECTION_BY_ID.has(view.id)) return '';
  return `?${WEEKLY_SECTION.addressParam}=${encodeURIComponent(view.id)}`;
}

/** Recupera la vista indicada en la barra de direcciones, si es válida. */
export function viewFromSearch(search = '') {
  const params = new URLSearchParams(search);
  const id = params.get(WEEKLY_SECTION.addressParam);
  return SECTION_BY_ID.has(id) ? { type: 'section', id } : null;
}

/** Mantiene la dirección del navegador sincronizada con la vista activa. */
export function syncViewAddress(view) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const address = viewToAddress(view);
  const nextUrl = `${window.location.pathname}${address}${window.location.hash}`;
  if (`${window.location.search}${window.location.hash}` !== `${address}${window.location.hash}`) {
    window.history.replaceState(null, '', nextUrl);
  }
}
