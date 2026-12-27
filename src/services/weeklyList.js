const LIST_TTL_MS = 120_000;
const LIST_URL = '/api/semana?formato=json&lista=1';

let cache = { at: 0, articles: [] };
let inflight = null;

/**
 * Descarga la lista completa de la semana (incluye páginas de Diario de Avisos
 * y sitemaps de eldia.es) para que la sección muestre los siete días reales.
 */
export async function fetchWeeklyList({ force = false } = {}) {
  if (!force && cache.articles.length > 0 && Date.now() - cache.at < LIST_TTL_MS) {
    return cache.articles;
  }
  if (inflight) return inflight;

  inflight = fetch(LIST_URL, { cache: 'no-store' })
    .then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((payload) => {
      const articles = Array.isArray(payload?.articles) ? payload.articles : [];
      cache = { at: Date.now(), articles };
      return articles;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export const __testing = { LIST_URL, LIST_TTL_MS };
