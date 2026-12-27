import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SECTION_BY_ID, WEEKLY_SECTION } from '../src/config/sections.js';
import { filterArticles } from '../src/utils/filters.js';
import { viewFromSearch, viewToAddress } from '../src/utils/viewAddress.js';
import { mergeSectionArticles, selectSectionArticles } from '../src/utils/weeklySection.js';

const NOW = new Date('2026-12-27T12:00:00.000Z');

const articles = [
  {
    id: 'eldia-1',
    feedId: 'eldia',
    title: 'Eldía de hoy',
    published: '2026-12-27T10:00:00.000Z',
  },
  {
    id: 'dda-1',
    feedId: 'diariodeavisos',
    title: 'Diario de Avisos de hace tres días',
    published: '2026-12-24T10:00:00.000Z',
  },
  {
    id: 'gomera-1',
    feedId: 'gomeraverde',
    title: 'Gomera Verde de hace seis días',
    published: '2026-12-21T10:00:00.000Z',
  },
  {
    id: 'gomera-old',
    feedId: 'gomeraverde',
    title: 'Gomera Verde de hace diez días',
    published: '2026-12-17T10:00:00.000Z',
  },
  {
    id: 'xataka-1',
    feedId: 'xataka',
    title: 'Otra fuente',
    published: '2026-12-27T09:00:00.000Z',
  },
];

describe('sección semanal', () => {
  it('incluye eldia, Diario de Avisos y Gomera Verde durante siete días', () => {
    assert.deepEqual(WEEKLY_SECTION.feedIds, ['eldia', 'diariodeavisos', 'gomeraverde']);
    assert.equal(WEEKLY_SECTION.days, 7);
    assert.equal(SECTION_BY_ID.get(WEEKLY_SECTION.id), WEEKLY_SECTION);
  });

  it('selecciona solo las noticias de la semana de las tres fuentes', () => {
    const selected = selectSectionArticles(articles, WEEKLY_SECTION, NOW);
    assert.deepEqual(
      selected.map((article) => article.id),
      ['eldia-1', 'dda-1', 'gomera-1'],
    );
  });

  it('la vista de sección aplica la misma ventana que la selección', () => {
    const filtered = filterArticles(
      articles,
      { type: 'section', id: WEEKLY_SECTION.id },
      new Set(),
      new Set(),
      '',
      NOW,
    );
    assert.deepEqual(
      filtered.map((article) => article.id),
      ['eldia-1', 'dda-1', 'gomera-1'],
    );
  });

  it('mezcla los artículos locales con la lista completa sin duplicar', () => {
    const merged = mergeSectionArticles(
      [{ id: 'local-1', link: 'https://a/1', published: '2026-12-27T10:00:00.000Z', content: 'full' }],
      [
        { id: 'local-1', link: 'https://a/1', published: '2026-12-27T10:00:00.000Z' },
        { id: 'remoto-2', link: 'https://a/2', published: '2026-12-25T10:00:00.000Z' },
      ],
    );
    assert.deepEqual(
      merged.map((article) => article.id),
      ['local-1', 'remoto-2'],
    );
    assert.equal(merged[0].content, 'full');
  });

  it('genera y recupera la dirección web de la sección', () => {
    const view = { type: 'section', id: WEEKLY_SECTION.id };
    assert.equal(viewToAddress(view), '?seccion=semana');
    assert.deepEqual(viewFromSearch('?seccion=semana'), view);
    assert.equal(viewToAddress({ type: 'all' }), '');
    assert.equal(viewFromSearch('?seccion=desconocida'), null);
  });
});
