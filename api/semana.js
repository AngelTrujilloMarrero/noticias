/** Enlace web con todas las noticias completas de la última semana. */
export default async function handler(req, res) {
  try {
    const { serveWeeklyDigest } = await import('../server/lib/weeklyDigest.js');
    await serveWeeklyDigest(req, res);
  } catch (error) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: error?.message || String(error),
        code: error?.code || '',
        stack: String(error?.stack || '').split('\n').slice(0, 5),
      }),
    );
  }
}
