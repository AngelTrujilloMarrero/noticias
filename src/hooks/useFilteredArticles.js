import { useMemo } from 'react';
import { excludeReadArticles, filterArticles } from '../utils/filters.js';
import { ALL_VIEW } from '../utils/view.js';

/** Aplica vista, búsqueda y ocultar leídas sobre las noticias visibles. */
export function useFilteredArticles({
  articles,
  sectionArticles,
  activeSection,
  view,
  readIds,
  starredIds,
  query,
  hideRead,
  selectedId,
}) {
  return useMemo(() => {
    const base = activeSection ? sectionArticles : articles;
    const effectiveView = activeSection ? ALL_VIEW : view;
    const result = filterArticles(base, effectiveView, readIds, starredIds, query);
    if (!hideRead || view.type === 'starred') return result;
    return excludeReadArticles(
      result,
      readIds,
      result.some((article) => article.id === selectedId) ? selectedId : null,
    );
  }, [
    activeSection,
    sectionArticles,
    articles,
    view,
    readIds,
    starredIds,
    query,
    hideRead,
    selectedId,
  ]);
}
