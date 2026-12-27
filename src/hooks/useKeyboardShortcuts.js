import { useEffect } from 'react';
import { isTypingTarget, navigationDirection } from '../utils/keyboard.js';

/** Atajos de teclado de la tabla: navegación, leída, destacada, refrescar y Escape. */
export function useKeyboardShortcuts({
  goNext,
  goPrevious,
  toggleSelectedRead,
  toggleSelectedStar,
  refresh,
  clearQuery,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      const direction = navigationDirection(event);
      if (direction) {
        event.preventDefault();
        if (direction === 'next') goNext();
        else goPrevious();
        return;
      }

      const target = event.target;
      const isTyping = isTypingTarget(target);
      if (isTyping || event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === 'Escape') {
        clearQuery();
      } else if (event.key.toLowerCase() === 'm') {
        toggleSelectedRead();
      } else if (event.key.toLowerCase() === 's') {
        toggleSelectedStar();
      } else if (event.key.toLowerCase() === 'r') {
        refresh();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrevious, toggleSelectedRead, toggleSelectedStar, refresh, clearQuery]);
}
