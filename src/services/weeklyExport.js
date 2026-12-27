import { htmlToPlainText } from '../utils/articleText.js';
import { fetchFullArticle } from './articleLoader.js';

const CONCURRENCY = 4;

async function exportArticle(article, fetchArticle) {
  let html = article.content || '';
  try {
    const full = await fetchArticle(article);
    if (full) html = full;
  } catch {
    // Si falla la página original se conserva el contenido que trae el RSS.
  }

  const fullText = htmlToPlainText(html);
  return { ...article, fullText: fullText || article.summary || article.title };
}

/**
 * Prepara los artículos de la sección con el texto completo para el XLS.
 * Descarga como máximo `concurrency` páginas a la vez para no saturar los sitios.
 */
export async function prepareExportArticles(
  articles,
  { fetchArticle = fetchFullArticle, concurrency = CONCURRENCY } = {},
) {
  const results = new Array(articles.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(Math.max(1, concurrency), articles.length) },
    async () => {
      while (next < articles.length) {
        const index = next;
        next += 1;
        results[index] = await exportArticle(articles[index], fetchArticle);
      }
    },
  );
  await Promise.all(workers);
  return results;
}
