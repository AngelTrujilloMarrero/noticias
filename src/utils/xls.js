import { excelCell } from './articleText.js';
import { formatLongDate } from './dates.js';

export const XLS_HEADERS = [
  'Título',
  'Dirección',
  'Fuente',
  'Fecha',
  'Autor',
  'Categorías',
  'Resumen',
  'Noticia completa',
];

/** Construye la tabla del XLS con la dirección y el texto íntegro de cada noticia. */
export function buildXlsRows(articles) {
  return [
    XLS_HEADERS,
    ...articles.map((article) => [
      excelCell(article.title),
      excelCell(article.link),
      excelCell(article.feedName),
      excelCell(formatLongDate(article.published)),
      excelCell(article.author),
      excelCell((article.categories || []).join(', ')),
      excelCell(article.summary),
      excelCell(article.fullText || article.summary || ''),
    ]),
  ];
}

/** Genera los bytes de un XLS de Excel 97-2003 (BIFF8), legible sin dependencias externas. */
export async function buildXlsBytes(rows, sheetName = 'Semana') {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 60 },
    { wch: 70 },
    { wch: 26 },
    { wch: 22 },
    { wch: 20 },
    { wch: 24 },
    { wch: 60 },
    { wch: 100 },
  ];
  XLSX.utils.book_append_sheet(workbook, sheet, String(sheetName).slice(0, 31));
  return XLSX.write(workbook, { bookType: 'xls', type: 'array', compression: false });
}

export async function createXlsBlob(rows, sheetName = 'Semana') {
  const bytes = await buildXlsBytes(rows, sheetName);
  return new Blob([bytes], { type: 'application/vnd.ms-excel' });
}
