import React, { useEffect, useMemo, useState } from 'react';
import type { ArchiveMapData } from '../types/archive';
import { archiveClient } from '../utils/archiveClient';
import { formatIndianNumber } from '../utils/searchEngine';

interface TrendsViewProps {
  onFilterByMinistryAndState: (ministrySlug: string, stateName?: string) => void;
}

const TERMS = ['16', '17', '18'] as const;
const MIN_Q = 300;
const MIN_PANEL = 40;

const fmt = (n: number) => formatIndianNumber(n);
const pct = (x: number) => `${(100 * x).toFixed(x < 0.1 ? 1 : 0)}%`;
const ordn = (n: string) =>
  n + (n === '11' || n === '12' || n === '13' ? 'th' : ({ '1': 'st', '2': 'nd', '3': 'rd' }[n.slice(-1)] || 'th'));

export const TrendsView: React.FC<TrendsViewProps> = ({ onFilterByMinistryAndState }) => {
  const [mapData, setMapData] = useState<ArchiveMapData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [showMode, setShowMode] = useState<'share' | 'count'>('share');
  const [orderBy, setOrderBy] = useState<'move' | 'size'>('move');

  useEffect(() => {
    let cancelled = false;
    archiveClient
      .loadMapBundle()
      .then((res) => {
        if (!cancelled) setMapData(res.map);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to load trends data.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const computed = useMemo(() => {
    if (!mapData) return null;

    const nat: Record<string, Record<string, number>> = {};
    const natQ: Record<string, number> = {};
    for (const t of TERMS) {
      nat[t] = mapData.data[t]?.nat || {};
      natQ[t] = Object.values(nat[t]).reduce((a, b) => a + b, 0);
    }

    const stateOptions = Object.keys(mapData.data['16']?.states || {}).sort((a, b) =>
      a.localeCompare(b)
    );

    const totals = TERMS.map((t) =>
      selectedState === 'ALL' ? natQ[t] : mapData.data[t]?.states[selectedState]?.q || 0
    );

    const series = (slug: string) =>
      TERMS.map((t) => {
        const total =
          selectedState === 'ALL' ? natQ[t] : mapData.data[t]?.states[selectedState]?.q || 0;
        const count =
          selectedState === 'ALL'
            ? nat[t][slug] || 0
            : mapData.data[t]?.states[selectedState]?.m[slug] || 0;
        return {
          term: t,
          count,
          total,
          share: total ? count / total : 0,
          nat: natQ[t] ? (nat[t][slug] || 0) / natQ[t] : 0,
          exists: (nat[t][slug] || 0) > 0,
        };
      });

    const items = Object.keys(mapData.ministries)
      .map((slug) => {
        const s = series(slug);
        const totalCount = s.reduce((a, b) => a + b.count, 0);
        const chg = s[0].exists && s[2].exists ? s[2].share - s[0].share : null;
        const big = Math.max(...s.map((v) => v.share));
        return {
          slug,
          name: mapData.ministries[slug],
          s,
          totalCount,
          chg,
          big,
        };
      })
      .filter((x) => x.totalCount >= MIN_PANEL);

    const movable = items.filter((x): x is typeof x & { chg: number } => x.chg !== null);
    const risers = [...movable]
      .sort((a, b) => b.chg - a.chg)
      .slice(0, 4)
      .filter((x) => x.chg > 0.003);
    const fallers = [...movable]
      .sort((a, b) => a.chg - b.chg)
      .slice(0, 4)
      .filter((x) => x.chg < -0.003);

    const sortedPanels = [...items].sort((a, b) =>
      orderBy === 'size'
        ? b.big - a.big
        : Math.abs(b.chg ?? 0) - Math.abs(a.chg ?? 0) || b.big - a.big
    );

    return {
      stateOptions,
      totals,
      risers,
      fallers,
      panels: sortedPanels.slice(0, 24),
    };
  }, [mapData, selectedState, orderBy]);

  if (loadError) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-10 text-[15px] text-[#85351A]">
        Could not load trends data: {loadError}
      </div>
    );
  }

  if (!mapData || !computed) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-10 text-[15px] text-[#5C5B55] italic">
        Loading 16th to 18th Lok Sabha ministry trends…
      </div>
    );
  }

  const stateLabel = selectedState === 'ALL' ? 'India' : selectedState;
  const lowSampleWarning =
    selectedState !== 'ALL' && (computed.totals[0] < MIN_Q || computed.totals[2] < MIN_Q);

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
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
            >
              <option value="ALL">All India</option>
              {computed.stateOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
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
              onChange={(e) => setOrderBy(e.target.value as 'move' | 'size')}
              className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
            >
              <option value="move">Biggest change</option>
              <option value="size">Largest share</option>
            </select>
          </div>
        </div>

        <p className="mt-3 font-serif-editorial italic text-[14px] text-[#1D1D1B]">
          {stateLabel}:{' '}
          {computed.totals
            .map((n, i) => `${fmt(n)} questions in the ${ordn(TERMS[i])}`)
            .join(', ')}
          .
          {lowSampleWarning &&
            ' Fewer than 300 questions in at least one term, so read the shares with care.'}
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
          {computed.risers.length > 0 ? (
            <ul className="divide-y divide-[#D8D3C6]">
              {computed.risers.map((r) => (
                <li key={r.slug} className="py-2.5 flex items-baseline justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        onFilterByMinistryAndState(
                          r.slug,
                          selectedState === 'ALL' ? undefined : selectedState
                        )
                      }
                      className="text-[14.5px] text-[#1D1D1B] hover:text-[#1D4B34] hover:underline text-left cursor-pointer"
                    >
                      {r.name}
                    </button>
                    <div className="text-[12px] text-[#5C5B55] font-mono-tabular">
                      {pct(r.s[0].share)} to {pct(r.s[2].share)}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[13.5px] font-semibold text-[#1D4B34] shrink-0">
                    +{(100 * r.chg).toFixed(1)} pts
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-[13px] text-[#5C5B55]">None above 0.3 points.</p>
          )}
        </div>

        <div>
          <h3 className="text-[12px] font-semibold tracking-wider text-[#5C5B55] uppercase pb-2 border-b border-[#D8D3C6]">
            Asked about less, 16th to 18th
          </h3>
          {computed.fallers.length > 0 ? (
            <ul className="divide-y divide-[#D8D3C6]">
              {computed.fallers.map((r) => (
                <li key={r.slug} className="py-2.5 flex items-baseline justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        onFilterByMinistryAndState(
                          r.slug,
                          selectedState === 'ALL' ? undefined : selectedState
                        )
                      }
                      className="text-[14.5px] text-[#1D1D1B] hover:text-[#1D4B34] hover:underline text-left cursor-pointer"
                    >
                      {r.name}
                    </button>
                    <div className="text-[12px] text-[#5C5B55] font-mono-tabular">
                      {pct(r.s[0].share)} to {pct(r.s[2].share)}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[13.5px] font-semibold text-[#85351A] shrink-0">
                    {(100 * r.chg).toFixed(1)} pts
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-[13px] text-[#5C5B55]">None above 0.3 points.</p>
          )}
        </div>
      </section>

      {/* Ministry by ministry small multiples */}
      <section aria-label="Ministry by ministry" className="mt-9 pt-6 border-t border-[#D8D3C6]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-8">
          {computed.panels.map((row) => {
            const vals = row.s.map((x) => (showMode === 'share' ? x.share : x.count));
            const nats = row.s.map((x) => x.nat);
            const mx = Math.max(...vals, ...(showMode === 'share' ? nats : [0]), 1e-9);
            const W = 300;
            const H = 150;
            const top = 22;
            const base = 118;
            const bh = base - top;
            const bw = 56;
            const gap = 30;
            const x0 = 30;

            return (
              <figure key={row.slug} className="min-w-0">
                <figcaption className="flex items-baseline justify-between gap-2 mb-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onFilterByMinistryAndState(
                        row.slug,
                        selectedState === 'ALL' ? undefined : selectedState
                      )
                    }
                    className="text-[13.5px] font-semibold text-[#1D1D1B] hover:text-[#1D4B34] hover:underline truncate text-left cursor-pointer"
                  >
                    {row.name}
                  </button>
                  {row.chg !== null && (
                    <span className="font-mono-tabular text-[12px] text-[#5C5B55] shrink-0">
                      {row.chg > 0 ? '+' : ''}
                      {(100 * row.chg).toFixed(1)} pts
                    </span>
                  )}
                </figcaption>

                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  role="img"
                  aria-label={`${row.name}: ${row.s
                    .map(
                      (x, i) =>
                        `${ordn(TERMS[i])} Lok Sabha ${
                          x.exists
                            ? showMode === 'share'
                              ? pct(x.share)
                              : fmt(x.count)
                            : 'ministry did not exist'
                        }`
                    )
                    .join(', ')}`}
                  className="w-full h-auto"
                >
                  {row.s.map((x, i) => {
                    const bx = x0 + i * (bw + gap);
                    const faded = x.total < MIN_Q && selectedState !== 'ALL';
                    const h = Math.max(2, (bh * vals[i]) / mx);
                    const ty = base - (bh * x.nat) / mx;
                    return (
                      <g key={x.term}>
                        {!x.exists ? (
                          <>
                            <text
                              x={bx + bw / 2}
                              y={base - 30}
                              textAnchor="middle"
                              fontSize="11"
                              fill="#5C5B55"
                            >
                              not a
                            </text>
                            <text
                              x={bx + bw / 2}
                              y={base - 16}
                              textAnchor="middle"
                              fontSize="11"
                              fill="#5C5B55"
                            >
                              ministry
                            </text>
                          </>
                        ) : (
                          <>
                            <rect
                              x={bx}
                              y={base - h}
                              width={bw}
                              height={h}
                              fill="#1D4B34"
                              fillOpacity={faded ? 0.45 : 1}
                            >
                              <title>
                                {`${ordn(TERMS[i])} Lok Sabha: ${fmt(x.count)} of ${fmt(
                                  x.total
                                )} questions (${pct(x.share)}); all India ${pct(x.nat)}`}
                              </title>
                            </rect>
                            <text
                              x={bx + bw / 2}
                              y={base - h - 5}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="600"
                              fill="#1D1D1B"
                            >
                              {showMode === 'share' ? pct(x.share) : fmt(x.count)}
                            </text>
                            {showMode === 'share' && (
                              <line
                                x1={bx - 5}
                                x2={bx + bw + 5}
                                y1={ty}
                                y2={ty}
                                stroke="#9A3412"
                                strokeWidth="2.2"
                              />
                            )}
                          </>
                        )}
                        <text
                          x={bx + bw / 2}
                          y={base + 16}
                          textAnchor="middle"
                          fontSize="11"
                          fill="#5C5B55"
                        >
                          {ordn(TERMS[i])}
                        </text>
                      </g>
                    );
                  })}
                  <line x1={x0 - 8} x2={W - 10} y1={base} y2={base} stroke="#C8C2B4" strokeWidth="1" />
                </svg>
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
