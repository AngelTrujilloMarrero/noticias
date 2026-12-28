import { useCallback, useMemo } from 'react';
import { EVENTS_SECTION, WEEKLY_SECTION } from '../config/sections.js';
import { getSection } from '../utils/weeklySection.js';
import { useEventsSection } from './useEventsSection.js';
import { useWeeklySection } from './useWeeklySection.js';

/**
 * Reúne el estado de la sección activa (semana o agenda de verbenas) y los
 * contadores que muestra la barra lateral.
 */
export function useSections(view, articles) {
  const activeSection = useMemo(() => getSection(view), [view]);
  const isEvents = activeSection?.kind === 'events';
  const weekly = useWeeklySection(view, articles);
  const events = useEventsSection(isEvents);
  const { refresh: refreshEvents } = events;

  const sectionCounts = useMemo(
    () => ({
      [WEEKLY_SECTION.id]: weekly.sectionArticles.length,
      [EVENTS_SECTION.id]: events.events.length,
    }),
    [weekly.sectionArticles.length, events.events.length],
  );

  const refreshSection = useCallback(() => {
    if (isEvents) refreshEvents();
  }, [isEvents, refreshEvents]);

  return {
    activeSection,
    sectionArticles: isEvents ? events.events : weekly.sectionArticles,
    sectionRange: isEvents ? EVENTS_SECTION.rangeLabel : weekly.sectionRange,
    sectionExport: isEvents ? null : weekly.sectionExport,
    sectionLoading: isEvents ? events.loading : weekly.sectionLoading,
    sectionError: isEvents ? events.error : '',
    sectionCounts,
    refreshSection,
  };
}
