/** Proxy same-origin de la agenda de verbenas en Vercel. */
export default async function handler(req, res) {
  try {
    const { proxyEvents } = await import('../server/lib/eventsProxy.js');
    await proxyEvents(req, res);
  } catch (error) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: error?.message || 'No se pudieron cargar los eventos' }));
  }
}
