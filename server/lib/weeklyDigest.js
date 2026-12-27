import { gzipSync } from 'node:zlib';
import { DOMParser, parseHTML } from 'linkedom';
import { FEED_BY_ID } from '../../src/config/feeds.js';
import { WEEKLY_SECTION } from '../../src/config/sections.js';
import { parseFeedXml } from '../../src/services/parseFeedCore.js';
import { htmlToPlainText } from '../../src/utils/articleText.js';
import { formatDaysRange, isWithinDays } from '../../src/utils/weeklySection.js';
import { normalizeDigestFormat, renderWeeklyDigest } from '../../src/utils/weeklyDigestView.js';
import { fetchFeedXml, looksLikeFeed } from './feedProxy.js';
import { fetchText } from './http.js';
import { loadExpandedArticles } from './weeklySources.js';

const CACHE_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const CONCURRENCY = 16;
const ENRICH_BUDGET_MS = 25_000;

const caches = {
  full: { at: 0, value: null, pending: null },
  list: { at: 0, value: null, pending: null },
};

function readerTargets(url) {
  return [
    {
      target: `https://r.jina.ai/${url}`,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'X-Return-Format': 'html',
      },
    },
    {
      target: `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
      headers: { Accept: '*/*' },
    },
    {
      target: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
      headers: { Accept: '*/*' },
    },
  ];
}

/**
 * Descarga una página o XML bloqueado por el WAF de origen. Prueba varios
 * lectores públicos para que un fallo o bloqueo puntual no deje coja la semana.
 */
async function fetchReader(url, timeoutMs = 20_000, validate, maxAttempts = 3) {
  const isOk = validate || ((text) => text && text.trim().length > 20);
  let lastError;
  for (const { target, headers } of readerTargets(url).slice(0, maxAttempts)) {
    try {
      const text = await fetchText(target, { timeoutMs, headers });
      if (isOk(text)) return text;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('No se pudo leer la página original');
}

async function downloadSourceText(url) {
  if (url.includes('eldia.es')) {
    return fetchReader(url, 20_000, (text) => /<(urlset|rss|feed)[\s>]/i.test(text));
  }
  try {
    return await fetchText(url, { timeoutMs: 12_000 });
  } catch (error) {
    try {
      return await fetchReader(url, 20_000);
    } catch {
      throw error;
    }
  }
}

/** Descarga un feed; si el WAF bloquea la IP, lo pide al lector web de Jina. */
export async function downloadFeed(feed) {
  try {
    return await fetchFeedXml(feed);
  } catch (error) {
    const xml = await fetchReader(feed.url, 20_000, looksLikeFeed);
    if (!looksLikeFeed(xml)) throw error;
    return xml;
  }
}

function articleTarget(article, config = {}) {
  try {
    const url = new URL(article.link);
    for (const [name, value] of Object.entries(config.params || {})) {
      url.searchParams.set(name, value);
    }
    url.hash = '';
    return url.href;
  } catch {
    return '';
  }
}

async function downloadArticlePage(article, config, options = {}) {
  const target = articleTarget(article, config);
  if (!target) throw new Error('La noticia no tiene una URL válida');
  const timeoutMs = options.timeoutMs || 15_000;
  const maxAttempts = options.maxAttempts || 3;
  const looksLikeHtml = (text) => /<!doctype|<html[\s>]/i.test(String(text || ''));
  if (config.viaReader) {
    return fetchReader(target, timeoutMs, looksLikeHtml, maxAttempts);
  }
  try {
    return await fetchText(target, {
      timeoutMs: Math.min(8_000, timeoutMs),
      headers: { Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    });
  } catch (error) {
    try {
      return await fetchReader(target, timeoutMs, looksLikeHtml, maxAttempts);
    } catch {
      throw error;
    }
  }
}

function extractServerArticleHtml(document, config) {
  if (!document || !config) return '';

  if (config.container) {
    const selectors = Array.isArray(config.container) ? config.container : [config.container];
    let container = null;
    for (const selector of selectors) {
      container = document.querySelector(selector);
      if (container) break;
    }
    if (!container) return '';
    for (const selector of config.remove || []) {
      for (const node of container.querySelectorAll(selector)) node.remove();
    }
    return container.innerHTML;
  }

  if (!config.selector) return '';
  const nodes = Array.from(document.querySelectorAll(config.selector)).filter(
    (node) => !(config.exclude && node.closest(config.exclude)),
  );
  return nodes.map((node) => node.outerHTML).join('');
}

/** Extrae el texto completo de una noticia en el servidor. */
export async function fetchFullText(article, config, options = {}) {
  const html = await downloadArticlePage(article, config, options);
  const { document } = parseHTML(html);
  const content = extractServerArticleHtml(document, config);
  if (!content) throw new Error('El artículo no contiene texto');
  const text = htmlToPlainText(content);
  if (!text) throw new Error('El artículo no contiene texto');
  return text;
}

/** Combina los feeds de la sección, deduplica y aplica la ventana de días. */
export function collectWeeklyArticles(feedEntries, section = WEEKLY_SECTION, now = new Date()) {
  const allowedFeeds = new Set(section.feedIds);
  const seen = new Map();
  const seenLinks = new Set();

  for (const entry of feedEntries) {
    const feed = entry.feed;
    if (!feed || !allowedFeeds.has(feed.id)) continue;
    for (const article of entry.articles || []) {
      if (!isWithinDays(article.published, section.days, now)) continue;
      const key = article.id || article.link;
      if (!key || seen.has(key) || seenLinks.has(article.link)) continue;
      seen.set(key, {
        ...article,
        feedId: article.feedId || feed.id,
        feedName: feed.name,
        feedIcon: feed.icon || '',
      });
      if (article.link) seenLinks.add(article.link);
    }
  }

  return [...seen.values()].sort(
    (a, b) => new Date(b.published).getTime() - new Date(a.published).getTime(),
  );
}

async function enrichArticle(article, fetcher, deadline) {
  const feed = FEED_BY_ID.get(article.feedId);
  const config = feed?.article;
  const fallback = htmlToPlainText(article.content || article.summary || article.title);

  const remaining = deadline - Date.now();
  if (!config || (config.preferFeedContent && article.content) || remaining <= 0) {
    return { ...article, fullText: fallback || article.title };
  }

  try {
    const fullText = await fetcher(article, config, {
      timeoutMs: Math.min(6_000, remaining),
      maxAttempts: 2,
    });
    if (fullText) return { ...article, fullText };
  } catch {
    // Si la página original falla se conserva el contenido del feed.
  }
  return { ...article, fullText: fallback || article.title };
}

async function enrichAll(articles, fetcher, concurrency, budgetMs) {
  const results = new Array(articles.length);
  const deadline = Date.now() + budgetMs;
  let next = 0;

  const workers = Array.from(
    { length: Math.min(Math.max(1, concurrency), articles.length) },
    async () => {
      while (next < articles.length) {
        const index = next;
        next += 1;
        results[index] = await enrichArticle(articles[index], fetcher, deadline);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

function publicArticle(article, includeFullText = true) {
  const base = {
    id: article.id,
    feedId: article.feedId,
    feedName: article.feedName,
    feedIcon: article.feedIcon || '',
    title: article.title,
    link: article.link,
    author: article.author || '',
    published: article.published,
    categories: article.categories || [],
    summary: article.summary || '',
  };
  if (!includeFullText) return base;
  return {
    ...base,
    fullText: article.fullText || article.summary || article.title,
  };
}

/**
 * Prepara el resumen semanal completo: descarga los feeds de la sección
 * (con sus páginas y sitemaps extra), filtra los últimos días y, si se pide,
 * añade el texto íntegro de cada noticia.
 */
export async function getWeeklyDigest({
  now = new Date(),
  section = WEEKLY_SECTION,
  downloadFeedFn = downloadFeed,
  downloadSourceTextFn = downloadSourceText,
  fetchFullTextFn = fetchFullText,
  parser = DOMParser,
  concurrency = CONCURRENCY,
  budgetMs = ENRICH_BUDGET_MS,
  expandSources = true,
  includeFullText = true,
} = {}) {
  const feeds = section.feedIds.map((id) => FEED_BY_ID.get(id)).filter(Boolean);
  const fetchedAt = now.toISOString();
  const settled = await Promise.allSettled(
    feeds.map(async (feed) => {
      const xml = await downloadFeedFn(feed);
      const parsed = parseFeedXml(xml, feed, {
        domParser: parser,
        fetchedAt,
      });
      let articles = parsed.articles;
      if (expandSources) {
        try {
          const extra = await loadExpandedArticles(feed, {
            downloadText: downloadSourceTextFn,
            parser,
            fetchedAt,
            now,
            section,
          });
          articles = articles.concat(extra);
        } catch {
          // Si falla la paginación o el sitemap se conserva el feed principal.
        }
      }
      return { feed, articles };
    }),
  );

  const entries = [];
  const errors = [];
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      entries.push(result.value);
    } else {
      errors.push({
        feedId: feeds[index]?.id || 'desconocido',
        message: result.reason?.message || 'No se pudo descargar el feed',
      });
    }
  });

  if (entries.length === 0) {
    throw new Error(errors[0]?.message || 'No se pudieron descargar los feeds');
  }

  const collected = collectWeeklyArticles(entries, section, now);
  const enriched = includeFullText
    ? await enrichAll(collected, fetchFullTextFn, concurrency, budgetMs)
    : collected;
  const from = new Date(now.getTime() - section.days * DAY_MS).toISOString();

  return {
    generatedAt: now.toISOString(),
    listOnly: !includeFullText,
    section: {
      id: section.id,
      name: section.name,
      days: section.days,
      feedIds: section.feedIds,
    },
    range: formatDaysRange(section.days, now),
    from,
    to: now.toISOString(),
    errors,
    articles: enriched.map((article) => publicArticle(article, includeFullText)),
  };
}

async function loadCachedDigest(now = new Date(), includeFullText = true) {
  const slot = caches[includeFullText ? 'full' : 'list'];
  const timestamp = Date.now();
  if (slot.value && timestamp - slot.at < CACHE_MS) return slot.value;
  if (slot.pending) return slot.pending;

  slot.pending = getWeeklyDigest({ now, includeFullText })
    .then((value) => {
      caches[includeFullText ? 'full' : 'list'] = {
        at: Date.now(),
        value,
        pending: null,
      };
      return value;
    })
    .catch((error) => {
      slot.pending = null;
      throw error;
    });
  return slot.pending;
}

/** Atiende `/api/semana` en Express, Vite y la función serverless de Vercel. */
export async function serveWeeklyDigest(req, res) {
  try {
    const url = new URL(req.originalUrl || req.url || '/api/semana', 'http://localhost');
    const requested =
      url.searchParams.get('formato') || url.searchParams.get('format') || 'html';
    const listOnly = url.searchParams.get('lista') === '1';
    const format = listOnly ? 'json' : normalizeDigestFormat(requested);
    const digest = await loadCachedDigest(new Date(), !listOnly);
    const rendered = renderWeeklyDigest(digest, format);
    let body = rendered.body;
    const acceptsGzip = /\bgzip\b/i.test(String(req.headers?.['accept-encoding'] || ''));

    res.statusCode = 200;
    res.setHeader('Content-Type', rendered.contentType);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Vary', 'Accept-Encoding');
    if (acceptsGzip && body.length > 1024) {
      body = gzipSync(Buffer.from(body));
      res.setHeader('Content-Encoding', 'gzip');
    }
    res.end(body);
  } catch (error) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: error?.message || 'No se pudo generar el resumen semanal' }));
  }
}

/** ¿La petición corresponde a la ruta del enlace web semanal? */
export function isWeeklyDigestRequest(pathname) {
  return pathname === WEEKLY_SECTION.webPath;
}

export const __testing = { articleTarget, caches, enrichArticle };
