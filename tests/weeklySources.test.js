import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DOMParser } from 'linkedom';
import { FEED_BY_ID } from '../src/config/feeds.js';
import { WEEKLY_SECTION } from '../src/config/sections.js';
import { collectWeeklyArticles, getWeeklyDigest } from '../server/lib/weeklyDigest.js';
import {
  loadExpandedArticles,
  parseMonthSitemap,
  parseNewsSitemap,
} from '../server/lib/weeklySources.js';

const NOW = new Date('2026-12-27T12:00:00.000Z');

function rssItems(items) {
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>
    <title>Demo</title><link>https://example.com</link>
    ${items
      .map(
        (item) => `<item><title>${item.title}</title><link>${item.link}</link>
          <guid>${item.link}</guid><pubDate>${item.pubDate}</pubDate>
          <description><![CDATA[<p>${item.summary}</p>]]></description></item>`,
      )
      .join('\n')}
  </channel></rss>`;
}

describe('fuentes extendidas de la semana', () => {
  it('lee títulos y fechas del sitemap de noticias', () => {
    const xml = `<urlset><url>
      <loc>https://www.eldia.es/tenerife/2026/12/27/noticia-1378.html</loc>
      <news:title><![CDATA[Titular de la noticia]]></news:title>
      <news:publication_date>2026-12-27T10:00:00+01:00</news:publication_date>
    </url></urlset>`;
    const [entry] = parseNewsSitemap(xml);
    assert.equal(entry.link, 'https://www.eldia.es/tenerife/2026/12/27/noticia-1378.html');
    assert.equal(entry.title, 'Titular de la noticia');
    assert.equal(entry.published, '2026-12-27T09:00:00.000Z');
  });

  it('lee enlaces y lastmod del sitemap mensual', () => {
    const xml = `<urlset><url>
      <loc>https://www.eldia.es/tenerife/2026/12/26/otra-noticia-1377.html</loc>
      <lastmod>2026-12-26T08:00:00+01:00</lastmod>
    </url></urlset>`;
    const [entry] = parseMonthSitemap(xml);
    assert.equal(entry.title, '');
    assert.equal(entry.published, '2026-12-26T07:00:00.000Z');
  });

  it('pagina el feed de Diario de Avisos más allá de las últimas 20 noticias', async () => {
    const previousDay = rssItems([
      {
        title: 'De hace cuatro días',
        link: 'https://diariodeavisos.elespanol.com/2026/12/antigua/',
        pubDate: 'Wed, 23 Dec 2026 10:00:00 GMT',
        summary: 'Antigua',
      },
      {
        title: 'Demasiado antigua',
        link: 'https://diariodeavisos.elespanol.com/2026/12/vieja/',
        pubDate: 'Sat, 12 Dec 2026 10:00:00 GMT',
        summary: 'Vieja',
      },
    ]);

    const extras = await loadExpandedArticles(FEED_BY_ID.get('diariodeavisos'), {
      downloadText: async (url) =>
        url.includes('paged=2') ? previousDay : rssItems([]),
      parser: DOMParser,
      fetchedAt: NOW.toISOString(),
      now: NOW,
      section: WEEKLY_SECTION,
    });

    assert.deepEqual(
      extras.map((article) => article.title),
      ['De hace cuatro días'],
    );
  });

  it('completa eldia.es con los sitemaps y evita duplicados del feed', async () => {
    const feed = FEED_BY_ID.get('eldia');
    const newsSitemap = `<urlset><url>
      <loc>https://www.eldia.es/tenerife/2026/12/27/principal-1378001.html</loc>
      <news:title>Noticia principal</news:title>
      <news:publication_date>2026-12-27T10:00:00+01:00</news:publication_date>
    </url></urlset>`;
    const monthSitemap = `<urlset>
      <url><loc>https://www.eldia.es/tenerife/2026/12/27/principal-1378001.html</loc>
        <lastmod>2026-12-27T10:00:00+01:00</lastmod></url>
      <url><loc>https://www.eldia.es/canarias/2026/12/23/noticia-antigua-1378002.html</loc>
        <lastmod>2026-12-23T10:00:00+01:00</lastmod></url>
      <url><loc>https://www.eldia.es/canarias/2026/12/10/noticia-vieja-1378003.html</loc>
        <lastmod>2026-12-10T10:00:00+01:00</lastmod></url>
    </urlset>`;

    const extras = await loadExpandedArticles(feed, {
      downloadText: async (url) => (url.includes('News') ? newsSitemap : monthSitemap),
      parser: DOMParser,
      fetchedAt: NOW.toISOString(),
      now: NOW,
      section: WEEKLY_SECTION,
    });
    const collected = collectWeeklyArticles(
      [{ feed, articles: [mainXmlExtract(feed), ...extras] }],
      WEEKLY_SECTION,
      NOW,
    );

    assert.equal(collected.length, 2);
    assert.equal(collected[0].title, 'Noticia principal');
    assert.equal(collected[1].title, 'Noticia antigua');
    assert.deepEqual(collected[1].categories, ['Canarias']);
  });

  it('la lista ligera de la semana omite el texto completo', async () => {
    const digest = await getWeeklyDigest({
      now: NOW,
      expandSources: false,
      includeFullText: false,
      downloadFeedFn: async (feed) =>
        rssItems([
          {
            title: `Noticia de ${feed.id}`,
            link: `https://example.com/${feed.id}`,
            pubDate: 'Sun, 27 Dec 2026 10:00:00 GMT',
            summary: 'Resumen',
          },
        ]),
    });

    assert.equal(digest.listOnly, true);
    assert.equal(digest.articles.length, 3);
    assert.equal('fullText' in digest.articles[0], false);
    assert.equal(digest.articles[0].summary, 'Resumen');
  });
});

function mainXmlExtract(feed) {
  return {
    id: 'main-1',
    feedId: feed.id,
    title: 'Noticia principal',
    link: 'https://www.eldia.es/tenerife/2026/12/27/principal-1378001.html',
    published: '2026-12-27T10:00:00.000Z',
    summary: 'Resumen',
    content: '<p>Resumen</p>',
    categories: [],
  };
}
