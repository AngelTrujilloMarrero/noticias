import { useCallback } from 'react';
import { usePersistentState } from './usePersistentState.js';
import { DEFAULT_LAYOUT } from '../utils/view.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Estado persistente de la disposición, los divisores y la barra lateral. */
export function useWorkspaceLayout(mainRef) {
  const [layout, setLayout] = usePersistentState('noticias:disposicion', DEFAULT_LAYOUT);

  const toggleSidebar = useCallback(() => {
    setLayout((previous) => ({ ...previous, sidebarOpen: !previous.sidebarOpen }));
  }, [setLayout]);

  const resizeSidebar = useCallback(
    (delta) => {
      setLayout((previous) => ({
        ...previous,
        sidebarWidth: clamp(previous.sidebarWidth + delta, 230, 620),
      }));
    },
    [setLayout],
  );

  const resizeNewsPanel = useCallback(
    (delta) => {
      const height = mainRef.current?.clientHeight || 1;
      setLayout((previous) => ({
        ...previous,
        listRatio: clamp(previous.listRatio + delta / height, 0.2, 0.82),
      }));
    },
    [mainRef, setLayout],
  );

  const resetSidebar = useCallback(
    () =>
      setLayout((previous) => ({
        ...previous,
        sidebarWidth: DEFAULT_LAYOUT.sidebarWidth,
      })),
    [setLayout],
  );

  const resetNewsPanel = useCallback(
    () =>
      setLayout((previous) => ({
        ...previous,
        listRatio: DEFAULT_LAYOUT.listRatio,
      })),
    [setLayout],
  );

  return {
    layout,
    sidebarOpen: layout.sidebarOpen !== false,
    toggleSidebar,
    resizeSidebar,
    resizeNewsPanel,
    resetSidebar,
    resetNewsPanel,
  };
}
