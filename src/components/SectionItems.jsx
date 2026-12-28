import { CalendarDays, Music2 } from 'lucide-react';
import { SidebarItem } from './SidebarItem.jsx';
import { SECTIONS } from '../config/sections.js';
import { isViewActive } from '../utils/filters.js';

/** Entradas de las secciones en la barra lateral y en el cajón móvil. */
export function SectionItems({ view, counts = {}, onSelectView }) {
  return SECTIONS.map((section) => {
    const Icon = section.kind === 'events' ? Music2 : CalendarDays;
    return (
      <SidebarItem
        key={section.id}
        icon={Icon}
        label={section.name}
        count={counts[section.id] || 0}
        active={isViewActive(view, 'section', section.id)}
        onClick={() => onSelectView({ type: 'section', id: section.id })}
      />
    );
  });
}
