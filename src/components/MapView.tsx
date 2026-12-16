import React, { useMemo, useState } from 'react';
import type { MapMeasure, MapTab, StateArchiveRecord } from '../types/parliament';
import { INDIA_MAP_SHAPES } from '../data/indiaMapPaths';
import { computeStateDetails, computeStateMapMetrics } from '../utils/analytics';
import { formatIndianNumber } from '../utils/searchEngine';

interface MapViewProps {
  states: StateArchiveRecord[];
  onFilterByState: (stateName: string) => void;
  onFilterByStateAndMinistry: (stateName: string, ministry: string) => void;
  onSelectMp: (mpName: string) => void;
}

const HEARTLAND_MINISTRIES = [
  'Health and Family Welfare',
  'Railways',
  'Education',
  'Finance',
  'Agriculture and Farmers Welfare',
  'Housing and Urban Affairs',
  'Road Transport and Highways',
  'Environment, Forest and Climate Change',
  'Home Affairs',
  'Labour and Employment',
];

function interpolateGreen(intensity: number): string {
  // Subtle archival cream-sage to deep forest ink (#E6EFE9 -> #14432B)
  const clamped = Math.max(0, Math.min(1, intensity));
  const r = Math.round(230 - clamped * (230 - 20));
  const g = Math.round(239 - clamped * (239 - 67));
  const b = Math.round(233 - clamped * (233 - 43));
  return `rgb(${r}, ${g}, ${b})`;
}

const CLUSTER_COLORS: Record<string, string> = {
  'Infrastructure & Industry': '#1D4B34',
  'Agrarian & Rural Welfare': '#52796F',
  'Coastal, Health & Services': '#85351A',
  'Border & Special Category': '#9C7A3C',
};

