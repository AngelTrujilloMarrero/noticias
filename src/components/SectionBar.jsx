import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Copy, Download, Link2, LoaderCircle } from 'lucide-react';

/** Cabecera de la sección semanal: rango, enlace web para IA y descarga XLS. */
export function SectionBar({
  section,
  count,
  range,
  exportState,
  loading = false,
  compact = false,
}) {
  const { status, url, filename, error, prepare } = exportState;
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);
  const webPath = section.webPath || '/api/semana';
  const fullAddress =
    typeof window !== 'undefined' ? `${window.location.origin}${webPath}` : webPath;

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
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
        <CalendarDays size={13} />
      </span>
      <span className="section-bar-title">{section.name}</span>
      <span className="section-bar-meta">
        {range} · {count} noticias{loading ? ' · cargando semana…' : ''}
      </span>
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
      {error ? <span className="section-bar-error" title={error}>{error}</span> : null}
    </div>
  );
}
