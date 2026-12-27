import { FEED_BY_ID } from '../config/feeds.js';
import { WEEKLY_EXPANSION, WEEKLY_SECTION } from '../config/sections.js';
import { parseFeedXml } from './parseFeed.js';
import { isWithinDays } from '../utils/weeklySection.js';
import {
  buildSitemapArticles,
  parseMonthSitemap,
  parseNewsSitemap,
} from '../utils/weeklySitemap.js';

const LIST_TTL_MS = 120_000;
const FETCH_TIMEOUT_MS = 20_000;

let cache = { at: 0, articles: [] };
let inflight = null;

function withTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  return fetch(url, { ...options, signal: controller.signal, cache: 'no-store' }).finally(
    () => clearTimeout(timer),
  );
}

function enrich(article, feed) {
  return {
    ...article,
    feedName: feed?.name || article.feedId,
    feedIcon: feed?.icon || '',
  };
}

async function fetchPagedFeed(feed, now) {
  const paged = WEEKLY_EXPANSION[feed.id]?.pagedFeed;
  if (!paged) return [];

  const pages = [];
  for (let page = paged.firstPage; page <= paged.maxPages; page += 1) {
    pages.push(page);
  }
  const endpoint = paged.endpoint || `/feed/${feed.id}/pagina/{page}`;
  const results = await Promise.allSettled(
    pages.map(async (page) => {
      const response = await withTimeout(endpoint.replace('{page}', String(page)), {
        headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      const parsed = parseFeedXml(xml, feed, { fetchedAt: now.toISOString() });
      return parsed.articles.filter((article) =>
        isWithinDays(article.published, WEEKLY_SECTION.days, now),
      );
    }),
  );

  return results
    .filter((result) => result.status === 'fulfilled')
    .flatMap((result) => result.value)
    .map((article) => enrich(article, feed));
}

async function fetchSitemapFeed(feed, now) {
  const sitemaps = WEEKLY_EXPANSION[feed.id]?.sitemaps;
  if (!sitemaps) return [];

  const results = await Promise.allSettled(
    sitemaps.map(async (sitemap) => {
      const response = await withTimeout(`https://r.jina.ai/${sitemap.url}`, {
        headers: { Accept: '*/*', 'X-Return-Format': 'html' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      const entries = sitemap.withTitles ? parseNewsSitemap(xml) : parseMonthSitemap(xml);
      if (entries.length === 0) throw new Error('Sitemap vacío');
      return { sitemap, entries };
    }),
  );

  const parsed = results
    .filter((result) => result.status === 'fulfilled')
    .map((result) => result.value);
  return buildSitemapArticles(feed, parsed, WEEKLY_SECTION, now).map((article) =>
    enrich(article, feed),
  );
}

async function loadRemoteArticles() {
  const now = new Date();
  const jobs = [];
  for (const feedId of WEEKLY_SECTION.feedIds) {
    const feed = FEED_BY_ID.get(feedId);
    if (!feed) continue;
    if (WEEKLY_EXPANSION[feedId]?.pagedFeed) jobs.push(fetchPagedFeed(feed, now));
    if (WEEKLY_EXPANSION[feedId]?.sitemaps) jobs.push(fetchSitemapFeed(feed, now));
  }
  const results = await Promise.allSettled(jobs);
  return results
    .filter((result) => result.status === 'fulfilled')
    .flatMap((result) => result.value);
}

/**
 * Completa la semana en el propio navegador: páginas del feed de Diario de
 * Avisos por el proxy same-origin y sitemaps de eldia.es a través del lector
 * con CORS. Así la sección no depende de que la función de Vercel responda.
 */
export async function fetchWeeklyList({ force = false } = {}) {
  if (!force && cache.articles.length > 0 && Date.now() - cache.at < LIST_TTL_MS) {
    return cache.articles;
  }
  if (inflight) return inflight;

  inflight = loadRemoteArticles()
    .then((articles) => {
      cache = { at: Date.now(), articles };
      return articles;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export const __testing = { LIST_TTL_MS, FETCH_TIMEOUT_MS };