export const MapView: React.FC<MapViewProps> = ({
  states,
  onFilterByState,
  onFilterByStateAndMinistry,
  onSelectMp,
}) => {
  const [activeTab, setActiveTab] = useState<MapTab>('volume');
  const [termFilter, setTermFilter] = useState<'all' | '16' | '17' | '18'>('all');
  const [measure, setMeasure] = useState<MapMeasure>('per_seat');
  const [selectedMinistry, setSelectedMinistry] = useState('Health and Family Welfare');
  const [selectedStateId, setSelectedStateId] = useState<string>('maharashtra');
  const [hoveredStateId, setHoveredStateId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const metrics = useMemo(
    () => computeStateMapMetrics(states, activeTab, termFilter, measure, selectedMinistry),
    [states, activeTab, termFilter, measure, selectedMinistry]
  );

  const metricById = useMemo(() => {
    const map = new Map<string, (typeof metrics)[number]>();
    for (const m of metrics) map.set(m.id, m);
    return map;
  }, [metrics]);

  const selectedStateRecord = useMemo(
    () => states.find((s) => s.id === selectedStateId) || states[0],
    [states, selectedStateId]
  );

  const details = useMemo(
    () => computeStateDetails(selectedStateRecord, states, termFilter),
    [selectedStateRecord, states, termFilter]
  );

  const hoveredMetric = hoveredStateId ? metricById.get(hoveredStateId) : null;

  const sortedTableRows = useMemo(() => {
    return [...states].sort((a, b) => {
      const va = metricById.get(a.id)?.value || 0;
      const vb = metricById.get(b.id)?.value || 0;
      return vb - va;
    });
  }, [states, metricById]);

  return (
    <div className="max-w-[920px] mx-auto px-5 py-6">
      {/* Sub-view tabs */}
      <section aria-label="Choose what to show">
        <div
          role="tablist"
          aria-label="View"
          className="inline-grid grid-cols-2 sm:grid-cols-4 border border-[#1D1D1B]"
        >
          {(
            [
              { id: 'volume', label: 'How much is asked' },
              { id: 'clusters', label: 'What states ask about' },
              { id: 'heartland', label: "One ministry's heartland" },
              { id: 'sitting', label: 'Sitting MPs' },
            ] as Array<{ id: MapTab; label: string }>
          ).map((tab, idx) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                idx > 0 ? 'border-t sm:border-t-0 sm:border-l border-[#1D1D1B]' : ''
              } ${
                activeTab === tab.id
                  ? 'bg-[#1D1D1B] text-[#F8F6F0]'
                  : 'bg-white text-[#1D1D1B] hover:bg-[#EFECE3]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Selectors */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="map-term-select" className="block text-[12px] text-[#5C5B55] mb-1">
              Lok Sabha
            </label>
            <select
              id="map-term-select"
              value={termFilter}
              disabled={activeTab === 'sitting'}
              onChange={(e) => setTermFilter(e.target.value as 'all' | '16' | '17' | '18')}
              className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B] disabled:opacity-50"
            >
              <option value="all">All (2014 onwards)</option>
              <option value="16">16th (2014 to 2019)</option>
              <option value="17">17th (2019 to 2024)</option>
              <option value="18">18th (2024 onwards)</option>
            </select>
          </div>

          {activeTab === 'heartland' ? (
            <div>
              <label htmlFor="map-ministry-select" className="block text-[12px] text-[#5C5B55] mb-1">
                Ministry
              </label>
              <select
                id="map-ministry-select"
                value={selectedMinistry}
                onChange={(e) => setSelectedMinistry(e.target.value)}
                className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
              >
                {HEARTLAND_MINISTRIES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="map-measure-select" className="block text-[12px] text-[#5C5B55] mb-1">
                Measure
              </label>
              <select
                id="map-measure-select"
                value={measure}
                disabled={activeTab === 'clusters' || activeTab === 'sitting'}
                onChange={(e) => setMeasure(e.target.value as MapMeasure)}
                className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B] disabled:opacity-50"
              >
                <option value="per_seat">Questions per seat</option>
                <option value="per_million">Questions per million people</option>
                <option value="total">Total questions</option>
                <option value="per_mp">Questions per MP who asked</option>
              </select>
            </div>
          )}
        </div>

        <p className="mt-3 font-serif-editorial italic text-[13.5px] text-[#5C5B55] leading-relaxed">
          {activeTab === 'heartland'
            ? `Ratio compares each state's share of questions to ${selectedMinistry} against the national share (1.0× = national average).`
            : activeTab === 'clusters'
            ? 'States are grouped by the ministry mix their MPs return to most consistently across terms.'
            : activeTab === 'sitting'
            ? '18th Lok Sabha sitting MPs by state, shaded by questions asked per seat.'
            : 'Colours show the chosen measure. Darker means more. Click a state, or pick it from the table below.'}
        </p>
      </section>

      {/* Map + Details Split */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: SVG Map */}
        <figure id="mapfig" className="lg:col-span-7 bg-white border border-[#D8D3C6] p-3 relative">
          <div className="overflow-hidden relative bg-[#FAF8F4] border border-[#EFECE3]">
            <svg
              viewBox="0 0 700 786"
              role="group"
              aria-label="Map of India"
              className="w-full h-auto block transition-transform duration-200"
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            >
              {INDIA_MAP_SHAPES.map((shape) => {
                const metric = metricById.get(shape.id);
                const isSelected = shape.id === selectedStateId;
                const isHovered = shape.id === hoveredStateId;
                const stateRec = states.find((s) => s.id === shape.id);

                const fill =
                  activeTab === 'clusters' && stateRec
                    ? CLUSTER_COLORS[stateRec.clusterLabel] || '#52796F'
                    : interpolateGreen(metric?.intensity ?? 0.3);

                const commonProps = {
                  fill,
                  stroke: isSelected ? '#1D1D1B' : isHovered ? '#1D1D1B' : '#FFFFFF',
                  strokeWidth: isSelected ? 2.5 : isHovered ? 2 : 1.2,
                  className: 'cursor-pointer transition-opacity',
                  onClick: () => setSelectedStateId(shape.id),
                  onMouseEnter: () => setHoveredStateId(shape.id),
                  onMouseLeave: () => setHoveredStateId(null),
                  tabIndex: 0,
                  role: 'button' as const,
                  'aria-label': `${shape.name}: ${metric?.displayValue || ''}`,
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedStateId(shape.id);
                    }
                  },
                };

                if (shape.kind === 'circle') {
                  return (
                    <circle
                      key={shape.id}
                      cx={shape.cx}
                      cy={shape.cy}
                      r={shape.r}
                      {...commonProps}
                    />
                  );
                }

                return <path key={shape.id} d={shape.d} {...commonProps} />;
              })}
            </svg>

            {/* Hover Tooltip */}
            {hoveredMetric && (
              <div className="absolute top-3 left-3 bg-[#1D1D1B] text-[#F8F6F0] px-3 py-1.5 text-xs pointer-events-none">
                <span className="font-semibold">{hoveredMetric.name}</span> &middot;{' '}
                <span className="font-mono-tabular">{hoveredMetric.displayValue}</span>{' '}
                <span className="text-[#D8D3C6]">({hoveredMetric.subtitle})</span>
              </div>
            )}

            {/* Zoom Controls */}
            <div className="absolute bottom-3 right-3 flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
                className="w-8 h-8 bg-white border border-[#1D1D1B] text-[#1D1D1B] font-bold hover:bg-[#EFECE3] cursor-pointer"
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                className="w-8 h-8 bg-white border border-[#1D1D1B] text-[#1D1D1B] font-bold hover:bg-[#EFECE3] cursor-pointer"
              >
                &minus;
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="h-8 px-2.5 bg-white border border-[#1D1D1B] text-xs font-medium text-[#1D1D1B] hover:bg-[#EFECE3] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          {activeTab !== 'clusters' && (
            <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-[#5C5B55]">
              <span>Lower</span>
              <div
                aria-hidden="true"
                className="flex-1 mx-3 h-2 border border-[#D8D3C6]"
                style={{
                  background: 'linear-gradient(to right, rgb(230,239,233), rgb(20,67,43))',
                }}
              />
              <span>Higher</span>
            </div>
          )}
        </figure>

        {/* Right: State Details Sidebar */}
        <aside
          aria-label="Details"
          className="lg:col-span-5 border-t-2 border-[#1D1D1B] pt-4 space-y-5"
        >
          <div>
            <div className="text-xs text-[#5C5B55]">{details.clusterLabel}</div>
            <h2 className="font-serif-editorial text-[26px] font-bold text-[#1D1D1B] leading-tight mt-0.5">
              {details.name}
            </h2>
            <div className="mt-2 grid grid-cols-3 gap-2 border-y border-[#D8D3C6] py-2.5 text-[12.5px]">
              <div>
                <div className="text-[#5C5B55]">Questions</div>
                <div className="font-mono-tabular font-semibold text-[#1D1D1B] text-[15px]">
                  {formatIndianNumber(details.totalQuestions)}
                </div>
              </div>
              <div>
                <div className="text-[#5C5B55]">LS Seats</div>
                <div className="font-mono-tabular font-semibold text-[#1D1D1B] text-[15px]">
                  {details.seats}
                </div>
              </div>
              <div>
                <div className="text-[#5C5B55]">Per seat</div>
                <div className="font-mono-tabular font-semibold text-[#1D1D1B] text-[15px]">
                  {details.questionsPerSeat.toFixed(1)}
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-2">
              Ministries asked most often
            </h3>
            <ul className="space-y-1.5 text-[13px]">
              {details.topMinistries.map((m) => (
                <li
                  key={m.ministry}
                  className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#D8D3C6] pb-1"
                >
                  <button
                    type="button"
                    onClick={() => onFilterByStateAndMinistry(details.name, m.ministry)}
                    className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline underline-offset-2 text-left cursor-pointer truncate"
                  >
                    {m.ministry}
                  </button>
                  <span className="font-mono-tabular text-xs text-[#5C5B55] shrink-0">
                    {m.stateSharePct.toFixed(1)}% ({m.overAskingRatio.toFixed(2)}&times;)
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-2">
              Frequent MPs from {details.name}
            </h3>
            <ul className="space-y-1.5 text-[13px]">
              {details.topMps.map((mp) => (
                <li key={mp.name} className="flex items-baseline justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMp(mp.name)}
                    className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] text-left cursor-pointer"
                  >
                    {mp.name}
                  </button>
                  <span className="text-xs text-[#5C5B55] tabular-nums shrink-0">
                    {mp.constituency} ({mp.party}) &middot; {formatIndianNumber(mp.questions)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => onFilterByState(details.name)}
            className="w-full bg-[#1D1D1B] text-[#F8F6F0] py-2 px-4 text-[13.5px] font-semibold hover:bg-[#33322E] cursor-pointer"
          >
            Search questions from {details.name}
          </button>
        </aside>
      </div>

      {/* State Summary Table */}
      <section aria-label="Table" className="mt-9 pt-6 border-t border-[#1D1D1B]">
        <h2 className="font-serif-editorial text-[22px] font-bold text-[#1D1D1B] mb-3">
          State-by-state table
        </h2>
        <div className="overflow-x-auto bg-white border border-[#D8D3C6]">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#1D1D1B] bg-[#EFECE3] text-[#1D1D1B]">
                <th className="py-2.5 px-3 font-semibold">State / UT</th>
                <th className="py-2.5 px-3 font-semibold text-right">Seats</th>
                <th className="py-2.5 px-3 font-semibold text-right">Active Metric</th>
                <th className="py-2.5 px-3 font-semibold">Profile</th>
                <th className="py-2.5 px-3 font-semibold text-right">Top MP</th>
              </tr>
            </thead>
            <tbody>
              {sortedTableRows.map((st) => {
                const metric = metricById.get(st.id);
                const activeRow = st.id === selectedStateId;
                return (
                  <tr
                    key={st.id}
                    className={`border-b border-[#EFECE3] hover:bg-[#FAF8F4] ${
                      activeRow ? 'bg-[#F4F0E5]' : ''
                    }`}
                  >
                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() => setSelectedStateId(st.id)}
                        className="font-medium text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer text-left"
                      >
                        {st.name}
                      </button>
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular text-[#5C5B55]">
                      {st.seats}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular font-medium text-[#1D1D1B]">
                      {metric?.displayValue}
                    </td>
                    <td className="py-2 px-3 text-[#5C5B55]">{st.clusterLabel}</td>
                    <td className="py-2 px-3 text-right text-[#1D1D1B]">{st.topSittingMp}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* How to read this */}
      <section className="mt-9 pt-6 border-t border-[#1D1D1B] space-y-3 font-serif-editorial text-[15px] leading-relaxed text-[#1D1D1B] max-w-[70ch]">
        <h2 className="font-serif-editorial text-[22px] font-bold">How to read this</h2>
        <p>
          A question is counted for a state when an MP from that state asked it. A question put by
          MPs from two states counts once for each. This shows who asks, not who is affected. Only
          the Lok Sabha is mapped, because the Rajya Sabha records do not give a state.
        </p>
        <p>
          Over-asking compares a state&apos;s share of questions to a ministry with the national
          share. 1.5&times; means one and a half times as much as the national rate.
        </p>
      </section>
    </div>
  );
};
