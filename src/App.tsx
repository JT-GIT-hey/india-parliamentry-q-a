import { useEffect, useMemo, useState } from 'react';
import type { AppView, HouseType, QuestionRecord, SearchFilters, SiteConfig } from './types/parliament';
import { INITIAL_QUESTIONS, MP_DIRECTORY, MINISTRY_GROUPS, SCHEME_GROUPS } from './data/questions';
import { STATE_ARCHIVE_DATA } from './data/states';
import {
  exportQuestionsCsv,
  filterAndScoreQuestions,
  hasActiveCriteria,
} from './utils/searchEngine';
import { Masthead } from './components/Masthead';
import { FilterBar } from './components/FilterBar';
import { SummaryCharts } from './components/SummaryCharts';
import { QuestionCard } from './components/QuestionCard';
import { DiscoveryHome } from './components/DiscoveryHome';
import { MapView } from './components/MapView';
import { TrendsView } from './components/TrendsView';
import { CustomizeModal } from './components/CustomizeModal';
import { Footer } from './components/Footer';

const STORAGE_CONFIG_KEY = 'pqr_site_config_v1';
const STORAGE_QUESTIONS_KEY = 'pqr_custom_questions_v1';

const DEFAULT_CONFIG: SiteConfig = {
  siteTitle: 'Parliament Questions Repository',
  siteSubtitle:
    'Every question put to the government in the Lok Sabha and the Rajya Sabha, with the minister’s answer.',
  maintainerName: 'Your Archive Team',
  githubUrl: 'https://github.com/your-username/parliament-questions',
  aboutSummary: '',
  enableRajyaSabha: true,
};

const DEFAULT_FILTERS: SearchFilters = {
  house: 'lok_sabha',
  query: '',
  fullText: false,
  ministry: 'all',
  scheme: 'all',
  term: 'all',
  year: 'all',
  type: 'all',
  party: 'all',
  mp: '',
  state: '',
  sort: 'best',
};

function readStateFromHash(): { view: AppView; filters: Partial<SearchFilters> } {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return { view: 'questions', filters: {} };
  const params = new URLSearchParams(hash);
  const viewParam = params.get('view');
  const view: AppView =
    viewParam === 'map' || viewParam === 'trends' ? viewParam : 'questions';

  const partial: Partial<SearchFilters> = {};
  const house = params.get('house');
  if (house === 'lok_sabha' || house === 'rajya_sabha') partial.house = house;
  if (params.get('q')) partial.query = params.get('q') || '';
  if (params.get('full') === '1') partial.fullText = true;
  if (params.get('ministry')) partial.ministry = params.get('ministry') || 'all';
  if (params.get('scheme')) partial.scheme = params.get('scheme') || 'all';
  if (params.get('term')) partial.term = params.get('term') || 'all';
  if (params.get('year')) partial.year = params.get('year') || 'all';
  if (params.get('type')) partial.type = params.get('type') || 'all';
  if (params.get('party')) partial.party = params.get('party') || 'all';
  if (params.get('mp')) partial.mp = params.get('mp') || '';
  if (params.get('state')) partial.state = params.get('state') || '';

  return { view, filters: partial };
}

