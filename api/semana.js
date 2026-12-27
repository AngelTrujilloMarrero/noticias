import { serveWeeklyDigest } from '../server/lib/weeklyDigest.js';

/** Enlace web con todas las noticias completas de la última semana. */
export default async function handler(req, res) {
  await serveWeeklyDigest(req, res);
}
