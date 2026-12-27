import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildWeeklyDigestHtml,
  buildWeeklyDigestText,
  normalizeDigestFormat,
  renderWeeklyDigest,
} from '../src/utils/weeklyDigestView.js';

const digest = {
  generatedAt: '2026-12-27T12:00:00.000Z',
  section: { id: 'semana', name: 'Semana de prueba', days: 7, feedIds: ['eldia'] },
  range: '20 dic 2026 – 27 dic 2026',
  from: '2026-12-20T12:00:00.000Z',
  to: '2026-12-27T12:00:00.000Z',
  errors: [],
  articles: [
    {
      id: '1',
      feedId: 'eldia',
      feedName: 'eldia.es - General',
      title: 'Titular <con etiquetas>',
      link: 'https://www.eldia.es/noticia.html?a=1&b=2',
      author: 'Redacción',
      published: '2026-12-27T10:00:00.000Z',
      categories: ['Actualidad'],
      summary: 'Resumen',
      fullText: 'Primer párrafo.\nSegundo párrafo con <script>alerta</script>.',
    },
  ],
};

describe('vista del resumen semanal', () => {
  it('genera una página HTML escapada con el texto completo', () => {
    const html = buildWeeklyDigestHtml(digest);
    assert.match(html, /<!doctype html>/);
    assert.match(html, /Semana de prueba/);
    assert.match(html, /Titular &lt;con etiquetas&gt;/);
    assert.match(html, /Primer párrafo\./);
    assert.match(html, /Segundo párrafo con &lt;script&gt;alerta&lt;\/script&gt;\./);
    assert.doesNotMatch(html, /<script>alerta<\/script>/);
    assert.match(html, /href="https:\/\/www\.eldia\.es\/noticia\.html\?a=1&amp;b=2"/);
    assert.match(html, /\?formato=json/);
  });

  it('genera la versión de texto plano para un agente de IA', () => {
    const text = buildWeeklyDigestText(digest);
    assert.match(text, /Semana de prueba/);
    assert.match(text, /1\. Titular <con etiquetas>/);
    assert.match(text, /Enlace: https:\/\/www\.eldia\.es\/noticia\.html\?a=1&b=2/);
    assert.match(text, /Primer párrafo\.\nSegundo párrafo/);
  });

  it('normaliza y renderiza los formatos html, json y texto', () => {
    assert.equal(normalizeDigestFormat('JSON'), 'json');
    assert.equal(normalizeDigestFormat('markdown'), 'texto');
    assert.equal(normalizeDigestFormat('otro'), 'html');

    const json = renderWeeklyDigest(digest, 'json');
    assert.equal(json.contentType, 'application/json; charset=utf-8');
    assert.equal(JSON.parse(json.body).articles[0].fullText.includes('Primer párrafo'), true);

    const text = renderWeeklyDigest(digest, 'texto');
    assert.equal(text.contentType, 'text/plain; charset=utf-8');

    const html = renderWeeklyDigest(digest, 'html');
    assert.equal(html.contentType, 'text/html; charset=utf-8');
  });
});
