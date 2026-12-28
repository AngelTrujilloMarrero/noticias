import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { EVENTS_SECTION, SECTION_BY_ID } from '../src/config/sections.js';
import {
  eventDateLabel,
  eventLink,
  parseEventsResponse,
  resolveEventUrl,
} from '../src/utils/events.js';
import { filterArticles } from '../src/utils/filters.js';
import { viewFromSearch, viewToAddress } from '../src/utils/viewAddress.js';

const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

const payload = {
  events: [
    {
      id: 'past-old',
      title: 'Verbena antigua',
      date: '2026-11-01',
      time: '20:00',
      town: 'Arico',
      kind: 'past',
      poster: '',
    },
    {
      id: 'pending',
      title: 'Fecha por confirmar',
      date: '',
      time: '',
      town: '',
      kind: 'pending',
      poster: '',
    },
    {
      id: 'upcoming-late',
      title: 'Almuerzo baile',
      date: '2027-03-06',
      time: '13:00',
      town: 'Tegueste',
      artists: 'Pepe Benavente',
      kind: 'upcoming',
      poster: 'carteles/almuerzo.jpg',
      details: 'Precio: 29 €',
    },
    {
      id: 'upcoming-soon',
      title: 'Fin de año',
      date: '2026-12-31',
      time: '23:00',
      town: 'Santa Cruz de Tenerife',
      area: 'Centro',
      venue: 'Plaza de la Candelaria',
      artists: 'Wamampy',
      organizer: 'Ayuntamiento',
      kind: 'upcoming',
      poster: 'eventos.php?cartel=abc',
      details: '22:00 · Apertura | 23:00 · Orquesta',
    },
    {
      id: 'sample',
      title: 'Ejemplo ficticio',
      date: '2026-12-30',
      kind: 'sample',
      poster: '',
    },
    {
      id: 'upcoming-soon',
      title: 'Duplicado',
      date: '2026-12-30',
      kind: 'upcoming',
      poster: '',
    },
    {
      id: 'past-new',
      title: 'Verbena reciente',
      date: '2026-12-20',
      time: '17:00',
      town: 'Candelaria',
      kind: 'past',
      poster: '',
    },
  ],
};

describe('sección de verbenas', () => {
  it('se registra como sección propia y tiene rewrite same-origin', () => {
    assert.equal(EVENTS_SECTION.id, 'eventos');
    assert.equal(EVENTS_SECTION.kind, 'events');
    assert.equal(EVENTS_SECTION.endpoint, '/eventos');
    assert.equal(EVENTS_SECTION.sourceUrl, 'https://lavozdecanarias.com/verbena/eventos.php');
    assert.equal(SECTION_BY_ID.get('eventos'), EVENTS_SECTION);

    const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));
    assert.equal(rewrites.get('/eventos'), EVENTS_SECTION.sourceUrl);
  });

  it('genera y recupera su dirección web compartida', () => {
    const view = { type: 'section', id: 'eventos' };
    assert.equal(viewToAddress(view), '?seccion=eventos');
    assert.deepEqual(viewFromSearch('?seccion=eventos'), view);
    assert.equal(viewFromSearch('?seccion=desconocida'), null);
  });

  it('resuelve carteles relativos y rechaza esquemas no web', () => {
    assert.equal(
      resolveEventUrl('carteles/artadi.jpg'),
      'https://lavozdecanarias.com/verbena/carteles/artadi.jpg',
    );
    assert.equal(
      resolveEventUrl('eventos.php?cartel=abc'),
      'https://lavozdecanarias.com/verbena/eventos.php?cartel=abc',
    );
    assert.equal(resolveEventUrl('javascript:alert(1)'), '');
    assert.equal(resolveEventUrl('data:image/png;base64,xx'), '');
    assert.equal(eventLink('sala-castillo'), 'https://lavozdecanarias.com/verbena/?evento=sala-castillo');
  });

  it('convierte y ordena los eventos: próximos, pendientes y pasados', () => {
    const articles = parseEventsResponse(payload);
    assert.deepEqual(
      articles.map((article) => article.id),
      [
        'evento-upcoming-soon',
        'evento-upcoming-late',
        'evento-pending',
        'evento-past-new',
        'evento-past-old',
      ],
    );

    const first = articles[0];
    assert.equal(first.sectionId, 'eventos');
    assert.equal(first.feedId, 'eventos');
    assert.equal(first.feedName, 'Verbenas Canarias');
    assert.equal(first.author, 'Wamampy');
    assert.equal(first.link, 'https://lavozdecanarias.com/verbena/?evento=upcoming-soon');
    assert.equal(first.image, 'https://lavozdecanarias.com/verbena/eventos.php?cartel=abc');
    assert.equal(first.published, '2026-12-31T23:00:00');
    assert.deepEqual(first.categories, [
      'Santa Cruz de Tenerife',
      'Centro',
      'Plaza de la Candelaria',
      'Próximo',
    ]);
    assert.match(first.summary, /31\/12\/2026 · 23:00/);
    assert.match(first.content, /<h3>Horarios<\/h3><ul><li>22:00 · Apertura<\/li>/);
    assert.match(first.content, /https:\/\/lavozdecanarias\.com\/verbena\/\?evento=upcoming-soon/);

    const late = articles[1];
    assert.equal(
      late.image,
      'https://lavozdecanarias.com/verbena/carteles/almuerzo.jpg',
    );
    assert.equal(eventDateLabel(payload.events[1]), 'Por confirmar');
    assert.equal(eventDateLabel(payload.events[3]), '31/12/2026 · 23:00');
  });

  it('escapa el contenido remoto y descarta respuestas inválidas', () => {
    const articles = parseEventsResponse({
      events: [
        {
          id: 'xss',
          title: '<script>alert(1)</script>',
          date: '2026-12-31',
          kind: 'upcoming',
          poster: 'javascript:alert(1)',
          details: '<img src=x onerror=alert(1)>',
          town: 'Tegueste',
        },
      ],
    });
    assert.equal(articles.length, 1);
    assert.equal(articles[0].image, '');
    assert.doesNotMatch(articles[0].content, /<script>/);
    assert.doesNotMatch(articles[0].content, /<img\b/);
    assert.match(articles[0].content, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.throws(() => parseEventsResponse({}), /no es válida/);
  });

  it('la vista de sección filtra los eventos convertidos', () => {
    const articles = parseEventsResponse(payload);
    const view = { type: 'section', id: 'eventos' };
    assert.equal(
      filterArticles(articles, view, new Set(), new Set(), 'wamampy').length,
      1,
    );
    assert.equal(
      filterArticles(articles, view, new Set(), new Set(), 'santa cruz').length,
      1,
    );
    assert.equal(
      filterArticles(articles, view, new Set(), new Set(), 'candelaria').length,
      2,
    );
  });
});
