import React from 'react';
import type { SearchFilters } from '../types/parliament';
import { formatIndianNumber } from '../utils/searchEngine';

interface FilterBarProps {
  filters: SearchFilters;
  isActiveSearch: boolean;
  totalResults: number;
  shownCount: number;
  ministries: Array<{ name: string; count: number }>;
  schemes: Array<{ name: string; count: number }>;
  years: number[];
  parties: string[];
  copyFeedback: boolean;
  onUpdateFilter: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void;
  onReset: () => void;
  onDownloadCsv: () => void;
  onCopyLink: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  isActiveSearch,
  totalResults,
  shownCount,
  ministries,
  schemes,
  years,
  parties,
  copyFeedback,
  onUpdateFilter,
  onReset,
  onDownloadCsv,
  onCopyLink,
}) => {
  const activeChips: Array<{ label: string; onClear: () => void }> = [];
  if (filters.query.trim()) {
    activeChips.push({
      label: `Search: ${filters.query.trim()}`,
      onClear: () => onUpdateFilter('query', ''),
    });
  }
  if (filters.ministry !== 'all') {
    activeChips.push({
      label: `Ministry: ${filters.ministry}`,
      onClear: () => onUpdateFilter('ministry', 'all'),
    });
  }
  if (filters.scheme !== 'all') {
    activeChips.push({
      label: `Scheme: ${filters.scheme}`,
      onClear: () => onUpdateFilter('scheme', 'all'),
    });
  }
  if (filters.term !== 'all') {
    activeChips.push({
      label: `Lok Sabha ${filters.term}`,
      onClear: () => onUpdateFilter('term', 'all'),
    });
  }
  if (filters.year !== 'all') {
    activeChips.push({
      label: `Year: ${filters.year}`,
      onClear: () => onUpdateFilter('year', 'all'),
    });
  }
  if (filters.type !== 'all') {
    activeChips.push({
      label: `Type: ${filters.type}`,
      onClear: () => onUpdateFilter('type', 'all'),
    });
  }
  if (filters.party !== 'all') {
    activeChips.push({
      label: `Party: ${filters.party}`,
      onClear: () => onUpdateFilter('party', 'all'),
    });
  }
  if (filters.mp.trim()) {
    activeChips.push({
      label: `MP: ${filters.mp.trim()}`,
      onClear: () => onUpdateFilter('mp', ''),
    });
  }
  if (filters.state.trim()) {
    activeChips.push({
      label: `State: ${filters.state.trim()}`,
      onClear: () => onUpdateFilter('state', ''),
    });
  }

  return (
    <section aria-label="Filters" className="max-w-[920px] mx-auto px-5 pt-5">
      {/* Row 1: 4 filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4">
          <label htmlFor="filter-ministry" className="block text-[12px] text-[#5C5B55] mb-1">
            Ministry
          </label>
          <select
            id="filter-ministry"
            value={filters.ministry}
            onChange={(e) => onUpdateFilter('ministry', e.target.value)}
            className="w-full bg-white border border-[#C8C2B4] rounded px-2.5 py-2 text-[14px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
          >
            <option value="all">All ministries</option>
            {ministries.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name} ({m.count})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <label htmlFor="filter-scheme" className="block text-[12px] text-[#5C5B55] mb-1">
            Scheme or topic
          </label>
          <select
            id="filter-scheme"
            value={filters.scheme}
            onChange={(e) => onUpdateFilter('scheme', e.target.value)}
            className="w-full bg-white border border-[#C8C2B4] rounded px-2.5 py-2 text-[14px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
          >
            <option value="all">All schemes and topics</option>
            {schemes.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.count})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-term" className="block text-[12px] text-[#5C5B55] mb-1">
            {filters.house === 'lok_sabha' ? 'Lok Sabha' : 'Term'}
          </label>
          <select
            id="filter-term"
            value={filters.term}
            onChange={(e) => onUpdateFilter('term', e.target.value)}
            disabled={filters.house === 'rajya_sabha'}
            className="w-full bg-white border border-[#C8C2B4] rounded px-2.5 py-2 text-[14px] text-[#1D1D1B] disabled:opacity-50 focus:outline-none focus:border-[#1D1D1B]"
          >
            <option value="all">All</option>
            <option value="16">16</option>
            <option value="17">17</option>
            <option value="18">18</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-year" className="block text-[12px] text-[#5C5B55] mb-1">
            Year
          </label>
          <select
            id="filter-year"
            value={filters.year}
            onChange={(e) => onUpdateFilter('year', e.target.value)}
            className="w-full bg-white border border-[#C8C2B4] rounded px-2.5 py-2 text-[14px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
          >
            <option value="all">All</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 2: Question type & Party */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <label
            htmlFor="filter-type"
            title="Starred questions get an oral answer in the House, unstarred ones a written answer"
            className="block text-[12px] text-[#5C5B55] mb-1"
          >
            Question type
          </label>
          <select
            id="filter-type"
            value={filters.type}
            onChange={(e) => onUpdateFilter('type', e.target.value)}
            className="w-full bg-white border border-[#C8C2B4] rounded px-2.5 py-2 text-[14px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
          >
            <option value="all">All</option>
            <option value="Starred">Starred (oral)</option>
            <option value="Unstarred">Unstarred (written)</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-party" className="block text-[12px] text-[#5C5B55] mb-1">
            Party of asker
          </label>
          <select
            id="filter-party"
            value={filters.party}
            onChange={(e) => onUpdateFilter('party', e.target.value)}
            className="w-full bg-white border border-[#C8C2B4] rounded px-2.5 py-2 text-[14px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
          >
            <option value="all">All</option>
            {parties.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active filter remove buttons */}
      {activeChips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.onClear}
              className="bg-[#EFECE3] border border-[#C8C2B4] rounded px-2.5 py-1 text-[12.5px] text-[#1D1D1B] hover:bg-[#E4DFD3] cursor-pointer whitespace-nowrap"
            >
              {chip.label} &times;
            </button>
          ))}
        </div>
      )}

      {/* Status + Action Row */}
      <div className="mt-4 pt-3.5 pb-3.5 border-t border-[#D8D3C6] border-b border-b-[#1D1D1B] flex flex-wrap items-center justify-between gap-3">
        <div role="status" className="text-[13.5px] text-[#5C5B55] tabular-nums">
          {isActiveSearch ? (
            <>
              <strong className="font-semibold text-[#1D1D1B]">
                {formatIndianNumber(totalResults)}
              </strong>{' '}
              {totalResults === 1 ? 'question' : 'questions'} found
              {totalResults > 0 ? ` · showing 1–${shownCount}` : ''}
            </>
          ) : (
            <span>Pick a ministry, a scheme, or type a search to begin.</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="sort-select" className="text-[12.5px] text-[#5C5B55] flex items-center gap-1.5">
            <span>Sort</span>
            <select
              id="sort-select"
              value={filters.sort}
              onChange={(e) =>
                onUpdateFilter('sort', e.target.value as SearchFilters['sort'])
              }
              className="bg-white border border-[#C8C2B4] rounded px-2.5 py-1.5 text-[13px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
            >
              <option value="best">Best match</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>

          <button
            type="button"
            onClick={onDownloadCsv}
            disabled={!isActiveSearch || totalResults === 0}
            className="bg-white border border-[#C8C2B4] rounded px-3 py-1.5 text-[13px] text-[#1D1D1B] hover:bg-[#EFECE3] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            Download CSV
          </button>
          <button
            type="button"
            onClick={onCopyLink}
            className="bg-white border border-[#C8C2B4] rounded px-3 py-1.5 text-[13px] text-[#1D1D1B] hover:bg-[#EFECE3] cursor-pointer whitespace-nowrap"
          >
            {copyFeedback ? 'Copied link' : 'Copy link'}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="bg-white border border-[#C8C2B4] rounded px-3 py-1.5 text-[13px] text-[#1D1D1B] hover:bg-[#EFECE3] cursor-pointer whitespace-nowrap"
          >
            Reset
          </button>
        </div>
      </div>
    </section>
  );
};
