import React, { useMemo, useState } from 'react';
import type { ArchiveHouse, ArchiveMeta, RawMpEntry } from '../types/archive';
import type { AppView, SiteConfig } from '../types/parliament';
import { formatArchiveDate } from '../utils/archiveClient';
import { formatIndianNumber } from '../utils/searchEngine';

interface MastheadProps {
  config: SiteConfig;
  activeView: AppView;
  house: ArchiveHouse;
  lsMeta: ArchiveMeta | null;
  rsMeta: ArchiveMeta | null;
  dirs: Record<ArchiveHouse, RawMpEntry[]>;
  searchQuery: string;
  fullText: boolean;
  customCountLs: number;
  customCountRs: number;
  onNavigateView: (view: AppView) => void;
  onChangeHouse: (house: ArchiveHouse) => void;
  onChangeSearchQuery: (q: string) => void;
  onSubmitSearch: (q?: string) => void;
  onToggleFullText: (checked: boolean) => void;
  onSelectMp: (house: ArchiveHouse, mpId: string) => void;
  onOpenCustomize: () => void;
}

const SAMPLE_QUERIES = [
  'PMAY Maharashtra',
  'farmer suicides',
  'unemployment',
  'metro Pune',
  'Ayushman Bharat Kerala',
  'rural roads Bihar',
];

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthYear(yyyymmdd: number): string {
  const s = String(yyyymmdd);
  if (s.length < 6) return s;
  const mon = MON[parseInt(s.slice(4, 6), 10) - 1] || '';
  return `${mon} ${s.slice(0, 4)}`;
}

