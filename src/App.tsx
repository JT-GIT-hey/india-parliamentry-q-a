import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ArchiveHouse,
  ArchiveMeta,
  LiveQuestionRow,
  RawMpEntry,
} from './types/archive';
import type { AppView, QuestionRecord, SiteConfig } from './types/parliament';
import {
  archiveClient,
  exportLiveRowsCsv,
  extractLiveQueryFilters,
  lexNorm,
  matchMpInText,
  parseLiveTextQuery,
  scoreLiveRow,
  wordRx,
} from './utils/archiveClient';
import { formatIndianNumber } from './utils/searchEngine';
import { Masthead } from './components/Masthead';
import { FilterBar, type LiveFilterState } from './components/FilterBar';
import { MpProfileCard } from './components/MpProfileCard';
import { SummaryCharts, type LiveSummaryAggregations } from './components/SummaryCharts';
import { QuestionCard } from './components/QuestionCard';
import { DiscoveryHome } from './components/DiscoveryHome';
import { MapView } from './components/MapView';
import { TrendsView } from './components/TrendsView';
import { CustomizeModal } from './components/CustomizeModal';
import { Footer } from './components/Footer';

const STORAGE_QUESTIONS_KEY = 'pqr_custom_questions_v1';
const PAGE_SIZE = 50;

const DEFAULT_CONFIG: SiteConfig = {
  siteTitle: 'Parliament Questions Repository',
  siteSubtitle:
    'Every question put to the government in the Lok Sabha and the Rajya Sabha, with the minister’s answer.',
  maintainerName: 'Kunal Kumar',
  githubUrl: 'https://github.com/JT-GIT-hey/india-parliamentry-q-a',
  aboutSummary: '',
  enableRajyaSabha: true,
};

const DEFAULT_FILTERS: LiveFilterState = {
  house: 'ls',
  query: '',
  fullText: false,
  ministry: '',
  scheme: '',
  term: '',
  year: '',
  type: '',
  party: '',
  mp: '',
  ref: '',
  sort: 'best',
};

function readStateFromHash(): { view: AppView; filters: Partial<LiveFilterState> } {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return { view: 'questions', filters: {} };
  const params = new URLSearchParams(hash);
  const viewParam = params.get('view');
  const view: AppView =
    viewParam === 'map' || viewParam === 'trends' ? viewParam : 'questions';

  const partial: Partial<LiveFilterState> = {};
  const h = params.get('house');
  if (h === 'rs' || h === 'rajya_sabha') partial.house = 'rs';
  else if (h === 'ls' || h === 'lok_sabha') partial.house = 'ls';

  let q = params.get('q') || '';
  const stateParam = params.get('state');
  if (stateParam && !/\bstate:/i.test(q)) {
    const formatted = stateParam.includes(' ') ? `"${stateParam}"` : stateParam;
    q = q ? `${q} state:${formatted}` : `state:${formatted}`;
  }
  if (q) partial.query = q;

  if (params.get('ft') === '1' || params.get('full') === '1') partial.fullText = true;
  if (params.get('ministry')) partial.ministry = params.get('ministry') || '';
  if (params.get('scheme')) partial.scheme = params.get('scheme') || '';
  if (params.get('lok') || params.get('term')) {
    partial.term = params.get('lok') || params.get('term') || '';
  }
  if (params.get('year')) partial.year = params.get('year') || '';
  if (params.get('type')) partial.type = params.get('type') || '';
  if (params.get('party')) partial.party = params.get('party') || '';
  if (params.get('mp')) partial.mp = params.get('mp') || '';
  if (params.get('ref')) partial.ref = params.get('ref') || '';

  const sort = params.get('sort');
  if (sort === 'newest' || sort === 'new') partial.sort = 'newest';
  else if (sort === 'oldest' || sort === 'old') partial.sort = 'oldest';

  return { view, filters: partial };
}