export default function App() {
  const initialHash = useMemo(() => readStateFromHash(), []);
  const [activeView, setActiveView] = useState<AppView>(initialHash.view);
  const [filters, setFilters] = useState<SearchFilters>({
    ...DEFAULT_FILTERS,
    ...initialHash.filters,
  });
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [config, setConfig] = useState<SiteConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      return saved ? { ...DEFAULT_CONFIG, ...JSON.parse(saved) } : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const [customQuestions, setCustomQuestions] = useState<QuestionRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_QUESTIONS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const allQuestions = useMemo(
    () => [...customQuestions, ...INITIAL_QUESTIONS],
    [customQuestions]
  );

  // Sync URL hash for shareable links
  useEffect(() => {
    const params = new URLSearchParams();
    if (activeView !== 'questions') params.set('view', activeView);
    if (filters.house !== 'lok_sabha') params.set('house', filters.house);
    if (filters.query.trim()) params.set('q', filters.query.trim());
    if (filters.fullText) params.set('full', '1');
    if (filters.ministry !== 'all') params.set('ministry', filters.ministry);
    if (filters.scheme !== 'all') params.set('scheme', filters.scheme);
    if (filters.term !== 'all') params.set('term', filters.term);
    if (filters.year !== 'all') params.set('year', filters.year);
    if (filters.type !== 'all') params.set('type', filters.type);
    if (filters.party !== 'all') params.set('party', filters.party);
    if (filters.mp.trim()) params.set('mp', filters.mp.trim());
    if (filters.state.trim()) params.set('state', filters.state.trim());

    const nextHash = params.toString();
    const target = nextHash ? `#${nextHash}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', target);
  }, [activeView, filters]);

  useEffect(() => {
    document.title =
      activeView === 'map'
        ? `Where the questions come from · ${config.siteTitle}`
        : activeView === 'trends'
        ? `How the questions changed · ${config.siteTitle}`
        : config.siteTitle;
  }, [activeView, config.siteTitle]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const houseQuestions = useMemo(
    () => allQuestions.filter((q) => q.house === filters.house),
    [allQuestions, filters.house]
  );

  const ministryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of houseQuestions) {
      counts[q.ministry] = (counts[q.ministry] || 0) + 1;
    }
    return counts;
  }, [houseQuestions]);

  const schemeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of houseQuestions) {
      for (const s of q.schemes) {
        counts[s] = (counts[s] || 0) + 1;
      }
    }
    return counts;
  }, [houseQuestions]);

  const ministryOptions = useMemo(() => {
    const known = new Set<string>(MINISTRY_GROUPS.flatMap((g) => g.ministries));
    Object.keys(ministryCounts).forEach((m) => known.add(m));
    return Array.from(known)
      .map((name) => ({ name, count: ministryCounts[name] || 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [ministryCounts]);

  const schemeOptions = useMemo(() => {
    const known = new Set<string>(SCHEME_GROUPS.flatMap((g) => g.schemes));
    Object.keys(schemeCounts).forEach((s) => known.add(s));
    return Array.from(known)
      .map((name) => ({ name, count: schemeCounts[name] || 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [schemeCounts]);

  const yearOptions = useMemo(() => {
    const set = new Set<number>(houseQuestions.map((q) => q.year));
    for (let y = 2014; y <= 2026; y++) set.add(y);
    return Array.from(set).sort((a, b) => b - a);
  }, [houseQuestions]);

  const partyOptions = useMemo(() => {
    const set = new Set<string>();
    for (const q of houseQuestions) {
      if (q.leadParty) set.add(q.leadParty);
      q.askers.forEach((a) => {
        if (a.party) set.add(a.party);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [houseQuestions]);

  const statesList = useMemo(
    () => STATE_ARCHIVE_DATA.map((s) => s.name).sort((a, b) => a.localeCompare(b)),
    []
  );

  const isActiveSearch = hasActiveCriteria(filters);

  const { items: searchResults, aggregations, highlightTokens } = useMemo(() => {
    if (!isActiveSearch) {
      return {
        items: [] as QuestionRecord[],
        aggregations: { total: 0, byYear: [], byParty: [], topAskers: [] },
        highlightTokens: [] as string[],
      };
    }
    return filterAndScoreQuestions(allQuestions, filters);
  }, [allQuestions, filters, isActiveSearch]);

  const updateFilter = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleChangeHouse = (house: HouseType) => {
    setFilters((prev) => ({
      ...prev,
      house,
      term: 'all',
      ministry: 'all',
      party: 'all',
    }));
  };

  const handleReset = () => {
    setFilters((prev) => ({ ...DEFAULT_FILTERS, house: prev.house }));
    setExpandedIds({});
  };

  const handleDownloadCsv = () => {
    const csv = exportQuestionsCsv(searchResults);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parliament-questions-${filters.house}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 1800);
  };

  const handleSaveConfig = (next: SiteConfig) => {
    setConfig(next);
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  };

  const handleAddQuestion = (q: QuestionRecord) => {
    setCustomQuestions((prev) => {
      const next = [q, ...prev];
      try {
        localStorage.setItem(STORAGE_QUESTIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleImportQuestions = (qs: QuestionRecord[]) => {
    setCustomQuestions((prev) => {
      const next = [...qs, ...prev];
      try {
        localStorage.setItem(STORAGE_QUESTIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleResetCustomizations = () => {
    setConfig(DEFAULT_CONFIG);
    setCustomQuestions([]);
    try {
      localStorage.removeItem(STORAGE_CONFIG_KEY);
      localStorage.removeItem(STORAGE_QUESTIONS_KEY);
    } catch {
      // ignore
    }
  };

  const customCountLs = customQuestions.filter((q) => q.house === 'lok_sabha').length;
  const customCountRs = customQuestions.filter((q) => q.house === 'rajya_sabha').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F0] text-[#1D1D1B]">
      <Masthead
        config={config}
        activeView={activeView}
        house={filters.house}
        searchQuery={filters.query}
        fullText={filters.fullText}
        customCountLs={customCountLs}
        customCountRs={customCountRs}
        mps={MP_DIRECTORY}
        onNavigateView={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0 });
        }}
        onChangeHouse={handleChangeHouse}
        onChangeSearchQuery={(q) => updateFilter('query', q)}
        onSubmitSearch={(q) => {
          if (q !== undefined) updateFilter('query', q);
          setActiveView('questions');
        }}
        onToggleFullText={(checked) => updateFilter('fullText', checked)}
        onSelectMp={(mpName) => {
          setFilters((prev) => ({ ...prev, mp: mpName }));
          setActiveView('questions');
        }}
        onOpenCustomize={() => setCustomizeOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'questions' && (
          <>
            <FilterBar
              filters={filters}
              isActiveSearch={isActiveSearch}
              totalResults={searchResults.length}
              shownCount={searchResults.length}
              ministries={ministryOptions}
              schemes={schemeOptions}
              years={yearOptions}
              parties={partyOptions}
              copyFeedback={copyFeedback}
              onUpdateFilter={updateFilter}
              onReset={handleReset}
              onDownloadCsv={handleDownloadCsv}
              onCopyLink={handleCopyLink}
            />

            {!isActiveSearch ? (
              <DiscoveryHome
                house={filters.house}
                mps={MP_DIRECTORY}
                ministryCounts={ministryCounts}
                schemeCounts={schemeCounts}
                statesList={statesList}
                onSelectMp={(mp) => {
                  updateFilter('mp', mp);
                  window.scrollTo({ top: 480, behavior: 'smooth' });
                }}
                onSelectMinistry={(ministry) => {
                  updateFilter('ministry', ministry);
                  window.scrollTo({ top: 480, behavior: 'smooth' });
                }}
                onSelectScheme={(scheme) => {
                  updateFilter('scheme', scheme);
                  window.scrollTo({ top: 480, behavior: 'smooth' });
                }}
                onSelectState={(st) => {
                  updateFilter('state', st);
                  window.scrollTo({ top: 480, behavior: 'smooth' });
                }}
              />
            ) : (
              <>
                <SummaryCharts
                  aggregations={aggregations}
                  onSelectMp={(mp) => updateFilter('mp', mp)}
                  onSelectParty={(party) => updateFilter('party', party)}
                  onSelectYear={(year) => updateFilter('year', String(year))}
                />

                <section
                  id="results"
                  aria-label="Questions"
                  className="max-w-[920px] mx-auto px-5 pb-8"
                >
                  {searchResults.length === 0 ? (
                    <div className="py-12 border-b border-[#D8D3C6]">
                      <h2 className="font-serif-editorial text-[22px] font-bold text-[#1D1D1B]">
                        No matching questions in this view
                      </h2>
                      <p className="mt-2 text-[14.5px] text-[#5C5B55] max-w-[60ch]">
                        Try toggling{' '}
                        <button
                          type="button"
                          onClick={() => updateFilter('fullText', !filters.fullText)}
                          className="text-[#1D4B34] underline cursor-pointer"
                        >
                          {filters.fullText
                            ? 'off full-text filtering'
                            : 'on full question and answer text search'}
                        </button>
                        , switching between Lok Sabha and Rajya Sabha, or{' '}
                        <button
                          type="button"
                          onClick={handleReset}
                          className="text-[#1D4B34] underline cursor-pointer"
                        >
                          resetting all filters
                        </button>
                        .
                      </p>
                    </div>
                  ) : (
                    searchResults.map((question) => (
                      <QuestionCard
                        key={question.id}
                        question={question}
                        highlightTokens={highlightTokens}
                        expanded={Boolean(expandedIds[question.id])}
                        onToggleExpand={(id) =>
                          setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
                        }
                        onSelectMp={(mp) => updateFilter('mp', mp)}
                        onSelectScheme={(scheme) => updateFilter('scheme', scheme)}
                      />
                    ))
                  )}
                </section>
              </>
            )}
          </>
        )}

        {activeView === 'map' && (
          <MapView
            states={STATE_ARCHIVE_DATA}
            onFilterByState={(stateName) => {
              setFilters({ ...DEFAULT_FILTERS, house: 'lok_sabha', state: stateName });
              setActiveView('questions');
              window.scrollTo({ top: 0 });
            }}
            onFilterByStateAndMinistry={(stateName, ministry) => {
              setFilters({
                ...DEFAULT_FILTERS,
                house: 'lok_sabha',
                state: stateName,
                ministry,
              });
              setActiveView('questions');
              window.scrollTo({ top: 0 });
            }}
            onSelectMp={(mpName) => {
              setFilters({ ...DEFAULT_FILTERS, house: 'lok_sabha', mp: mpName });
              setActiveView('questions');
              window.scrollTo({ top: 0 });
            }}
          />
        )}

        {activeView === 'trends' && (
          <TrendsView
            states={STATE_ARCHIVE_DATA}
            onFilterByMinistryAndState={(ministry, stateName) => {
              setFilters({
                ...DEFAULT_FILTERS,
                house: 'lok_sabha',
                ministry,
                state: stateName || '',
              });
              setActiveView('questions');
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </main>

      <Footer config={config} />

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 right-5 z-40 bg-[#1D1D1B] text-[#F8F6F0] px-4 py-2.5 text-[13px] font-semibold shadow-md hover:bg-[#33322E] cursor-pointer"
        >
          &uarr; Search and filters
        </button>
      )}

      <CustomizeModal
        open={customizeOpen}
        config={config}
        customQuestionsCount={customQuestions.length}
        allQuestions={allQuestions}
        onClose={() => setCustomizeOpen(false)}
        onSaveConfig={handleSaveConfig}
        onAddQuestion={handleAddQuestion}
        onImportQuestions={handleImportQuestions}
        onResetCustomizations={handleResetCustomizations}
      />
    </div>
  );
}