export const Masthead: React.FC<MastheadProps> = ({
  config,
  activeView,
  house,
  lsMeta,
  rsMeta,
  dirs,
  searchQuery,
  fullText,
  customCountLs,
  customCountRs,
  onNavigateView,
  onChangeHouse,
  onChangeSearchQuery,
  onSubmitSearch,
  onToggleFullText,
  onSelectMp,
  onOpenCustomize,
}) => {
  const [mpInput, setMpInput] = useState('');
  const [mpDropdownOpen, setMpDropdownOpen] = useState(false);

  const lsTotal = (lsMeta?.total ?? 174283) + customCountLs;
  const rsTotal = (rsMeta?.total ?? 320921) + customCountRs;

  const activeMeta = house === 'ls' ? lsMeta : rsMeta;
  const activeHouseStats = useMemo(() => {
    if (!activeMeta || !activeMeta.ministries.length) {
      return house === 'ls'
        ? 'Lok Sabha · 16th to 18th · Jul 2014 to Aug 2026'
        : 'Rajya Sabha · Jul 1995 to Aug 2026';
    }
    const first = Math.min(...activeMeta.ministries.map((m) => m.first));
    const last = Math.max(...activeMeta.ministries.map((m) => m.last));
    const range = `${formatMonthYear(first)} to ${formatMonthYear(last)}`;
    return house === 'ls' ? `Lok Sabha · 16th to 18th · ${range}` : `Rajya Sabha · ${range}`;
  }, [activeMeta, house]);

  const mpSearchResult = useMemo(() => {
    const toks = mpInput.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!toks.length) return { items: [] as Array<{ d: RawMpEntry; house: ArchiveHouse }>, total: 0 };

    const matches: Array<{ d: RawMpEntry; house: ArchiveHouse; score: number }> = [];
    for (const h of ['ls', 'rs'] as ArchiveHouse[]) {
      for (const d of dirs[h] || []) {
        const hay = d.hay || d.n.toLowerCase();
        if (!toks.every((t) => hay.includes(t))) continue;
        const nm = d.n.toLowerCase();
        const score =
          (nm.startsWith(toks[0])
            ? 0
            : nm.split(/\s+/).some((w) => w.startsWith(toks[0]))
            ? 1
            : 2) + (h === house ? 0 : 0.5);
        matches.push({ d, house: h, score });
      }
    }
    matches.sort((a, b) => a.score - b.score || b.d.q - a.d.q);
    return {
      items: matches.slice(0, 10).map(({ d, house: h }) => ({ d, house: h })),
      total: matches.length,
    };
  }, [mpInput, dirs, house]);

  const formatMpSubtitle = (d: RawMpEntry, h: ArchiveHouse) => {
    const bits: string[] = [];
    if (d.p) bits.push(d.p);
    if (h === 'ls') {
      const lastTerm = d.t && d.t[d.t.length - 1];
      bits.push(
        lastTerm ? `${lastTerm[1]}${lastTerm[3] ? ', ' + lastTerm[3] : ''}` : 'constituency not listed'
      );
      if (d.lk && d.lk.length) {
        bits.push(
          d.lk.length > 1 ? `Lok Sabha ${d.lk[0]} to ${d.lk[d.lk.length - 1]}` : `Lok Sabha ${d.lk[0]}`
        );
      }
    } else {
      const f = String(d.f).slice(0, 4);
      const l = String(d.l).slice(0, 4);
      bits.push('Rajya Sabha');
      bits.push(f === l ? f : `${f} to ${l}`);
    }
    bits.push(`${formatIndianNumber(d.q)} Qs`);
    return bits.join(' · ');
  };

  return (
    <header className="w-full">
      <a
        href="#results"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-[#1D1D1B] focus:text-[#F8F6F0] focus:px-3 focus:py-2 focus:text-xs"
      >
        Skip to results
      </a>

      <div className="max-w-[920px] mx-auto px-5 pt-4 pb-6">
        {/* Top Utility Line */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#D8D3C6] text-xs text-[#5C5B55]">
          <span className="truncate">{activeHouseStats}</span>
          <div className="flex items-center gap-5 shrink-0">
            <span>
              Maintained by <strong className="font-semibold text-[#1D1D1B]">{config.maintainerName}</strong>
            </span>
            <button
              type="button"
              onClick={onOpenCustomize}
              className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer whitespace-nowrap shrink-0 font-medium"
            >
              Customize &amp; GitHub
            </button>
          </div>
        </div>

        {/* Masthead Title & Subtitle */}
        <div className="pt-5">
          {activeView === 'questions' ? (
            <>
              <h1 className="font-serif-editorial text-[2.25rem] sm:text-[3.15rem] leading-[1.08] font-bold tracking-tight text-[#1D1D1B] [text-wrap:balance]">
                {config.siteTitle}
              </h1>
              <p className="font-serif-editorial italic text-[1.125rem] sm:text-[1.25rem] text-[#1D1D1B] mt-2.5 max-w-2xl leading-snug">
                {config.siteSubtitle}
              </p>
              <p className="text-[13px] text-[#5C5B55] mt-2">
                An open civic archive by <strong className="font-semibold text-[#1D1D1B]">{config.maintainerName}</strong>
              </p>
            </>
          ) : activeView === 'map' ? (
            <>
              <h1 className="font-serif-editorial text-[2.25rem] sm:text-[3.15rem] leading-[1.08] font-bold tracking-tight text-[#1D1D1B] [text-wrap:balance]">
                Where the questions come from
              </h1>
              <p className="font-serif-editorial italic text-[1.125rem] sm:text-[1.25rem] text-[#1D1D1B] mt-2.5 max-w-2xl leading-snug">
                Which states ask the most, and which ministries each region keeps returning to.
              </p>
              <nav aria-label="Archive sections" className="mt-3 flex items-center gap-3 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigateView('questions')}
                  className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer whitespace-nowrap"
                >
                  &larr; Back to the questions
                </button>
                <span aria-hidden="true" className="text-[#5C5B55]">&middot;</span>
                <button
                  type="button"
                  onClick={() => onNavigateView('trends')}
                  className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer whitespace-nowrap"
                >
                  How the questions changed
                </button>
              </nav>
            </>
          ) : (
            <>
              <h1 className="font-serif-editorial text-[2.25rem] sm:text-[3.15rem] leading-[1.08] font-bold tracking-tight text-[#1D1D1B] [text-wrap:balance]">
                How the questions changed
              </h1>
              <p className="font-serif-editorial italic text-[1.125rem] sm:text-[1.25rem] text-[#1D1D1B] mt-2.5 max-w-2xl leading-snug">
                What MPs from a state ask about, and how that moved from the 16th to the 17th to the 18th Lok Sabha.
              </p>
              <nav aria-label="Archive sections" className="mt-3 flex items-center gap-3 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigateView('questions')}
                  className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer whitespace-nowrap"
                >
                  &larr; Back to the questions
                </button>
                <span aria-hidden="true" className="text-[#5C5B55]">&middot;</span>
                <button
                  type="button"
                  onClick={() => onNavigateView('map')}
                  className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer whitespace-nowrap"
                >
                  The map
                </button>
              </nav>
            </>
          )}
        </div>

        {/* Questions View Controls: House Switcher, Search, Tips, Find Your MP */}
        {activeView === 'questions' && (
          <div className="mt-6">
            {config.enableRajyaSabha && (
              <div
                role="tablist"
                aria-label="Choose a House of Parliament"
                className="grid grid-cols-2 max-w-[540px] border border-[#1D1D1B]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={house === 'ls'}
                  onClick={() => onChangeHouse('ls')}
                  className={`py-2.5 px-4 text-center transition-colors cursor-pointer ${
                    house === 'ls'
                      ? 'bg-[#1D1D1B] text-[#F8F6F0]'
                      : 'bg-white text-[#1D1D1B] hover:bg-[#EFECE3]'
                  }`}
                >
                  <span className="block font-serif-editorial font-bold text-[15px] whitespace-nowrap">
                    Lok Sabha
                  </span>
                  <span
                    className={`block text-[12px] tabular-nums ${
                      house === 'ls' ? 'text-[#D8D3C6]' : 'text-[#5C5B55]'
                    }`}
                  >
                    {formatIndianNumber(lsTotal)} questions
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={house === 'rs'}
                  onClick={() => onChangeHouse('rs')}
                  className={`py-2.5 px-4 text-center border-l border-[#1D1D1B] transition-colors cursor-pointer ${
                    house === 'rs'
                      ? 'bg-[#1D1D1B] text-[#F8F6F0]'
                      : 'bg-white text-[#1D1D1B] hover:bg-[#EFECE3]'
                  }`}
                >
                  <span className="block font-serif-editorial font-bold text-[15px] whitespace-nowrap">
                    Rajya Sabha
                  </span>
                  <span
                    className={`block text-[12px] tabular-nums ${
                      house === 'rs' ? 'text-[#D8D3C6]' : 'text-[#5C5B55]'
                    }`}
                  >
                    {formatIndianNumber(rsTotal)} questions
                  </span>
                </button>
              </div>
            )}

            {/* Search Input Bar */}
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitSearch();
              }}
              className="mt-4 flex max-w-[540px]"
            >
              <label htmlFor="archive-search-input" className="sr-only">
                Search questions
              </label>
              <input
                id="archive-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="Try: PMAY Maharashtra · farmer suicides · party:INC"
                className="flex-1 min-w-0 bg-white border border-[#1D1D1B] px-3.5 py-2.5 text-[15px] text-[#1D1D1B] placeholder:text-[#78756C] focus:outline-none focus:ring-2 focus:ring-[#1D4B34]"
              />
              <button
                type="submit"
                className="bg-[#1D1D1B] text-[#F8F6F0] px-5 py-2.5 text-sm font-semibold hover:bg-[#33322E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </form>

            {/* Full-Text Search Checkbox */}
            <label className="mt-3 flex items-start gap-2.5 text-[13.5px] text-[#1D1D1B] cursor-pointer max-w-[680px]">
              <input
                type="checkbox"
                checked={fullText}
                onChange={(e) => onToggleFullText(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#1D4B34] cursor-pointer shrink-0"
              />
              <span>
                Also search inside the full question and answer text{' '}
                <span className="italic text-[#5C5B55]">
                  (whole words, for example stubble or bamboo)
                </span>
              </span>
            </label>

            {/* Query Syntax Instructions */}
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#5C5B55] max-w-[780px]">
              You can type a topic, a member (spelling forgiven), a party such as{' '}
              <span className="italic">INC</span>, a date or range (
              <span className="italic">10 December 2019, 2019 onwards, pre 2019</span>), a ministry (
              <span className="italic">health ministry</span>), &ldquo;an exact phrase&rdquo;, or{' '}
              <span className="italic">-a word</span> to leave out. For precision use{' '}
              <code className="font-mono-tabular text-[12px] text-[#1D1D1B]">party:INC</code>,{' '}
              <code className="font-mono-tabular text-[12px] text-[#1D1D1B]">ministry:health</code>,{' '}
              <code className="font-mono-tabular text-[12px] text-[#1D1D1B]">year:2019-2021</code>,{' '}
              <code className="font-mono-tabular text-[12px] text-[#1D1D1B]">state:kerala</code>,{' '}
              <code className="font-mono-tabular text-[12px] text-[#1D1D1B]">type:starred</code> or{' '}
              <code className="font-mono-tabular text-[12px] text-[#1D1D1B]">mp:&ldquo;Pinaki Misra&rdquo;</code>.
              Results are listed best match first.
            </p>

            {/* Try Sample Queries */}
            <div className="mt-3 text-[13.5px] text-[#5C5B55] flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span>Try:</span>
              {SAMPLE_QUERIES.map((sample, idx) => (
                <React.Fragment key={sample}>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSearchQuery(sample);
                      onSubmitSearch(sample);
                    }}
                    className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
                  >
                    {sample}
                  </button>
                  {idx < SAMPLE_QUERIES.length - 1 && <span aria-hidden="true">,</span>}
                </React.Fragment>
              ))}
            </div>

            {/* New Views Callout */}
            <p className="mt-2.5 text-[13.5px] text-[#5C5B55]">
              New:{' '}
              <button
                type="button"
                onClick={() => onNavigateView('map')}
                className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
              >
                a map of where the questions come from
              </button>
              , and which ministries each region keeps returning to;{' '}
              <button
                type="button"
                onClick={() => onNavigateView('trends')}
                className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
              >
                how what each state asks about changed
              </button>{' '}
              from the 16th to the 18th Lok Sabha.
            </p>

            {/* Find your MP Combobox */}
            <div className="mt-5 max-w-[540px] relative">
              <label
                htmlFor="find-mp-input"
                className="block font-serif-editorial italic font-semibold text-[14px] text-[#1D1D1B] mb-1.5"
              >
                Find your MP
              </label>
              <input
                id="find-mp-input"
                type="text"
                role="combobox"
                aria-expanded={mpDropdownOpen && mpInput.trim().length > 0}
                aria-controls="mp-combobox-list"
                aria-autocomplete="list"
                value={mpInput}
                onChange={(e) => {
                  setMpInput(e.target.value);
                  setMpDropdownOpen(true);
                }}
                onFocus={() => setMpDropdownOpen(true)}
                onBlur={() => setTimeout(() => setMpDropdownOpen(false), 180)}
                placeholder="A name, constituency or state: Supriya Sule, Baramati, Kerala"
                className="w-full bg-white border border-[#1D1D1B] px-3.5 py-2.5 text-[14px] text-[#1D1D1B] placeholder:text-[#78756C] focus:outline-none focus:ring-2 focus:ring-[#1D4B34]"
              />
              {mpDropdownOpen && mpInput.trim().length > 0 && (
                <ul
                  id="mp-combobox-list"
                  role="listbox"
                  className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#1D1D1B] shadow-md z-30 max-h-72 overflow-y-auto"
                >
                  {mpSearchResult.items.length > 0 ? (
                    <>
                      {mpSearchResult.items.map(({ d, house: h }) => (
                        <li key={`${h}-${d.id}`} role="option" aria-selected={false}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              onSelectMp(h, d.id);
                              setMpInput('');
                              setMpDropdownOpen(false);
                            }}
                            className="w-full text-left px-3.5 py-2 text-[13.5px] hover:bg-[#EFECE3] flex flex-col gap-0.5 border-b border-[#EFECE3] cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <strong className="font-semibold text-[#1D1D1B]">{d.n}</strong>
                              {h !== house && (
                                <span className="text-[11px] bg-[#EFECE3] border border-[#C8C2B4] px-1.5 py-0.5 text-[#1D1D1B]">
                                  {h === 'ls' ? 'Lok Sabha' : 'Rajya Sabha'}
                                </span>
                              )}
                            </div>
                            <span className="text-[12px] text-[#5C5B55]">
                              {formatMpSubtitle(d, h)} &middot; {formatArchiveDate(d.f)} to {formatArchiveDate(d.l)}
                            </span>
                          </button>
                        </li>
                      ))}
                      {mpSearchResult.total > 10 && (
                        <li className="px-3.5 py-2 text-[12px] text-[#5C5B55] bg-[#FAF8F4]">
                          {mpSearchResult.total - 10} more. Type more of the name to narrow it down.
                        </li>
                      )}
                    </>
                  ) : (
                    <li className="px-3.5 py-2.5 text-[13px] text-[#5C5B55]">
                      No member found. Only members who asked at least one question are listed. Try a surname or constituency.
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Broadsheet Heavy Hairline Divider */}
      <div className="border-t-2 border-[#1D1D1B]" />
    </header>
  );
};
