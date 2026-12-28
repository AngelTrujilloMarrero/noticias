import { EVENTS_SECTION } from '../config/sections.js';
import { parseEventsResponse } from '../utils/events.js';

const EVENTS_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 15_000;

let cache = { at: 0, articles: [] };
let inflight = null;

async function downloadEvents() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const separator = EVENTS_SECTION.endpoint.includes('?') ? '&' : '?';

  try {
    const response = await fetch(
      `${EVENTS_SECTION.endpoint}${separator}t=${Date.now()}`,
      {
        signal: controller.signal,
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      },
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }
    const data = await response.json();
    return parseEventsResponse(data);
  } finally {
    clearTimeout(timer);
  }
}

/** Descarga la agenda de verbenas a través del proxy same-origin `/eventos`. */
export async function fetchEventsList({ force = false } = {}) {
  if (
    !force &&
    cache.articles.length > 0 &&
    Date.now() - cache.at < EVENTS_TTL_MS
  ) {
    return cache.articles;
  }
  if (inflight) return inflight;

  inflight = downloadEvents()
    .then((articles) => {
      cache = { at: Date.now(), articles };
      return articles;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export const __testing = { EVENTS_TTL_MS, FETCH_TIMEOUT_MS };
