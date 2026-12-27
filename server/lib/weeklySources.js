import { WEEKLY_EXPANSION } from '../../src/config/sections.js';
import { parseFeedXml } from '../../src/services/parseFeedCore.js';
import { isWithinDays } from '../../src/utils/weeklySection.js';
import {
  buildSitemapArticles,
  parseMonthSitemap,
  parseNewsSitemap,
} from '../../src/utils/weeklySitemap.js';

export { parseMonthSitemap, parseNewsSitemap };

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

  const parsed = results
    .filter((result) => result.status === 'fulfilled')
    .map((result) => result.value);
  return buildSitemapArticles(feed, parsed, section, now);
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
