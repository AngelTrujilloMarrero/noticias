import { CalendarDays, Inbox, Music2, Newspaper, Star, Tag } from 'lucide-react';
import { SECTION_BY_ID } from '../config/sections.js';

export const ALL_VIEW = { type: 'all' };
export const DEFAULT_LAYOUT = { sidebarOpen: true, sidebarWidth: 449, listRatio: 0.62 };

const VIEW_TYPES = new Set(['all', 'unread', 'starred', 'feed', 'category', 'section']);

export function normalizeView(value) {
  if (!value || !VIEW_TYPES.has(value.type)) return ALL_VIEW;
  if (value.type === 'section') {
    return SECTION_BY_ID.has(value.id) ? { type: 'section', id: value.id } : ALL_VIEW;
  }
  return value;
}

export function getViewLabel(view, feedMap) {
  if (view.type === 'feed') return feedMap.get(view.id)?.name || 'Feed';
  if (view.type === 'section') return SECTION_BY_ID.get(view.id)?.name || 'Sección';
  if (view.type === 'unread') return 'Sin leer';
  if (view.type === 'starred') return 'Destacados';
  if (view.type === 'category') return view.name;
  return 'Todas las noticias';
}

export function getViewIcon(view, feedMap) {
  if (view.type === 'feed') return { iconSrc: feedMap.get(view.id)?.icon };
  if (view.type === 'section') {
    const section = SECTION_BY_ID.get(view.id);
    return { icon: section?.kind === 'events' ? Music2 : CalendarDays };
  }
  if (view.type === 'unread') return { icon: Inbox };
  if (view.type === 'starred') return { icon: Star };
  if (view.type === 'category') return { icon: Tag };
  return { icon: Newspaper };
}
