import { useCallback, useEffect, useRef, useState } from 'react';
import { prepareExportArticles } from '../services/weeklyExport.js';
import { buildXlsRows, createXlsBlob } from '../utils/xls.js';

/** Prepara bajo demanda el enlace de descarga del XLS de la sección activa. */
export function useWeeklyExport(articles, filename) {
  const [status, setStatus] = useState('idle');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const activeRef = useRef(0);
  const urlRef = useRef('');
  const articlesKey = articles.map((article) => article.id).join('|');

  const revoke = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = '';
  }, []);

  useEffect(() => {
    activeRef.current += 1;
    setStatus('idle');
    setUrl('');
    setError('');
    revoke();
  }, [articlesKey, filename, revoke]);

  useEffect(() => () => { revoke(); }, [revoke]);

  const prepare = useCallback(async () => {
    const requestId = activeRef.current;
    setStatus('loading');
    setError('');

    try {
      const fullArticles = await prepareExportArticles(articles);
      if (activeRef.current !== requestId) return;
      const blob = await createXlsBlob(buildXlsRows(fullArticles), 'Semana');
      if (activeRef.current !== requestId) return;
      revoke();
      const nextUrl = URL.createObjectURL(blob);
      urlRef.current = nextUrl;
      setUrl(nextUrl);
      setStatus('ready');
      return nextUrl;
    } catch (caught) {
      if (activeRef.current !== requestId) return;
      setError(caught?.message || 'No se pudo generar el XLS');
      setStatus('error');
      return '';
    }
  }, [articles, revoke]);

  return { status, url, error, filename, prepare };
}
