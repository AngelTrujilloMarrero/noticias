import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchEventsList } from '../services/eventsList.js';

const EMPTY_LIST = [];

/** Carga la agenda de verbenas para la sección y mantiene su contador. */
export function useEventsSection(active = false) {
  const [events, setEvents] = useState(EMPTY_LIST);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestRef = useRef(0);
  const startedRef = useRef(false);

  const load = useCallback(async ({ force = false } = {}) => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError('');

    try {
      const list = await fetchEventsList({ force });
      if (requestRef.current !== requestId) return;
      setEvents(list);
    } catch (caught) {
      if (requestRef.current !== requestId) return;
      setError(caught?.message || 'No se pudieron cargar los eventos');
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (active || !startedRef.current) {
      startedRef.current = true;
      load();
    }
  }, [active, load]);

  const refresh = useCallback(() => load({ force: true }), [load]);

  return { events, loading, error, refresh };
}