function buildAggregations(
  rows: LiveQuestionRow[],
  isMpView: boolean,
  activeMpName: string | null,
  mpDir: RawMpEntry[]
): LiveSummaryAggregations {
  const yc: Record<number, number> = {};
  const pc: Record<string, number> = {};
  const ac: Record<string, number> = {};
  const acid: Record<string, string | undefined> = {};

  for (const r of rows) {
    const yr = Math.floor(r.date / 10000);
    if (yr > 1900) yc[yr] = (yc[yr] || 0) + 1;
    if (r.party) pc[r.party] = (pc[r.party] || 0) + 1;

    const names = (r.asker || '').split(', ');
    for (let i = 0; i < names.length; i++) {
      const a = names[i]?.trim();
      if (!a) continue;
      if (isMpView && activeMpName && a === activeMpName) continue;
      if (!isMpView && i > 0) continue;
      ac[a] = (ac[a] || 0) + 1;
      if (r.mp && r.mp.length === names.length) {
        const entry = mpDir[r.mp[i]];
        if (entry) acid[a] = entry.id;
      }
    }
  }

  return {
    total: rows.length,
    byYear: Object.entries(yc)
      .map(([y, count]) => ({ year: Number(y), count }))
      .sort((a, b) => a.year - b.year),
    byParty: Object.entries(pc)
      .map(([party, count]) => ({ party, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7),
    topAskers: Object.entries(ac)
      .map(([name, count]) => ({ name, count, mpId: acid[name] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7),
  };
}

interface AlsoMatches {
  members: Array<{ id: string; label: string }>;
  ministries: Array<{ slug: string; label: string }>;
  schemes: Array<{ id: string; label: string }>;
}

export default function App() {
  const initialHash = useMemo(() => readStateFromHash(), []);
  const [activeView, setActiveView] = useState<AppView>(initialHash.view);
  const [filters, setFilters] = useState<LiveFilterState>({
    ...DEFAULT_FILTERS,
    ...initialHash.filters,
  });

  const [bootReady, setBootReady] = useState(false);
  const [bootError, setBootError] = useState('');
  const [lsMeta, setLsMeta] = useState<ArchiveMeta | null>(null);
  const [rsMeta, setRsMeta] = useState<ArchiveMeta | null>(null);
  const [dirs, setDirs] = useState<Record<ArchiveHouse, RawMpEntry[]>>({ ls: [], rs: [] });

  const [results, setResults] = useState<LiveQuestionRow[]>([]);
  const [highlightTokens, setHighlightTokens] = useState<string[]>([]);
  const [loadingStatus, setLoadingStatus] = useState('');
  const [queryNote, setQueryNote] = useState('');
  const [searchTiming, setSearchTiming] = useState<number | null>(null);
  const [ftIgnoredWords, setFtIgnoredWords] = useState<string[]>([]);
  const [ftHadTerms, setFtHadTerms] = useState(false);
  const [alsoMatches, setAlsoMatches] = useState<AlsoMatches | null>(null);
  const [loadedRevision, setLoadedRevision] = useState(0);

  const [page, setPage] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const runIdRef = useRef(0);
  const mpTypedRef = useRef('');

  const config = DEFAULT_CONFIG;

  const [customQuestions, setCustomQuestions] = useState<QuestionRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_QUESTIONS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const customLiveRows = useMemo(
    () => customQuestions.map((q) => archiveClient.convertCustomQuestion(q)),
    [customQuestions, bootReady]
  );

  // Boot archive metadata & MP directories
  useEffect(() => {
    let cancelled = false;
    archiveClient
      .init()
      .then(() => {
        if (cancelled) return;
        setLsMeta(archiveClient.meta.ls);
        setRsMeta(archiveClient.meta.rs);
        setDirs({ ls: archiveClient.dir.ls, rs: archiveClient.dir.rs });
        setBootReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setBootError(err instanceof Error ? err.message : 'Could not load archive metadata.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Scroll-to-top button visibility
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Hashchange listener (browser back/forward or pasted link)
  useEffect(() => {
    const onHashChange = () => {
      const parsed = readStateFromHash();
      setActiveView(parsed.view);
      setFilters({ ...DEFAULT_FILTERS, ...parsed.filters });
      setPage(0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Sync URL hash and document title
  useEffect(() => {
    const params = new URLSearchParams();
    if (activeView !== 'questions') params.set('view', activeView);
    if (filters.house !== 'ls') params.set('house', filters.house);
    if (filters.query.trim()) params.set('q', filters.query.trim());
    if (filters.fullText && filters.query.trim()) params.set('ft', '1');
    if (filters.ministry) params.set('ministry', filters.ministry);
    if (filters.scheme) params.set('scheme', filters.scheme);
    if (filters.term) params.set('lok', filters.term);
    if (filters.year) params.set('year', filters.year);
    if (filters.type) params.set('type', filters.type);
    if (filters.party) params.set('party', filters.party);
    if (filters.mp) params.set('mp', filters.mp);
    if (filters.ref) params.set('ref', filters.ref);
    if (filters.sort !== 'best') params.set('sort', filters.sort);

    const nextHash = params.toString();
    const target = nextHash ? `#${nextHash}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', target);
  }, [activeView, filters]);

  useEffect(() => {
    const houseLabel = filters.house === 'ls' ? 'Lok Sabha questions' : 'Rajya Sabha questions';
    document.title =
      activeView === 'map'
        ? `Where the questions come from · ${config.siteTitle}`
        : activeView === 'trends'
        ? `How the questions changed · ${config.siteTitle}`
        : `${houseLabel} · ${config.siteTitle}`;
  }, [activeView, filters.house, config.siteTitle]);

  const activeMeta = filters.house === 'ls' ? lsMeta : rsMeta;
  const activeDir = dirs[filters.house] || [];
  const ministryNameMap = archiveClient.ministryName[filters.house];
  const schemeNameMap = archiveClient.schemeName;

  const activeMpEntry = useMemo(
    () => (filters.mp ? activeDir.find((d) => d.id === filters.mp) || null : null),
    [filters.mp, activeDir]
  );

  const ministryOptions = useMemo(() => {
    if (!activeMeta) return [];
    return activeMeta.ministries.map((m) => ({
      slug: m.slug,
      name: m.name,
      count: m.count,
    }));
  }, [activeMeta]);

  const schemeOptions = useMemo(() => {
    if (!activeMeta) return [];
    if (filters.ministry) {
      const m = activeMeta.ministries.find((x) => x.slug === filters.ministry);
      if (m) {
        return [...m.schemes]
          .sort((a, b) => b[1] - a[1])
          .map(([id, count]) => ({
            id,
            name: schemeNameMap[id] || `Scheme ${id}`,
            count,
          }));
      }
    }
    return [...activeMeta.schemes]
      .filter((s) => s.count >= 5)
      .sort((a, b) => b.count - a.count)
      .map((s) => ({ id: s.id, name: s.name, count: s.count }));
  }, [activeMeta, filters.ministry, schemeNameMap]);

  const yearOptions = useMemo(() => {
    if (!activeMeta) return [];
    const set = new Set<number>();
    for (const m of activeMeta.ministries) {
      for (const y of Object.keys(m.years || {})) {
        set.add(Number(y));
      }
    }
    for (const r of customLiveRows) {
      if (r.house === filters.house) set.add(Math.floor(r.date / 10000));
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [activeMeta, customLiveRows, filters.house]);

  const partyOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    const prefix = `${filters.house}:`;
    for (const [k, rows] of Object.entries(archiveClient.loadedMinistries)) {
      if (!k.startsWith(prefix)) continue;
      for (const r of rows) {
        if (r.party) counts[r.party] = (counts[r.party] || 0) + 1;
      }
    }
    for (const r of customLiveRows) {
      if (r.house === filters.house && r.party) {
        counts[r.party] = (counts[r.party] || 0) + 1;
      }
    }
    const list = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40)
      .map(([party, count]) => ({ party, count }));
    if (filters.party && !list.some((p) => p.party === filters.party)) {
      list.unshift({ party: filters.party, count: counts[filters.party] || 0 });
    }
    return list;
  }, [filters.house, filters.party, customLiveRows, loadedRevision]);

  const isActiveSearch = Boolean(
    filters.query.trim() ||
      filters.ministry ||
      filters.scheme ||
      filters.term ||
      filters.year ||
      filters.type ||
      filters.party ||
      filters.mp ||
      filters.ref
  );

  // Execute search & filter pipeline asynchronously with debouncing for typing
  const executeSearch = useCallback(async () => {
    if (!bootReady || !activeMeta) return;
    const id = ++runIdRef.current;

    if (!isActiveSearch) {
      setResults([]);
      setHighlightTokens([]);
      setLoadingStatus('');
      setQueryNote('');
      setSearchTiming(null);
      setAlsoMatches(null);
      setFtIgnoredWords([]);
      setFtHadTerms(false);
      return;
    }

    const t0 = performance.now();
    const lex = archiveClient.lexicon;
    const sch = filters.scheme === '' ? null : Number(filters.scheme);
    const qf = extractLiveQueryFilters(filters.query, filters.house, activeMeta, lex);

    // Handle house operator inside query (e.g., "rajya sabha rail safety")
    if (qf.house && qf.house !== filters.house && (qf.house === 'ls' || rsMeta)) {
      setFilters((prev) => ({
        ...prev,
        house: qf.house!,
        ministry: '',
        term: '',
        party: '',
      }));
      return;
    }

    // Auto-extract MP from free-text query or mp:/asker: operator
    if (!filters.mp && (qf.rest || qf.mpText)) {
      const mm = qf.mpText
        ? matchMpInText(qf.mpText, true, filters.house, dirs, lex, archiveClient.mpPhoneticIdx)
        : matchMpInText(
            qf.rest.replace(/"[^"]*"/g, ' '),
            false,
            filters.house,
            dirs,
            lex,
            archiveClient.mpPhoneticIdx
          );
      if (mm) {
        mpTypedRef.current = mm.gram;
        const strippedQuery = qf.mpText
          ? filters.query.replace(/\b(?:mp|asker):("[^"]+"|\S+)/gi, ' ').replace(/\s+/g, ' ').trim()
          : filters.query
              .replace(
                new RegExp(
                  '\\b' +
                    mm.gram
                      .split(' ')
                      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
                      .join('[.\\s]*\\s*') +
                    '\\b',
                  'i'
                ),
                ' '
              )
              .replace(/\s+/g, ' ')
              .trim();
        setFilters((prev) => ({
          ...prev,
          house: mm.house,
          ministry: mm.house !== prev.house ? '' : prev.ministry,
          term: mm.house !== prev.house ? '' : prev.term,
          party: mm.house !== prev.house ? '' : prev.party,
          query: strippedQuery,
          mp: mm.d.id,
          ref: '',
        }));
        return;
      }
    }

    const qx = parseLiveTextQuery(qf.rest, lex);
    setHighlightTokens(qx.words);
    const needN = qx.labels.length > 0 || qx.normChanged || qx.excl.length > 0;

    // Build state set if state:<name> was parsed
    let stateSet: Set<number> | null = null;
    if (qf.state && filters.house === 'ls') {
      stateSet = new Set(
        dirs.ls
          .filter((d) => (d.t || []).some((t) => (t[3] || '').toLowerCase().includes(qf.state)))
          .map((d) => d.i)
      );
    }

    // Optional full-text inverted index search
    let ftHits: Map<string, Set<number>> | null = null;
    let usedFt = false;
    let ignoredWords: string[] = [];
    if (filters.fullText && filters.query.trim()) {
      setLoadingStatus('Searching inside the answers…');
      try {
        const ftInfo = await archiveClient.ftSearch(filters.house, qx.groups);
        if (id !== runIdRef.current) return;
        usedFt = ftInfo.used.length > 0;
        ignoredWords = ftInfo.ignored;
        ftHits = usedFt ? ftInfo.hits : null;
        setFtHadTerms(true);
        setFtIgnoredWords(ignoredWords);
      } catch {
        if (id === runIdRef.current) {
          setLoadingStatus(
            'Could not load the answer-text index. Check your connection and try again.'
          );
        }
        return;
      }
    } else {
      setFtHadTerms(false);
      setFtIgnoredWords([]);
    }

    // Build human-readable query interpretation note
    const me = filters.mp ? activeDir.find((d) => d.id === filters.mp) : null;
    const mpN =
      me &&
      mpTypedRef.current &&
      me.n.toLowerCase().replace(/[^a-z ]/g, '') !== mpTypedRef.current.toLowerCase()
        ? `Matched member ${me.n} for “${mpTypedRef.current}”. `
        : '';
    const rd =
      mpN +
      (qf.notes.length
        ? `Read as: ${qf.notes.join(' · ')}${qf.rest ? ` · search “${qf.rest}”` : ''}. `
        : '');
    if (qx.labels.length && !usedFt) {
      const sampleGrp = qx.groups.find((g) => g.alts.length > 2);
      setQueryNote(
        `${rd}Also matching related wording for: ${qx.labels.join(', ')}${
          sampleGrp ? ` (for example ${sampleGrp.alts.slice(1, 6).join(', ')})` : ''
        }.`
      );
    } else if (qx.labels.length) {
      setQueryNote(`${rd}Also matching single-word variants of: ${qx.labels.join(', ')}.`);
    } else {
      setQueryNote(rd);
    }

    // Determine ministry slugs to load
    const slugs = filters.mp
      ? []
      : !filters.ministry && qf.ministries.length
      ? qf.ministries.filter((x) => x !== '__none__')
      : filters.ministry
      ? ftHits && !ftHits.has(filters.ministry)
        ? []
        : [filters.ministry]
      : ftHits
      ? [...ftHits.keys()].filter((x) => {
          const mm = activeMeta.ministries.find((m) => m.slug === x);
          return sch === null || (mm?.tagids || []).includes(sch);
        })
      : activeMeta.ministries
          .filter((m) => sch === null || m.tagids.includes(sch))
          .map((m) => m.slug);

    // Load MP file if filtering by MP
    if (filters.mp) {
      setLoadingStatus('Loading member questions…');
      try {
        await archiveClient.loadMpQuestions(filters.house, filters.mp);
      } catch {
        if (id === runIdRef.current) {
          setLoadingStatus('Could not load this member. Check your connection and try again.');
        }
        return;
      }
      if (id !== runIdRef.current) return;
    }

    let refParsed: { l: number; ss: number; t: number; n: number } | null = null;
    if (filters.ref) {
      const [l, ss, t, n] = filters.ref.split('-').map(Number);
      if (!Number.isNaN(n)) refParsed = { l, ss, t, n };
    }

    const filterAndSort = () => {
      const basePool = filters.mp
        ? archiveClient.loadedMps[`${filters.house}:${filters.mp}`] || []
        : [
            ...customLiveRows.filter((r) => r.house === filters.house),
            ...slugs.flatMap((sl) => archiveClient.loadedMinistries[`${filters.house}:${sl}`] || []),
          ];

      const out = basePool.filter((r) => {
        if (filters.mp && filters.ministry && r.m !== filters.ministry) return false;
        if (
          refParsed &&
          (r.lok !== refParsed.l ||
            r.sess !== refParsed.ss ||
            r.type !== refParsed.t ||
            r.qno !== refParsed.n)
        ) {
          return false;
        }
        if (filters.term && r.lok !== Number(filters.term)) return false;
        if (filters.year && !String(r.date).startsWith(filters.year)) return false;
        if (filters.type !== '' && r.type !== Number(filters.type)) return false;
        if (filters.party && r.party !== filters.party) return false;
        if (qf.from && r.date < qf.from) return false;
        if (qf.to && r.date > qf.to) return false;
        if (qf.parties.length && !qf.parties.includes(r.party)) return false;
        if (stateSet && !(r.mp || []).some((idx) => stateSet!.has(idx))) return false;
        if (qf.type !== null && r.type !== qf.type) return false;
        if (sch !== null && !r.tags.includes(sch)) return false;

        if (filters.fullText && filters.query.trim()) {
          if (r.customDetail) {
            const fullStr = `${r.s} ${r.customDetail.q} ${r.customDetail.a}`.toLowerCase();
            return qx.groups.every((g) => g.alts.some((a) => fullStr.includes(a)));
          }
          if (!usedFt || !ftHits) return false;
          const set = ftHits.get(r.m);
          return Boolean(set && set.has(r.p));
        }

        const str = needN ? r.sn || (r.sn = lexNorm(r.s, lex)) : r.s;
        if (qx.excl.some((w) => wordRx(w).test(str))) return false;
        return qx.groups.every((g) =>
          g.strict ? g.alts.some((a) => wordRx(a).test(str)) : g.alts.some((a) => str.includes(a))
        );
      });

      if (filters.sort === 'oldest') {
        out.sort((a, b) => a.date - b.date || a.qno - b.qno);
      } else if (filters.sort === 'newest' || !qx.groups.length) {
        out.sort((a, b) => b.date - a.date || a.qno - b.qno);
      } else {
        const key = `${qf.rest}|${needN}`;
        for (const r of out) {
          if (r._k !== key) {
            r._sc = scoreLiveRow(r, qx, lex);
            r._k = key;
          }
        }
        out.sort((a, b) => (b._sc || 0) - (a._sc || 0) || b.date - a.date || a.qno - b.qno);
      }
      return out;
    };

    // Load ministry index files progressively in batches of 6
    const todo = slugs.filter((sl) => !archiveClient.loadedMinistries[`${filters.house}:${sl}`]);
    if (todo.length > 0) {
      let done = 0;
      for (let i = 0; i < todo.length; i += 6) {
        const batch = todo.slice(i, i + 6);
        await Promise.all(
          batch.map(async (sl) => {
            await archiveClient.loadMinistry(filters.house, sl);
            done++;
          })
        );
        if (id !== runIdRef.current) return;
        setLoadedRevision((v) => v + 1);
        if (todo.length > 6) {
          const partial = filterAndSort();
          setResults(partial);
          setLoadingStatus(
            `${formatIndianNumber(partial.length)} found so far · searched ${done} of ${
              todo.length
            } ministries…`
          );
        } else {
          setLoadingStatus(`Searching all ministries… loading ${done} of ${todo.length}`);
        }
      }
    }

    if (id !== runIdRef.current) return;

    const finalOut = filterAndSort();
    setResults(finalOut);
    setPage(0);
    setLoadingStatus('');
    setSearchTiming(Math.max(0.01, (performance.now() - t0) / 1000));

    // Auto-expand single question reference
    if (refParsed && finalOut.length === 1) {
      setExpandedIds((prev) => ({ ...prev, [finalOut[0].uid]: true }));
    }

    // "The same words also match:" quick scopes
    if (!filters.mp && lex.ready && qf.rest) {
      const toks = qf.rest
        .replace(/"[^"]*"/g, ' ')
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length > 2 && !lex.stop.has(t));
      if (toks.length >= 1 && toks.length <= 4) {
        const matchedMembers = activeDir
          .filter((d) => {
            const hay = d.hay || d.n.toLowerCase();
            return toks.every((t) => hay.includes(t));
          })
          .sort((a, b) => b.q - a.q)
          .slice(0, 4)
          .map((d) => ({
            id: d.id,
            label: `${d.n}${d.p ? ` (${d.p})` : ''} · ${formatIndianNumber(d.q)}`,
          }));

        const matchedMins = activeMeta.ministries
          .filter((m) => toks.every((t) => m.name.toLowerCase().includes(t)))
          .slice(0, 3)
          .map((m) => ({ slug: m.slug, label: `${m.name} · ${formatIndianNumber(m.count)}` }));

        const matchedSchemes = (activeMeta.schemes || [])
          .filter((s) => toks.every((t) => s.name.toLowerCase().includes(t)))
          .slice(0, 3)
          .map((s) => ({ id: String(s.id), label: `${s.name} · ${formatIndianNumber(s.count)}` }));

        if (matchedMembers.length || matchedMins.length || matchedSchemes.length) {
          setAlsoMatches({
            members: matchedMembers,
            ministries: matchedMins,
            schemes: matchedSchemes,
          });
        } else {
          setAlsoMatches(null);
        }
      } else {
        setAlsoMatches(null);
      }
    } else {
      setAlsoMatches(null);
    }
  }, [
    bootReady,
    activeMeta,
    rsMeta,
    dirs,
    activeDir,
    filters,
    isActiveSearch,
    customLiveRows,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      executeSearch();
    }, 180);
    return () => clearTimeout(timer);
  }, [executeSearch]);

  const aggregations = useMemo(
    () =>
      buildAggregations(
        results,
        Boolean(filters.mp),
        activeMpEntry?.n || null,
        activeDir
      ),
    [results, filters.mp, activeMpEntry, activeDir]
  );

  const updateFilter = <K extends keyof LiveFilterState>(key: K, value: LiveFilterState[K]) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value, ref: key === 'ref' ? (value as string) : '' };
      if (key === 'ministry') {
        next.scheme = '';
      }
      if (key === 'mp' && value !== prev.mp) {
        mpTypedRef.current = '';
      }
      return next;
    });
    setPage(0);
  };

  const handleChangeHouse = (house: ArchiveHouse) => {
    mpTypedRef.current = '';
    setFilters((prev) => ({
      ...prev,
      house,
      term: '',
      ministry: '',
      party: '',
      mp: '',
      ref: '',
    }));
    setExpandedIds({});
    setPage(0);
  };

  const handleSelectMp = (targetHouse: ArchiveHouse, mpId: string) => {
    mpTypedRef.current = '';
    setFilters((prev) => ({
      ...DEFAULT_FILTERS,
      house: targetHouse,
      mp: mpId,
      query: '',
    }));
    setActiveView('questions');
    setPage(0);
    window.scrollTo({ top: 0 });
  };

  const handleReset = () => {
    mpTypedRef.current = '';
    setFilters((prev) => ({ ...DEFAULT_FILTERS, house: prev.house }));
    setExpandedIds({});
    setPage(0);
    window.scrollTo({ top: 0 });
  };

  const handleDownloadCsv = () => {
    if (!results.length) return;
    const csv = exportLiveRowsCsv(results, filters.house, ministryNameMap, schemeNameMap);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filters.mp
      ? `${filters.mp}-questions.csv`
      : `${filters.house === 'ls' ? 'lok-sabha' : 'rajya-sabha'}-questions.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 1800);
  };

  const handleAddQuestion = (q: QuestionRecord) => {
    setCustomQuestions((prev) => {
      const next = [q, ...prev];
      try {
        localStorage.setItem(STORAGE_QUESTIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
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
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleResetCustomQuestions = () => {
    setCustomQuestions([]);
    try {
      localStorage.removeItem(STORAGE_QUESTIONS_KEY);
    } catch {
      // ignore
    }
  };

  const customCountLs = customQuestions.filter((q) => q.house === 'lok_sabha').length;
  const customCountRs = customQuestions.filter((q) => q.house === 'rajya_sabha').length;

  const totalPages = Math.ceil(results.length / PAGE_SIZE);
  const visibleRows = useMemo(
    () => results.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [results, page]
  );

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [];
    const near = new Set([0, totalPages - 1]);
    for (let i = page - 2; i <= page + 2; i++) {
      if (i >= 0 && i < totalPages) near.add(i);
    }
    return [...near].sort((a, b) => a - b);
  }, [totalPages, page]);

  const activeStatusDisplay = useMemo(() => {
    if (loadingStatus) return loadingStatus;
    if (bootError) return `Could not load archive metadata: ${bootError}`;
    if (!bootReady) return 'Loading parliament archive metadata…';
    if (!isActiveSearch) return '';
    const extra: string[] = [];
    if (ftHadTerms && filters.fullText && results.length > 0) {
      extra.push(
        `whole words found in the question or answer text${
          ftIgnoredWords.length
            ? `; too common to search on, ignored: ${[...new Set(ftIgnoredWords)].join(', ')}`
            : ''
        }`
      );
    }
    if (searchTiming !== null) {
      extra.push(`${searchTiming.toFixed(2)} s`);
    }
    return extra.join(' · ');
  }, [
    loadingStatus,
    bootError,
    bootReady,
    isActiveSearch,
    ftHadTerms,
    filters.fullText,
    results.length,
    ftIgnoredWords,
    searchTiming,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F0] text-[#1D1D1B]">
      <Masthead
        config={config}
        activeView={activeView}
        house={filters.house}
        lsMeta={lsMeta}
        rsMeta={rsMeta}
        dirs={dirs}
        searchQuery={filters.query}
        fullText={filters.fullText}
        customCountLs={customCountLs}
        customCountRs={customCountRs}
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
        onSelectMp={handleSelectMp}
        onOpenCustomize={() => setCustomizeOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'questions' && (
          <>
            <FilterBar
              filters={filters}
              isActiveSearch={isActiveSearch}
              totalResults={results.length}
              page={page}
              pageSize={PAGE_SIZE}
              loadingStatus={activeStatusDisplay}
              queryNote={queryNote}
              ministries={ministryOptions}
              schemes={schemeOptions}
              years={yearOptions}
              parties={partyOptions}
              ministryNameMap={ministryNameMap}
              schemeNameMap={schemeNameMap}
              mpDisplayName={activeMpEntry?.n}
              copyFeedback={copyFeedback}
              onUpdateFilter={updateFilter}
              onReset={handleReset}
              onDownloadCsv={handleDownloadCsv}
              onCopyLink={handleCopyLink}
            />

            {alsoMatches && isActiveSearch && (
              <div className="max-w-[920px] mx-auto px-5 pt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-[#5C5B55]">
                <span>The same words also match:</span>
                {alsoMatches.members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMp(filters.house, m.id)}
                    className="bg-white border border-[#C8C2B4] rounded px-2.5 py-0.5 text-[#1D4B34] hover:bg-[#EFECE3] cursor-pointer"
                  >
                    MP: {m.label}
                  </button>
                ))}
                {alsoMatches.ministries.map((m) => (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, query: '', ministry: m.slug, ref: '' }));
                    }}
                    className="bg-white border border-[#C8C2B4] rounded px-2.5 py-0.5 text-[#1D4B34] hover:bg-[#EFECE3] cursor-pointer"
                  >
                    Ministry: {m.label}
                  </button>
                ))}
                {alsoMatches.schemes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, query: '', scheme: s.id, ref: '' }));
                    }}
                    className="bg-white border border-[#C8C2B4] rounded px-2.5 py-0.5 text-[#1D4B34] hover:bg-[#EFECE3] cursor-pointer"
                  >
                    Scheme: {s.label}
                  </button>
                ))}
              </div>
            )}

            {!isActiveSearch ? (
              <DiscoveryHome
                house={filters.house}
                meta={activeMeta}
                dir={activeDir}
                customCount={filters.house === 'ls' ? customCountLs : customCountRs}
                onSelectMp={(mpId) => handleSelectMp(filters.house, mpId)}
                onSelectMinistry={(slug) => {
                  updateFilter('ministry', slug);
                  window.scrollTo({ top: 420, behavior: 'smooth' });
                }}
                onSelectScheme={(schemeId) => {
                  updateFilter('scheme', schemeId);
                  window.scrollTo({ top: 420, behavior: 'smooth' });
                }}
              />
            ) : (
              <>
                {activeMpEntry && (
                  <MpProfileCard
                    mp={activeMpEntry}
                    house={filters.house}
                    rows={results}
                    ministryNameMap={ministryNameMap}
                    onSelectCrossHouseMp={(targetHouse, targetMpId) =>
                      handleSelectMp(targetHouse, targetMpId)
                    }
                    onSelectMinistry={(slug) => updateFilter('ministry', slug)}
                  />
                )}

                <SummaryCharts
                  aggregations={aggregations}
                  isMpView={Boolean(filters.mp)}
                  onSelectMp={(mpId) => handleSelectMp(filters.house, mpId)}
                  onSelectParty={(party) => updateFilter('party', party)}
                  onSelectYear={(yr) => updateFilter('year', String(yr))}
                />

                <section
                  id="results"
                  aria-label="Questions"
                  className="max-w-[920px] mx-auto px-5 pb-8"
                >
                  {results.length === 0 && !loadingStatus ? (
                    <div className="py-12 border-b border-[#D8D3C6]">
                      <h2 className="font-serif-editorial text-[22px] font-bold text-[#1D1D1B]">
                        {ftHadTerms && !filters.fullText
                          ? 'No matching questions found'
                          : 'No questions match these filters'}
                      </h2>
                      <p className="mt-2 text-[14.5px] text-[#5C5B55] max-w-[60ch]">
                        Try fewer words, a different spelling,{' '}
                        <button
                          type="button"
                          onClick={() => updateFilter('fullText', !filters.fullText)}
                          className="text-[#1D4B34] underline cursor-pointer"
                        >
                          {filters.fullText
                            ? 'turning off full-text filtering'
                            : 'searching inside the question and answer text'}
                        </button>
                        , or{' '}
                        <button
                          type="button"
                          onClick={handleReset}
                          className="text-[#1D4B34] underline cursor-pointer"
                        >
                          clearing all filters
                        </button>
                        .
                      </p>
                    </div>
                  ) : (
                    <>
                      {visibleRows.map((row) => (
                        <QuestionCard
                          key={row.uid}
                          row={row}
                          ministryName={ministryNameMap[row.m] || row.m}
                          schemeNameMap={schemeNameMap}
                          mpDir={activeDir}
                          highlightTokens={highlightTokens}
                          expanded={Boolean(expandedIds[row.uid])}
                          onToggleExpand={(uid) =>
                            setExpandedIds((prev) => ({ ...prev, [uid]: !prev[uid] }))
                          }
                          onSelectMp={(mpId) => handleSelectMp(filters.house, mpId)}
                          onSelectScheme={(schemeId) => updateFilter('scheme', schemeId)}
                        />
                      ))}

                      {totalPages > 1 && (
                        <nav
                          aria-label="Pagination"
                          className="mt-6 flex flex-wrap items-center justify-center gap-1.5"
                        >
                          {page > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPage(page - 1);
                                window.scrollTo({ top: 380, behavior: 'smooth' });
                              }}
                              className="px-3 py-1.5 bg-white border border-[#C8C2B4] text-[13px] hover:bg-[#EFECE3] cursor-pointer"
                            >
                              &lsaquo; Prev
                            </button>
                          )}
                          {pageNumbers.map((p, idx) => {
                            const prevP = pageNumbers[idx - 1];
                            return (
                              <React.Fragment key={p}>
                                {idx > 0 && p - prevP > 1 && (
                                  <span className="px-1.5 text-[#5C5B55]">&hellip;</span>
                                )}
                                <button
                                  type="button"
                                  aria-current={p === page ? 'page' : undefined}
                                  onClick={() => {
                                    setPage(p);
                                    window.scrollTo({ top: 380, behavior: 'smooth' });
                                  }}
                                  className={`px-3 py-1.5 border text-[13px] font-mono-tabular cursor-pointer ${
                                    p === page
                                      ? 'bg-[#1D1D1B] text-[#F8F6F0] border-[#1D1D1B] font-semibold'
                                      : 'bg-white text-[#1D1D1B] border-[#C8C2B4] hover:bg-[#EFECE3]'
                                  }`}
                                >
                                  {p + 1}
                                </button>
                              </React.Fragment>
                            );
                          })}
                          {page < totalPages - 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPage(page + 1);
                                window.scrollTo({ top: 380, behavior: 'smooth' });
                              }}
                              className="px-3 py-1.5 bg-white border border-[#C8C2B4] text-[13px] hover:bg-[#EFECE3] cursor-pointer"
                            >
                              Next &rsaquo;
                            </button>
                          )}
                        </nav>
                      )}
                    </>
                  )}
                </section>
              </>
            )}
          </>
        )}

        {activeView === 'map' && (
          <MapView
            onFilterByState={(stateName) => {
              const formatted = stateName.includes(' ') ? `"${stateName}"` : stateName;
              setFilters({
                ...DEFAULT_FILTERS,
                house: 'ls',
                query: `state:${formatted}`,
              });
              setActiveView('questions');
              window.scrollTo({ top: 0 });
            }}
            onFilterByMinistry={(ministrySlug, stateName) => {
              const formatted = stateName
                ? stateName.includes(' ')
                  ? `"${stateName}"`
                  : stateName
                : '';
              setFilters({
                ...DEFAULT_FILTERS,
                house: 'ls',
                ministry: ministrySlug,
                query: formatted ? `state:${formatted}` : '',
              });
              setActiveView('questions');
              window.scrollTo({ top: 0 });
            }}
            onSelectMp={(targetHouse, mpId) => handleSelectMp(targetHouse, mpId)}
          />
        )}

        {activeView === 'trends' && (
          <TrendsView
            onFilterByMinistryAndState={(ministrySlug, stateName) => {
              const formatted = stateName
                ? stateName.includes(' ')
                  ? `"${stateName}"`
                  : stateName
                : '';
              setFilters({
                ...DEFAULT_FILTERS,
                house: 'ls',
                ministry: ministrySlug,
                query: formatted ? `state:${formatted}` : '',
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
        customQuestions={customQuestions}
        onClose={() => setCustomizeOpen(false)}
        onAddQuestion={handleAddQuestion}
        onImportQuestions={handleImportQuestions}
        onResetCustomQuestions={handleResetCustomQuestions}
      />
    </div>
  );
}
