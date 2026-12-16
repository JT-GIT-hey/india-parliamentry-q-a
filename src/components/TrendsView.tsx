import React, { useMemo, useState } from 'react';
import type { StateArchiveRecord } from '../types/parliament';
import { computeTrendsData } from '../utils/analytics';
import { formatIndianNumber } from '../utils/searchEngine';

interface TrendsViewProps {
  states: StateArchiveRecord[];
  onFilterByMinistryAndState: (ministry: string, stateName?: string) => void;
}

export const TrendsView: React.FC<TrendsViewProps> = ({
  states,
  onFilterByMinistryAndState,
}) => {
  const [selectedStateId, setSelectedStateId] = useState<string>('all');
  const [showMode, setShowMode] = useState<'share' | 'count'>('share');
  const [orderBy, setOrderBy] = useState<'change' | 'share'>('change');

  const trends = useMemo(
    () => computeTrendsData(states, selectedStateId, orderBy),
    [states, selectedStateId, orderBy]
  );

  const selectedStateName =
    selectedStateId === 'all'
      ? 'All India'
      : states.find((s) => s.id === selectedStateId)?.name || 'All India';

  const maxShareScale = useMemo(() => {
    const allShares = trends.rows.flatMap((r) => [
      r.share16,
      r.share17,
      r.share18,
      r.indiaShare16,
      r.indiaShare17,
      r.indiaShare18,
    ]);
    return Math.max(...allShares, 10);
  }, [trends.rows]);

  return (
    <div className="max-w-[920px] mx-auto px-5 py-6">
      {/* Controls */}
      <section aria-label="Choose what to show">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="trends-state-select" className="block text-[12px] text-[#5C5B55] mb-1">
              State (where the asking MP was elected)
            </label>
            <select
              id="trends-state-select"
              value={selectedStateId}
              onChange={(e) => setSelectedStateId(e.target.value)}
              className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
            >
              <option value="all">All India</option>
              {[...states]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="trends-show-select" className="block text-[12px] text-[#5C5B55] mb-1">
              Show
            </label>
            <select
              id="trends-show-select"
              value={showMode}
              onChange={(e) => setShowMode(e.target.value as 'share' | 'count')}
              className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
            >
              <option value="share">Share of the state&apos;s questions</option>
              <option value="count">Number of questions</option>
            </select>
          </div>

          <div>
            <label htmlFor="trends-order-select" className="block text-[12px] text-[#5C5B55] mb-1">
              Order by
            </label>
            <select
              id="trends-order-select"
              value={orderBy}
              onChange={(e) => setOrderBy(e.target.value as 'change' | 'share')}
              className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
            >
              <option value="change">Biggest change</option>
              <option value="share">Largest share</option>
            </select>
          </div>
        </div>

        <p className="mt-3 font-serif-editorial italic text-[14px] text-[#1D1D1B]">
          {selectedStateName}:{' '}
          <span className="tabular-nums">{formatIndianNumber(trends.totals[16])}</span> questions in
          the 16th, <span className="tabular-nums">{formatIndianNumber(trends.totals[17])}</span> in
          the 17th, <span className="tabular-nums">{formatIndianNumber(trends.totals[18])}</span> in
          the 18th.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-[12.5px] text-[#5C5B55]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 bg-[#1D4B34]" aria-hidden="true" />
            Dark bar: the state.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3.5 h-0.5 bg-[#9A3412]" aria-hidden="true" />
            Red tick: the same ministry&apos;s share of all Lok Sabha questions in that term.
          </span>
        </div>
      </section>

      {/* Biggest risers and fallers */}
      <section aria-label="Biggest risers and fallers" className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h3 className="text-[12px] font-semibold tracking-wider text-[#5C5B55] uppercase pb-2 border-b border-[#D8D3C6]">
            Asked about more, 16th to 18th
          </h3>
          <ul className="divide-y divide-[#D8D3C6]">
            {trends.risers.map((r) => (
              <li key={r.ministry} className="py-2.5 flex items-baseline justify-between gap-3">
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onFilterByMinistryAndState(
                        r.ministry,
                        selectedStateId === 'all' ? undefined : selectedStateName
                      )
                    }
                    className="text-[14.5px] text-[#1D1D1B] hover:text-[#1D4B34] hover:underline text-left cursor-pointer"
                  >
                    {r.ministry}
                  </button>
                  <div className="text-[12px] text-[#5C5B55] font-mono-tabular">
                    {r.share16.toFixed(1)}% to {r.share18.toFixed(1)}%
                  </div>
                </div>
                <span className="font-mono-tabular text-[13.5px] font-semibold text-[#1D4B34] shrink-0">
                  +{r.deltaPts.toFixed(1)} pts
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-[12px] font-semibold tracking-wider text-[#5C5B55] uppercase pb-2 border-b border-[#D8D3C6]">
            Asked about less, 16th to 18th
          </h3>
          <ul className="divide-y divide-[#D8D3C6]">
            {trends.fallers.map((r) => (
              <li key={r.ministry} className="py-2.5 flex items-baseline justify-between gap-3">
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onFilterByMinistryAndState(
                        r.ministry,
                        selectedStateId === 'all' ? undefined : selectedStateName
                      )
                    }
                    className="text-[14.5px] text-[#1D1D1B] hover:text-[#1D4B34] hover:underline text-left cursor-pointer"
                  >
                    {r.ministry}
                  </button>
                  <div className="text-[12px] text-[#5C5B55] font-mono-tabular">
                    {r.share16.toFixed(1)}% to {r.share18.toFixed(1)}%
                  </div>
                </div>
                <span className="font-mono-tabular text-[13.5px] font-semibold text-[#85351A] shrink-0">
                  {r.deltaPts.toFixed(1)} pts
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Ministry by ministry small multiples */}
      <section aria-label="Ministry by ministry" className="mt-9 pt-6 border-t border-[#D8D3C6]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-8">
          {trends.rows.map((row) => {
            const maxLocalCount = Math.max(row.count16, row.count17, row.count18, 1);
            const terms = [
              { label: '16th', share: row.share16, india: row.indiaShare16, count: row.count16 },
              { label: '17th', share: row.share17, india: row.indiaShare17, count: row.count17 },
              { label: '18th', share: row.share18, india: row.indiaShare18, count: row.count18 },
            ];

            return (
              <figure key={row.ministry} className="min-w-0">
                <figcaption className="flex items-baseline justify-between gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() =>
                      onFilterByMinistryAndState(
                        row.ministry,
                        selectedStateId === 'all' ? undefined : selectedStateName
                      )
                    }
                    className="text-[13.5px] font-semibold text-[#1D1D1B] hover:text-[#1D4B34] hover:underline truncate text-left cursor-pointer"
                  >
                    {row.ministry}
                  </button>
                  <span className="font-mono-tabular text-[12px] text-[#5C5B55] shrink-0">
                    {row.deltaPts >= 0 ? `+${row.deltaPts.toFixed(1)}` : row.deltaPts.toFixed(1)} pts
                  </span>
                </figcaption>

                <div
                  role="img"
                  aria-label={`${row.ministry}: 16th Lok Sabha ${row.share16.toFixed(
                    1
                  )}%, 17th Lok Sabha ${row.share17.toFixed(
                    1
                  )}%, 18th Lok Sabha ${row.share18.toFixed(1)}%`}
                  className="grid grid-cols-3 gap-3 items-end h-[118px] pt-5 border-b border-[#D8D3C6]"
                >
                  {terms.map((t) => {
                    const barPct =
                      showMode === 'share'
                        ? Math.max(4, Math.min(100, (t.share / maxShareScale) * 100))
                        : Math.max(4, Math.min(100, (t.count / maxLocalCount) * 100));
                    const tickPct = Math.max(
                      4,
                      Math.min(100, (t.india / maxShareScale) * 100)
                    );

                    return (
                      <div key={t.label} className="flex flex-col items-center justify-end h-full">
                        <div className="relative w-full h-[76px] flex items-end justify-center">
                          <div
                            className="w-full bg-[#1D4B34] transition-all"
                            style={{ height: `${barPct}%` }}
                          />
                          {showMode === 'share' && (
                            <div
                              title={`All India: ${t.india.toFixed(1)}%`}
                              className="absolute left-[-3px] right-[-3px] h-[2px] bg-[#9A3412]"
                              style={{ bottom: `${tickPct}%` }}
                            />
                          )}
                          <span
                            className="absolute font-mono-tabular text-[11px] font-semibold text-[#1D1D1B]"
                            style={{ bottom: `calc(${barPct}% + 4px)` }}
                          >
                            {showMode === 'share'
                              ? `${t.share.toFixed(1)}%`
                              : formatIndianNumber(t.count)}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#5C5B55] mt-1">{t.label}</span>
                      </div>
                    );
                  })}
                </div>
              </figure>
            );
          })}
        </div>
      </section>

      {/* How to read this */}
      <section className="mt-10 pt-6 border-t border-[#1D1D1B] space-y-3 font-serif-editorial text-[15px] leading-relaxed text-[#1D1D1B] max-w-[70ch]">
        <h2 className="font-serif-editorial text-[22px] font-bold">How to read this</h2>
        <p>
          Each panel is one ministry. The three bars are the 16th (July 2014 to 2019), 17th (2019
          to 2024) and 18th Lok Sabha (June 2024 to the latest record). The red tick on each bar is
          the same ministry&apos;s share of all Lok Sabha questions in that term, so you can see
          whether the state sits above or below the country.
        </p>
      </section>
    </div>
  );
};
