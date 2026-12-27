import { formatLongDate } from './dates.js';
import { escapeHtml } from './htmlText.js';

const PAGE_STYLE = `
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    max-width: 920px;
    margin: 0 auto;
    padding: 24px 18px 64px;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    line-height: 1.55;
    color: #1c1f23;
    background: #fff;
  }
  header.pages { border-bottom: 2px solid #d8dee4; margin-bottom: 28px; padding-bottom: 16px; }
  h1 { margin: 0 0 6px; font-size: 1.7rem; line-height: 1.2; }
  .meta, .formats { color: #58616a; font-size: 0.92rem; margin: 4px 0; }
  .formats a { color: #1b5fa8; margin-right: 10px; }
  article.news { margin: 0 0 32px; padding-bottom: 24px; border-bottom: 1px solid #e3e8ed; }
  article.news h2 { margin: 0 0 6px; font-size: 1.25rem; line-height: 1.3; }
  article.news h2 a { color: #174f8a; text-decoration: none; }
  article.news h2 a:hover { text-decoration: underline; }
  .news-meta { color: #626b74; font-size: 0.88rem; margin: 0 0 12px; }
  .news-body p { margin: 0 0 0.85em; white-space: pre-wrap; }
  .source { font-size: 0.86rem; color: #626b74; overflow-wrap: anywhere; }
  @media (prefers-color-scheme: dark) {
    body { color: #e6e8ea; background: #1b1e22; }
    header.pages { border-color: #3d444b; }
    article.news { border-color: #343a40; }
    article.news h2 a, .formats a { color: #7cc0f5; }
    .meta, .formats, .news-meta, .source { color: #9aa3ab; }
  }
`;

function paragraphs(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('\n');
}

function metaLine(article) {
  return [
    article.feedName,
    formatLongDate(article.published),
    article.author,
    ...(article.categories || []),
  ].filter(Boolean);
}

/** Página HTML autónoma con todas las noticias completas de la sección. */
export function buildWeeklyDigestHtml(digest) {
  const { section, range, generatedAt, articles } = digest;
  const items = articles
    .map((article) => {
      const meta = metaLine(article)
        .map((value) => `<span>${escapeHtml(value)}</span>`)
        .join(' · ');
      return `<article class="news" data-feed="${escapeHtml(article.feedId)}">
  <h2><a href="${escapeHtml(article.link)}">${escapeHtml(article.title)}</a></h2>
  <p class="news-meta">${meta}</p>
  <div class="news-body">
${paragraphs(article.fullText || article.summary || article.title)}
  </div>
  <p class="source">Original: <a href="${escapeHtml(article.link)}">${escapeHtml(article.link)}</a></p>
</article>`;
    })
    .join('\n\n');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(section.name)} — ${escapeHtml(range)}</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<header class="pages">
  <h1>${escapeHtml(section.name)}</h1>
  <p class="meta">${escapeHtml(range)} · ${articles.length} noticias · Generado ${escapeHtml(formatLongDate(generatedAt))}</p>
  <p class="formats"><a href="?formato=texto">Versión de texto</a><a href="?formato=json">JSON</a><a href="?formato=html">HTML</a></p>
</header>
<main>
${items || '<p>No hay noticias en la última semana.</p>'}
</main>
</body>
</html>`;
}

/** Versión en texto plano, pensada para pegar o resumir con un agente de IA. */
export function buildWeeklyDigestText(digest) {
  const { section, range, generatedAt, articles } = digest;
  const blocks = articles.map((article, index) => {
    const meta = metaLine(article).join(' · ');
    return [
      `${index + 1}. ${article.title}`,
      meta,
      `Enlace: ${article.link}`,
      '',
      article.fullText || article.summary || article.title,
    ].join('\n');
  });

  return [
    section.name,
    `Rango: ${range}`,
    `Generado: ${formatLongDate(generatedAt)}`,
    `Noticias: ${articles.length}`,
    '',
    blocks.join('\n\n------------------------------------------------------------\n\n'),
  ]
    .join('\n')
    .trim();
}

/** Representación JSON para consumir desde código o desde un agente. */
export function buildWeeklyDigestJson(digest) {
  return JSON.stringify(digest, null, 2);
}

/** Normaliza el parámetro `formato` de la URL. */
export function normalizeDigestFormat(value) {
  const key = String(value || '').trim().toLowerCase();
  if (key === 'json') return 'json';
  if (['texto', 'text', 'md', 'markdown'].includes(key)) return 'texto';
  return 'html';
}

/** Renderiza el resumen semanal en el formato pedido. */
export function renderWeeklyDigest(digest, format = 'html') {
  const normalized = normalizeDigestFormat(format);
  if (normalized === 'json') {
    return { format: 'json', contentType: 'application/json; charset=utf-8', body: buildWeeklyDigestJson(digest) };
  }
  if (normalized === 'texto') {
    return { format: 'texto', contentType: 'text/plain; charset=utf-8', body: buildWeeklyDigestText(digest) };
  }
  return {
    format: 'html',
    contentType: 'text/html; charset=utf-8',
    body: buildWeeklyDigestHtml(digest),
  };
}
