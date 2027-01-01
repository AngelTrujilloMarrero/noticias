import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { FEEDS, feedEndpoints, feedUrls } from '../src/config/feeds.js';

const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

describe('configuración de feeds', () => {
  it('asigna un endpoint same-origin a cada feed', () => {
    for (const feed of FEEDS) {
      assert.equal(feed.endpoint, `/feed/${feed.id}`);
    }
  });

  it('descarga eldia directamente porque su WAF bloquea a Vercel', () => {
    const eldia = FEEDS.find((feed) => feed.id === 'eldia');
    assert.equal(eldia.direct, true);
    assert.match(eldia.url, /^https:\/\/www\.eldia\.es\//);
  });

  it('mantiene los rewrites de Vercel sincronizados con los feeds', () => {
    const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));

    for (const feed of FEEDS) {
      assert.equal(rewrites.get(feed.endpoint), feed.url, `Falta el rewrite de ${feed.id}`);
    }

    assert.ok(rewrites.size >= FEEDS.length);
  });

  it('no incluye BandaAncha porque su feed dejó de funcionar', () => {
    assert.equal(
      FEEDS.some((feed) => feed.id === 'bandaancha'),
      false,
    );
    const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));
    assert.equal(rewrites.get('/feed/bandaancha'), undefined);
  });

  it('mantiene los rewrites de los espejos sincronizados con los feeds', () => {
    const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));

    for (const feed of FEEDS) {
      const urls = feedUrls(feed);
      const endpoints = feedEndpoints(feed);

      assert.equal(endpoints.length, urls.length);

      endpoints.forEach((endpoint, index) => {
        assert.equal(rewrites.get(endpoint), urls[index], `Falta el rewrite de ${endpoint}`);
      });
    }
  });

  it('expone las páginas semanales de Diario de Avisos en los rewrites', () => {
    const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));
    for (let page = 2; page <= 13; page += 1) {
      assert.equal(
        rewrites.get(`/feed/diariodeavisos/pagina/${page}`),
        `https://diariodeavisos.elespanol.com/feed/?paged=${page}`,
      );
    }
  });

  it('configura Diario de Avisos con extracción de artículo y proxy propios', () => {
    const dda = FEEDS.find((feed) => feed.id === 'diariodeavisos');
    assert.equal(dda.article?.proxy, '/diariodeavisos');
    assert.equal(dda.article?.preferFeedContent, true);

    const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));
    assert.equal(
      rewrites.get('/diariodeavisos/:path*'),
      'https://diariodeavisos.elespanol.com/:path*',
    );
  });

  it('configura Gomera Verde con su proxy de artículo y rewrite', () => {
    const gomera = FEEDS.find((feed) => feed.id === 'gomeraverde');
    assert.equal(gomera.url, 'https://gomeraverde.es/coverrss');
    assert.equal(gomera.article?.proxy, '/gomeraverde');
    assert.equal(gomera.article?.container, '.new_text');

    const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));
    assert.equal(rewrites.get('/gomeraverde/:path*'), 'https://gomeraverde.es/:path*');
  });

  it('da espejos a las fuentes de X, que dependen de Nitter', () => {
    for (const id of ['midudev', 'dotcsv', 'llmmaster']) {
      const feed = FEEDS.find((item) => item.id === id);
      assert.ok(feed.mirrors?.length >= 1, `${id} necesita espejos`);
      assert.match(feed.canonical, /^https:\/\/x\.com\//);
    }
  });
});
