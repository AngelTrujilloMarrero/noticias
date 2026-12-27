import { WEEKLY_EXPANSION } from '../../src/config/sections.js';
import { parseFeedXml } from '../../src/services/parseFeed.js';
import { buildArticleId } from '../../src/utils/articleId.js';
import { isWithinDays } from '../../src/utils/weeklySection.js';

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}

function firstTag(block, tag) {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(block);
  return match ? decodeXml(match[1]) : '';
}

function urlBlocks(xml) {
  return Array.from(String(xml || '').matchAll(/<url>([\s\S]*?)<\/url>/gi), (match) => match[1]);
}

function isoDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/** Extrae los `<url>` de un sitemap de noticias con título y fecha. */
export function parseNewsSitemap(xml) {
  const entries = [];
  for (const block of urlBlocks(xml)) {
    const link = firstTag(block, 'loc');
    if (!link) continue;
    const published = firstTag(block, 'news:publication_date') || firstTag(block, 'lastmod');
    entries.push({
      link,
      title: firstTag(block, 'news:title'),
      published: isoDate(published),
    });
  }
  return entries;
}

/** Extrae los `<url>` de un sitemap mensual con su última modificación. */
export function parseMonthSitemap(xml) {
  const entries = [];
  for (const block of urlBlocks(xml)) {
    const link = firstTag(block, 'loc');
    if (!link) continue;
    const published = firstTag(block, 'lastmod');
    entries.push({
      link,
      title: '',
      published: isoDate(published),
    });
  }
  return entries;
}

function titleFromUrl(link) {
  try {
    const pathname = new URL(link).pathname;
    const file = pathname.split('/').filter(Boolean).pop() || '';
    const slug = decodeURIComponent(file)
      .replace(/\.html?$/i, '')
      .replace(/-\d{5,}$/, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    return slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : link;
  } catch {
    return link;
  }
}

function categoryFromUrl(link) {
  try {
    const first = new URL(link).pathname.split('/').filter(Boolean)[0] || '';
    const text = first.replace(/[-_]+/g, ' ').trim();
    return text ? [text.charAt(0).toUpperCase() + text.slice(1)] : [];
  } catch {
    return [];
  }
}

function sitemapArticle(feed, entry, now, section) {
  const published = entry.published || '';
  if (!published || !isWithinDays(published, section.days, now)) return null;
  const title = entry.title || titleFromUrl(entry.link);
  return {
    id: buildArticleId(feed.id, entry.link),
    feedId: feed.id,
    title,
    link: entry.link,
    author: '',
    published,
    summary: title,
    content: '',
    image: '',
    categories: categoryFromUrl(entry.link),
  };
}

async function loadPagedFeed(feed, pagedFeed, { downloadText, parser, fetchedAt, now, section }) {
  const pages = [];
  for (let page = pagedFeed.firstPage; page <= pagedFeed.maxPages; page += 1) {
    pages.push(page);
  }

  const results = await Promise.allSettled(
    pages.map(async (page) => {
      const xml = await downloadText(pagedFeed.url.replace('{page}', String(page)));
      const parsed = parseFeedXml(xml, feed, { domParser: parser, fetchedAt });
      return parsed.articles;
    }),
  );

  return results
    .filter((result) => result.status === 'fulfilled')
    .flatMap((result) => result.value)
    .filter((article) => isWithinDays(article.published, section.days, now));
}

async function loadSitemaps(feed, sitemaps, { downloadText, now, section }) {
  const results = await Promise.allSettled(
    sitemaps.map(async (sitemap) => {
      const xml = await downloadText(sitemap.url);
      const entries = sitemap.withTitles
        ? parseNewsSitemap(xml)
        : parseMonthSitemap(xml);
      return { sitemap, entries };
    }),
  );

  const byLink = new Map();
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const entry of result.value.entries) {
      const previous = byLink.get(entry.link) || {};
      byLink.set(entry.link, {
        link: entry.link,
        title: previous.title || entry.title || '',
        published:
          result.value.sitemap.withTitles && entry.published
            ? entry.published
            : previous.published || entry.published || '',
      });
    }
  }

  return [...byLink.values()]
    .map((entry) => sitemapArticle(feed, entry, now, section))
    .filter(Boolean);
}

/**
 * Artículos adicionales de una fuente para cubrir la semana completa:
 * páginas del feed de Diario de Avisos y sitemaps de eldia.es.
 */
export async function loadExpandedArticles(
  feed,
  { downloadText, parser, fetchedAt, now, section },
) {
  const expansion = WEEKLY_EXPANSION[feed?.id];
  if (!expansion) return [];

  if (expansion.pagedFeed) {
    return loadPagedFeed(feed, expansion.pagedFeed, {
      downloadText,
      parser,
      fetchedAt,
      now,
      section,
    });
  }
  if (expansion.sitemaps) {
    return loadSitemaps(feed, expansion.sitemaps, { downloadText, now, section });
  }
  return [];
}
