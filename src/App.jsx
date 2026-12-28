import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArticlePane } from './components/ArticlePane.jsx';
import { FeedsSidebar } from './components/FeedsSidebar.jsx';
import { NewsList } from './components/NewsList.jsx';
import { SectionBar } from './components/SectionBar.jsx';
import { Splitter } from './components/Splitter.jsx';
import { StatusBar } from './components/StatusBar.jsx';
import { TabBar } from './components/TabBar.jsx';
import { Toolbar } from './components/Toolbar.jsx';
import { MobileWorkspace } from './components/mobile/MobileWorkspace.jsx';
import { useArticleState } from './hooks/useArticleState.js';
import { useColumnWidths } from './hooks/useColumnWidths.js';
import { useFeedData } from './hooks/useFeedData.js';
import { useFilteredArticles } from './hooks/useFilteredArticles.js';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import { useMediaQuery } from './hooks/useMediaQuery.js';
import { usePersistentState } from './hooks/usePersistentState.js';
import { useSections } from './hooks/useSections.js';
import { useTheme } from './hooks/useTheme.js';
import { useUnreadTitle } from './hooks/useUnreadTitle.js';
import { useWorkspaceLayout } from './hooks/useWorkspaceLayout.js';
import { buildCategoryCounts, buildFeedCounts, countUnread } from './utils/filters.js';
import { syncViewAddress, viewFromSearch } from './utils/viewAddress.js';
import { ALL_VIEW, getViewIcon, getViewLabel, normalizeView } from './utils/view.js';

const EMPTY_LIST = [];

