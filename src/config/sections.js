/**
 * Secciones agregadas con criterios propios sobre los artículos ya cargados
 * o sobre una agenda externa.
 * La sección semanal recoge eldia.es, Diario de Avisos y Gomera Verde de los
 * últimos 7 días, con la noticia completa, y ofrece un enlace web para que un
 * agente de IA lea todo de una vez y un XLS descargable.
 * La sección de verbenas carga la agenda JSON de La Voz de Canarias a través
 * del proxy same-origin `/eventos`, sin añadirla como un feed más.
 */
export const SECTION_ADDRESS_PARAM = 'seccion';

export const WEEKLY_SECTION = {
  type: 'section',
  kind: 'weekly',
  id: 'semana',
  name: 'Semana · eldia + Diario de Avisos + Gomera Verde',
  feedIds: ['eldia', 'diariodeavisos', 'gomeraverde'],
  days: 7,
  addressParam: SECTION_ADDRESS_PARAM,
  webPath: '/api/semana',
  xlsName: 'semana-eldia-diariodeavisos-gomeraverde.xls',
};

export const EVENTS_SECTION = {
  type: 'section',
  kind: 'events',
  id: 'eventos',
  name: 'Verbenas · La Voz de Canarias',
  addressParam: SECTION_ADDRESS_PARAM,
  endpoint: '/eventos',
  sourceUrl: 'https://lavozdecanarias.com/verbena/eventos.php',
  siteUrl: 'https://lavozdecanarias.com/verbena/',
  baseUrl: 'https://lavozdecanarias.com/verbena/',
  sourceName: 'Verbenas Canarias',
  rangeLabel: 'Agenda de Tenerife',
};

/**
 * Fuentes extendidas de la sección semanal: los RSS generales solo traen las
 * últimas noticias, así que Diario de Avisos se pagina y eldia.es se completa
 * con sus sitemaps para cubrir de verdad los siete días.
 */
export const WEEKLY_EXPANSION = {
  diariodeavisos: {
    pagedFeed: {
      url: 'https://diariodeavisos.elespanol.com/feed/?paged={page}',
      endpoint: '/feed/diariodeavisos/pagina/{page}',
      firstPage: 2,
      maxPages: 13,
    },
  },
  eldia: {
    sitemaps: [
      { url: 'https://www.eldia.es/sitemapNews.xml', withTitles: true },
      { url: 'https://www.eldia.es/sitemapMonth.xml', withTitles: false },
    ],
  },
};

export const SECTIONS = [WEEKLY_SECTION, EVENTS_SECTION];
export const SECTION_BY_ID = new Map(SECTIONS.map((section) => [section.id, section]));
