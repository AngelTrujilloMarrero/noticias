import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WEEKLY_SECTION } from '../src/config/sections.js';
import { collectWeeklyArticles, getWeeklyDigest, __testing } from '../server/lib/weeklyDigest.js';

const NOW = new Date('2026-12-27T12:00:00.000Z');

function rss(feedTitle, items) {
  const body = items
    .map(
      (item) => `<item>
        <title><![CDATA[${item.title}]]></title>
        <link>${item.link}</link>
        <guid>${item.link}</guid>
        <pubDate>${item.pubDate}</pubDate>
        <description><![CDATA[<p>${item.summary}</p>]]></description>
      </item>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel><title>${feedTitle}</title><link>https://example.com</link>${body}</channel></rss>`;
}

describe('resumen semanal en el servidor', () => {
  it('combina, deduplica y ordena las noticias de la sección', () => {
    const entries = [
      {
        feed: { id: 'eldia', name: 'eldia' },
        articles: [
          { id: 'a', feedId: 'eldia', link: 'https://eldia/a', published: '2026-12-26T10:00:00.000Z' },
          { id: 'old', feedId: 'eldia', link: 'https://eldia/old', published: '2026-12-10T10:00:00.000Z' },
        ],
      },
      {
        feed: { id: 'gomeraverde', name: 'Gomera Verde' },
        articles: [
          { id: 'b', feedId: 'gomeraverde', link: 'https://gomera/b', published: '2026-12-27T10:00:00.000Z' },
          { id: 'a', feedId: 'gomeraverde', link: 'https://gomera/a', published: '2026-12-26T10:00:00.000Z' },
        ],
      },
      {
        feed: { id: 'xataka', name: 'Xataka' },
        articles: [
          { id: 'x', feedId: 'xataka', link: 'https://xataka/x', published: '2026-12-27T09:00:00.000Z' },
        ],
      },
    ];

    const articles = collectWeeklyArticles(entries, WEEKLY_SECTION, NOW);
    assert.deepEqual(
      articles.map((article) => article.id),
      ['b', 'a'],
    );
    assert.equal(articles[0].feedName, 'Gomera Verde');
  });

  it('descarga los feeds y añade el texto completo de cada noticia', async () => {
    const feedsXml = {
      eldia: rss('eldia', [
        {
          title: 'Noticia de eldia',
          link: 'https://www.eldia.es/uno',
          pubDate: 'Sun, 27 Dec 2026 08:00:00 GMT',
          summary: 'Resumen de eldia',
        },
      ]),
      diariodeavisos: rss('Diario de Avisos', [
        {
          title: 'Noticia de avisos',
          link: 'https://diariodeavisos.elespanol.com/uno',
          pubDate: 'Sat, 26 Dec 2026 08:00:00 GMT',
          summary: 'Resumen de avisos',
        },
      ]),
      gomeraverde: rss('Gomera Verde', [
        {
          title: 'Noticia antigua',
          link: 'https://gomeraverde.es/old',
          pubDate: 'Thu, 10 Dec 2026 08:00:00 GMT',
          summary: 'Antigua',
        },
      ]),
    };

    const digest = await getWeeklyDigest({
      now: NOW,
      expandSources: false,
      downloadFeedFn: async (feed) => feedsXml[feed.id],
      fetchFullTextFn: async (article) => `Texto íntegro de ${article.title}.`,
    });

    assert.equal(digest.articles.length, 2);
    assert.equal(digest.articles[0].feedId, 'eldia');
    assert.equal(digest.articles[0].fullText, 'Texto íntegro de Noticia de eldia.');
    assert.equal(digest.articles[1].feedId, 'diariodeavisos');
    assert.equal(digest.errors.length, 0);
    assert.match(digest.range, /2026/);
  });

  it('conserva el resumen del feed si falla la página completa', async () => {
    const digest = await getWeeklyDigest({
      now: NOW,
      expandSources: false,
      downloadFeedFn: async (feed) => {
        if (feed.id === 'eldia') return feedsXml();
        throw new Error('Feed caído');
      },
      fetchFullTextFn: async () => {
        throw new Error('Artículo caído');
      },
    });

    assert.equal(digest.articles.length, 1);
    assert.equal(digest.articles[0].fullText, 'Resumen de eldia');
    assert.equal(digest.errors.length, 2);
  });

  it('construye la URL del artículo con los parámetros configurados', () => {
    assert.equal(
      __testing.articleTarget(
        { link: 'https://blog.elhacker.net/2026/12/noticia.html?a=1' },
        { params: { m: '1' } },
      ),
      'https://blog.elhacker.net/2026/12/noticia.html?a=1&m=1',
    );
    assert.equal(__testing.articleTarget({ link: 'no-es-url' }, {}), '');
  });
});

function feedsXml() {
  return rss('eldia', [
    {
      title: 'Noticia de eldia',
      link: 'https://www.eldia.es/uno',
      pubDate: 'Sun, 27 Dec 2026 08:00:00 GMT',
      summary: 'Resumen de eldia',
    },
  ]);
}