export default function App() {
  const { snapshot, loading, refreshing, error, refresh, stop, nextRefreshAt } = useFeedData();
  const [storedView, setView] = usePersistentState(
    'noticias:vista',
    () => viewFromSearch(window.location.search) || ALL_VIEW,
  );
  const [hideRead, setHideRead] = usePersistentState('noticias:ocultar-leidas', false);
  const { widths: columnWidths, setColumnWidth, resetColumn, resetColumns, hasCustomWidths } =
    useColumnWidths();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const { readIds, starredIds, markRead, markManyRead, toggleRead, toggleStar } = useArticleState();
  const isMobile = useMediaQuery('(max-width: 760px)');
  const [theme, toggleTheme] = useTheme();
  const mainRef = useRef(null);
  const {
    layout,
    sidebarOpen,
    toggleSidebar,
    resizeSidebar,
    resizeNewsPanel,
    resetSidebar,
    resetNewsPanel,
  } = useWorkspaceLayout(mainRef);

  const view = normalizeView(storedView);
  const feeds = snapshot?.feeds ?? EMPTY_LIST;
  const articles = snapshot?.articles ?? EMPTY_LIST;

  const feedMap = useMemo(() => new Map(feeds.map((feed) => [feed.id, feed])), [feeds]);
  const enrichedArticles = useMemo(
    () =>
      articles.map((article) => {
        const feed = feedMap.get(article.feedId);
        return {
          ...article,
          feedName: feed?.name || 'Feed',
          feedIcon: feed?.icon || '',
        };
      }),
    [articles, feedMap],
  );

  const feedCounts = useMemo(
    () => buildFeedCounts(articles, readIds),
    [articles, readIds],
  );
  const categoryCounts = useMemo(
    () => buildCategoryCounts(enrichedArticles).slice(0, 14),
    [enrichedArticles],
  );
  const {
    activeSection,
    sectionArticles,
    sectionRange,
    sectionExport: exportState,
    sectionLoading,
    sectionError,
    sectionCounts,
    refreshSection,
  } = useSections(view, enrichedArticles);
  const filtered = useFilteredArticles({
    articles: enrichedArticles,
    sectionArticles,
    activeSection,
    view,
    readIds,
    starredIds,
    query,
    hideRead,
    selectedId,
  });

  const selectedIndex = filtered.findIndex((article) => article.id === selectedId);
  const selectedArticle = selectedIndex >= 0 ? filtered[selectedIndex] : null;
  const totalUnread = countUnread(articles, readIds);
  const visibleUnread = countUnread(filtered, readIds);
  useUnreadTitle(totalUnread);
  const starredCount = articles.reduce(
    (total, article) => total + (starredIds.has(article.id) ? 1 : 0),
    0,
  );
  useEffect(() => {
    if (filtered.length === 0) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (!filtered.some((article) => article.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  useEffect(() => {
    if (view.type === 'feed' && feeds.length > 0 && !feedMap.has(view.id)) {
      setView(ALL_VIEW);
    }
  }, [view, feeds.length, feedMap, setView]);

  useEffect(() => {
    syncViewAddress(view);
  }, [view]);

  const selectView = useCallback(
    (nextView) => {
      setView(nextView);
      setQuery('');
    },
    [setView],
  );

  const goPrevious = useCallback(() => {
    if (filtered.length === 0) return;
    const index = selectedIndex <= 0 ? 0 : selectedIndex - 1;
    setSelectedId(filtered[index].id);
  }, [filtered, selectedIndex]);

  const goNext = useCallback(() => {
    if (filtered.length === 0) return;
    const index = selectedIndex < 0 ? 0 : Math.min(selectedIndex + 1, filtered.length - 1);
    setSelectedId(filtered[index].id);
  }, [filtered, selectedIndex]);

  const openLink = useCallback((link) => {
    if (link) window.open(link, '_blank', 'noopener,noreferrer');
  }, []);

  const toggleSelectedRead = useCallback(() => {
    if (selectedArticle) toggleRead(selectedArticle.id);
  }, [selectedArticle, toggleRead]);

  const markAllRead = useCallback(() => {
    if (filtered.length === 0) return;
    markManyRead(filtered.map((article) => article.id));
  }, [filtered, markManyRead]);

  const toggleSelectedStar = useCallback(() => {
    if (selectedArticle) toggleStar(selectedArticle.id);
  }, [selectedArticle, toggleStar]);

  const openSelected = useCallback(() => {
    if (selectedArticle) {
      markRead(selectedArticle.id);
      openLink(selectedArticle.link);
    }
  }, [selectedArticle, markRead, openLink]);

  const refreshAll = useCallback(() => {
    refresh();
    refreshSection();
  }, [refresh, refreshSection]);

  const clearQuery = useCallback(() => setQuery(''), []);
  useKeyboardShortcuts({
    goNext,
    goPrevious,
    toggleSelectedRead,
    toggleSelectedStar,
    refresh: refreshAll,
    clearQuery,
  });

  const viewLabel = getViewLabel(view, feedMap);
  const viewIcon = getViewIcon(view, feedMap);
  const listError = activeSection?.kind === 'events' && sectionError ? sectionError : error;

  if (isMobile) {
    return (
      <MobileWorkspace
        view={view}
        viewLabel={viewLabel}
        viewIcon={viewIcon}
        feeds={feeds}
        feedCounts={feedCounts}
        categories={categoryCounts}
        totalCount={articles.length}
        totalUnread={totalUnread}
        starredCount={starredCount}
        sectionCounts={sectionCounts}
        articles={filtered}
        visibleUnread={visibleUnread}
        selectedArticle={selectedArticle}
        selectedIndex={selectedIndex}
        readIds={readIds}
        starredIds={starredIds}
        loading={loading}
        refreshing={refreshing}
        error={listError}
        query={query}
        updatedAt={snapshot?.updatedAt}
        nextRefreshAt={nextRefreshAt}
        hideRead={hideRead}
        onToggleHideRead={() => setHideRead((previous) => !previous)}
        onSelectView={selectView}
        onQueryChange={setQuery}
        onRefresh={refreshAll}
        onSelect={setSelectedId}
        onMarkRead={markRead}
        onMarkAllRead={markAllRead}
        onToggleRead={toggleRead}
        onToggleStar={toggleStar}
        onOpen={openLink}
        onRetry={refreshAll}
        onPrev={goPrevious}
        onNext={goNext}
        section={activeSection}
        sectionRange={sectionRange}
        sectionExport={exportState}
        sectionLoading={sectionLoading}
        sectionError={sectionError}
      />
    );
  }

  return (
    <div className="app" data-theme={theme}>
      <TabBar
        label={viewLabel}
        iconSrc={viewIcon.iconSrc}
        icon={viewIcon.icon}
        showClose={view.type !== 'all'}
        onClose={() => selectView(ALL_VIEW)}
      />

      <Toolbar
        query={query}
        onQueryChange={setQuery}
        onRefresh={refreshAll}
        onStop={stop}
        refreshing={refreshing}
        loading={loading}
        canPrev={selectedIndex > 0}
        canNext={selectedIndex >= 0 && selectedIndex < filtered.length - 1}
        onPrev={goPrevious}
        onNext={goNext}
        hasSelection={Boolean(selectedArticle)}
        isStarred={selectedArticle ? starredIds.has(selectedArticle.id) : false}
        isRead={selectedArticle ? readIds.has(selectedArticle.id) : false}
        hideRead={hideRead}
        onToggleHideRead={() => setHideRead((previous) => !previous)}
        onToggleStar={toggleSelectedStar}
        onToggleRead={toggleSelectedRead}
        onMarkAllRead={markAllRead}
        canMarkAllRead={visibleUnread > 0}
        onOpenOriginal={openSelected}
        onHome={() => selectView(ALL_VIEW)}
        onResetColumns={resetColumns}
        canResetColumns={hasCustomWidths}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <div
        className={`workspace ${sidebarOpen ? '' : 'workspace--without-sidebar'}`.trim()}
        style={{ '--sidebar-width': `${layout.sidebarWidth}px` }}
      >
        {sidebarOpen ? (
          <>
            <FeedsSidebar
              feeds={feeds}
              feedCounts={feedCounts}
              view={view}
              onSelectView={selectView}
              onCollapse={toggleSidebar}
              categories={categoryCounts}
              totalCount={articles.length}
              totalUnread={totalUnread}
              starredCount={starredCount}
              sectionCounts={sectionCounts}
              loading={loading}
            />
            <Splitter
              orientation="vertical"
              onDrag={resizeSidebar}
              onReset={resetSidebar}
            />
          </>
        ) : null}

        <main className="main" ref={mainRef}>
          <div className="news-slot" style={{ height: `${layout.listRatio * 100}%` }}>
            {activeSection ? (
              <SectionBar
                section={activeSection}
                count={filtered.length}
                range={sectionRange}
                exportState={exportState}
                loading={sectionLoading}
                error={sectionError}
              />
            ) : null}
            <NewsList
              articles={filtered}
              selectedId={selectedId}
              readIds={readIds}
              starredIds={starredIds}
              loading={loading}
              error={listError}
              hasQuery={Boolean(query.trim())}
              columnWidths={columnWidths}
              showLink={Boolean(activeSection)}
              onColumnResize={setColumnWidth}
              onColumnReset={resetColumn}
              onSelect={setSelectedId}
              onMarkRead={markRead}
              onToggleRead={toggleRead}
              onToggleStar={toggleStar}
              onRetry={refreshAll}
            />
          </div>
          <Splitter
            orientation="horizontal"
            onDrag={resizeNewsPanel}
            onReset={resetNewsPanel}
          />
          <ArticlePane
            article={selectedArticle}
            loading={loading}
            theme={theme}
            onPrev={goPrevious}
            onNext={goNext}
          />
        </main>
      </div>

      <StatusBar
        updatedAt={snapshot?.updatedAt}
        visibleCount={filtered.length}
        unreadCount={countUnread(filtered, readIds)}
        error={error}
        nextRefreshAt={nextRefreshAt}
        refreshing={refreshing}
      />
    </div>
  );
}
