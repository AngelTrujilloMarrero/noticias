import sanitizeHtml from 'sanitize-html';

const EXCEL_MAX_CELL = 32767;

function stripControlChars(value) {
  return Array.from(String(value ?? ''))
    .filter((character) => {
      const code = character.charCodeAt(0);
      if (code === 9 || code === 10 || code === 13) return true;
      return code >= 32 && code !== 127;
    })
    .join('');
}

/** Convierte HTML saneado en texto legible, conservando saltos de párrafo. */
export function htmlToPlainText(html) {
  const withBreaks = String(html || '')
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|figcaption|section|article)>/gi, '\n');

  return stripControlChars(
    sanitizeHtml(withBreaks, { allowedTags: [], allowedAttributes: {} }).replace(/\r/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

/** Recorta un valor a lo que Excel admite en una celda y elimina caracteres ilegales. */
export function excelCell(value, maxLength = EXCEL_MAX_CELL) {
  const clean = stripControlChars(value).trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength - 1)}…` : clean;
}
