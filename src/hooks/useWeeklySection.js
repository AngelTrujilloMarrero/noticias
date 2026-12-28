import { useEffect, useMemo, useState } from 'react';
import { WEEKLY_SECTION } from '../config/sections.js';
import { fetchWeeklyList } from '../services/weeklyList.js';
import {
  formatDaysRange,
  getSection,
  mergeSectionArticles,
  selectSectionArticles,
} from '../utils/weeklySection.js';
import { useWeeklyExport } from './useWeeklyExport.js';

const EMPTY_LIST = [];

/** Estado derivado de la sección semanal: artículos, rango y exportación XLS. */
export function useWeeklySection(view, articles) {
  const selected = getSection(view);
  const activeSection = selected?.kind === 'weekly' ? selected : null;
  const sectionId = activeSection?.id || '';
  const localArticles = useMemo(
    () => selectSectionArticles(articles, WEEKLY_SECTION),
    [articles],
  );
  const [remoteArticles, setRemoteArticles] = useState(EMPTY_LIST);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!sectionId) {
      setRemoteArticles(EMPTY_LIST);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    fetchWeeklyList()
      .then((list) => {
        if (!cancelled) setRemoteArticles(list);
      })
      .catch(() => {
        if (!cancelled) setRemoteArticles(EMPTY_LIST);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sectionId]);

  const sectionArticles = useMemo(
    () => mergeSectionArticles(localArticles, remoteArticles),
    [localArticles, remoteArticles],
  );
  const sectionRange = activeSection ? formatDaysRange(activeSection.days) : '';
  const exportState = useWeeklyExport(
    activeSection ? sectionArticles : EMPTY_LIST,
    activeSection?.xlsName || 'seccion.xls',
  );

  return {
    activeSection,
    sectionArticles,
    sectionRange,
    sectionExport: exportState,
    sectionLoading: loading,
  };
}
