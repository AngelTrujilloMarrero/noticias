import { proxyArticle } from './lib/articleProxy.js';
import { isEventsRequest, proxyEvents } from './lib/eventsProxy.js';
import { fetchFeedXml, resolveFeedRequest } from './lib/feedProxy.js';
import { isWeeklyDigestRequest, serveWeeklyDigest } from './lib/weeklyDigest.js';

async function articleMiddleware(req, res, next) {
  const url = new URL(req.originalUrl || req.url || '/', 'http://localhost');
  if (isWeeklyDigestRequest(url.pathname)) {
    await serveWeeklyDigest(req, res);
    return;
  }
  if (isEventsRequest(url.pathname)) {
    await proxyEvents(req, res);
    return;
  }
  if (await proxyArticle(req, res)) return;
  next();
}

async function feedMiddleware(req, res, next) {
  const url = new URL(req.originalUrl || req.url || '/', 'http://localhost');
  const request = resolveFeedRequest(url.pathname);
  if (!request) {
    next();
    return;
  }

  if (!request.feed) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Feed no encontrado' }));
    return;
  }

  try {
    const xml = await fetchFeedXml(request.feed, {
      index: request.index,
      urls: request.urls,
    });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(xml);
  } catch (error) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: error?.message || 'No se pudo descargar el feed' }));
  }
}

/** Proxy same-origin de `/feed/<id>` durante `vite` y `vite preview`. */
export function feedProxyPlugin() {
  return {
    name: 'noticias-feed-proxy',
    configureServer(server) {
      server.middlewares.use(articleMiddleware);
      server.middlewares.use(feedMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(articleMiddleware);
      server.middlewares.use(feedMiddleware);
    },
  };
}
