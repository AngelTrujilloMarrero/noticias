import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  Link2,
  LoaderCircle,
  Music2,
} from 'lucide-react';

/** Cabecera de sección: rango, enlace web/XLS semanal o enlace a la agenda. */
export function SectionBar({
  section,
  count,
  range,
  exportState = null,
  loading = false,
  error: sectionError = '',
  compact = false,
}) {
  const { status = 'idle', url = '', filename = '', error = '', prepare } = exportState || {};
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);
  const isEvents = section.kind === 'events';
  const webPath = section.webPath || '';
  const sourceUrl = section.siteUrl || '';
  const fullAddress =
    webPath && typeof window !== 'undefined' ? `${window.location.origin}${webPath}` : webPath;
  const noun = isEvents ? 'eventos' : 'noticias';
  const loadingLabel = isEvents ? 'cargando agenda…' : 'cargando semana…';
  const displayError = sectionError || error;

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    if (!fullAddress) return;
    try {
      await navigator.clipboard.writeText(fullAddress);
    } catch {
      window.prompt('Copia el enlace web semanal:', fullAddress);
      return;
    }
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const handlePrepare = async () => {
    if (!prepare) return;
    const nextUrl = await prepare();
    if (!nextUrl) return;
    const link = document.createElement('a');
    link.href = nextUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div
      className={`section-bar ${compact ? 'section-bar--compact' : ''}`.trim()}
      role="region"
      aria-label={section.name}
    >
      <span className="section-bar-icon" aria-hidden="true">
        {isEvents ? <Music2 size={13} /> : <CalendarDays size={13} />}
      </span>
      <span className="section-bar-title">{section.name}</span>
      <span className="section-bar-meta">
        {range ? `${range} · ` : ''}
        {count} {noun}
        {loading ? ` · ${loadingLabel}` : ''}
      </span>

      {isEvents && sourceUrl ? (
        <a
          className="section-bar-address"
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Abrir la agenda original: ${sourceUrl}`}
        >
          <Link2 size={12} aria-hidden="true" />
          <span>{sourceUrl}</span>
        </a>
      ) : null}

      {!isEvents && webPath ? (
        <>
          <a
            className="section-bar-address"
            href={webPath}
            target="_blank"
            rel="noopener noreferrer"
            title={`Abrir el enlace web semanal: ${fullAddress}`}
          >
            <Link2 size={12} aria-hidden="true" />
            <span>{fullAddress}</span>
          </a>

          <div className="section-bar-actions">
            <button
              type="button"
              className="section-bar-action"
              onClick={handleCopy}
              title={`Copiar enlace web: ${fullAddress}`}
            >
              {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
            {status === 'ready' && url ? (
              <a className="section-bar-action" href={url} download={filename}>
                <Download size={12} aria-hidden="true" />
                <span>Descargar XLS</span>
              </a>
            ) : (
              <button
                type="button"
                className="section-bar-action"
                onClick={handlePrepare}
                disabled={status === 'loading' || count === 0 || loading}
                title="Genera un XLS con la dirección y el texto completo de cada noticia"
              >
                {status === 'loading' ? (
                  <LoaderCircle size={12} className="spin" aria-hidden="true" />
                ) : (
                  <Download size={12} aria-hidden="true" />
                )}
                <span>{status === 'loading' ? 'Preparando XLS…' : 'XLS'}</span>
              </button>
            )}
          </div>
        </>
      ) : null}
      {displayError ? (
        <span className="section-bar-error" title={displayError}>
          {displayError}
        </span>
      ) : null}
    </div>
  );
}
