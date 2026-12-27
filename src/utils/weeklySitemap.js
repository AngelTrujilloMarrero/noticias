import { buildArticleId } from './articleId.js';
import { isWithinDays } from './weeklySection.js';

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
    entries.push({
      link,
      title: '',
      published: isoDate(firstTag(block, 'lastmod')),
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

/** Convierte los sitemaps leídos en artículos de una fuente dentro de la ventana. */
export function buildSitemapArticles(feed, sitemapResults, section, now = new Date()) {
  const byLink = new Map();

  for (const { sitemap, entries } of sitemapResults) {
    for (const entry of entries) {
      const previous = byLink.get(entry.link) || {};
      byLink.set(entry.link, {
        link: entry.link,
        title: previous.title || entry.title || '',
        published:
          sitemap.withTitles && entry.published
            ? entry.published
            : previous.published || entry.published || '',
      });
    }
  }

  const articles = [];
  for (const entry of byLink.values()) {
    if (!entry.published || !isWithinDays(entry.published, section.days, now)) continue;
    const title = entry.title || titleFromUrl(entry.link);
    articles.push({
      id: buildArticleId(feed.id, entry.link),
      feedId: feed.id,
      title,
      link: entry.link,
      author: '',
      published: entry.published,
      summary: title,
      content: '',
      image: '',
      categories: categoryFromUrl(entry.link),
    });
  }
  return articles;
}
