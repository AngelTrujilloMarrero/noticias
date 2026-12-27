import { sanitizeArticleHtml } from '../utils/sanitize.js';
import {
  buildId,
  parseFeedXml as parseFeedCore,
  __testing as coreTesting,
} from './parseFeedCore.js';

/**
 * Convierte el XML de un feed en artículos normalizados usando DOMParser.
 * Funciona en el navegador; en los tests se le puede inyectar un DOMParser.
 */
export function parseFeedXml(xml, feed, options = {}) {
  return parseFeedCore(xml, feed, {
    sanitizeHtml: sanitizeArticleHtml,
    ...options,
  });
}

export { buildId };
export const __testing = coreTesting;
