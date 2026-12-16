import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ArchiveGeoData,
  ArchiveHouse,
  ArchiveMapData,
  MapCluster,
  MapScopeData,
} from '../types/archive';
import { archiveClient } from '../utils/archiveClient';
import { formatIndianNumber } from '../utils/searchEngine';

type MapTab = 'volume' | 'clusters' | 'heartland' | 'sitting';
type MapMeasure = 'qps' | 'qpm' | 'q' | 'qpmp';
type TermScope = 'all' | '16' | '17' | '18';

interface MapViewProps {
  onFilterByState: (stateName: string) => void;
  onFilterByMinistry: (ministrySlug: string, stateName?: string) => void;
  onSelectMp: (house: ArchiveHouse, mpId: string) => void;
}

const SEQ = ['#e5efe8', '#b9d6c4', '#82b698', '#4a8a67', '#1f4d36'];
const LQC = ['#ece9de', '#f1e3dc', '#e4bfae', '#d08e75', '#b4573a', '#8a3b2a'];
const GRP = ['#b8c4a8', '#8a3b2a', '#2b5f8a'];
const NONE = '#e3dfd2';
const LQCUT = [1, 1.25, 1.5, 2, 3];
const LQLAB = [
  'below the national share',
  '1 to 1.25 times',
  '1.25 to 1.5',
  '1.5 to 2',
  '2 to 3',
  'over 3 times',
];

const fmt = (n: number) => formatIndianNumber(Math.round(n));
const f1 = (n: number) =>
  Number(n).toLocaleString('en-IN', { maximumFractionDigits: 1 });
const pct = (x: number) => (x < 1 ? Number(x).toFixed(2) : f1(x)) + '%';
const niceState = (s: string) =>
  s
    .replace('Dadra and Nagar Haveli and Daman and Diu', 'Dadra & Nagar Haveli and Daman & Diu')
    .replace('Andaman and Nicobar Islands', 'Andaman & Nicobar Islands');

function cuts(vals: number[], n: number): number[] {
  if (!vals.length) return [];
  const v = [...vals].sort((a, b) => a - b);
  return Array.from({ length: n - 1 }, (_, i) => v[Math.floor((v.length * (i + 1)) / n)]);
}

function bin(v: number, c: number[]): number {
  let i = 0;
  while (i < c.length && v > c[i]) i++;
  return i;
}

function rangeLabels(c: number[], mx: number, fmtf: (v: number) => string): string[] {
  if (!c.length) return [];
  const t = [0, ...c, mx];
  return t
    .slice(0, -1)
    .map((_, i) =>
      i === 0
        ? `up to ${fmtf(t[1])}`
        : i === t.length - 2
        ? `over ${fmtf(t[i])}`
        : `${fmtf(t[i])} to ${fmtf(t[i + 1])}`
    );
}

function andList(a: string[]): string {
  return a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || '';
}

export const MapView: React.FC<MapViewProps> = ({
  onFilterByState,
  onFilterByMinistry,
  onSelectMp,
}) => {
  const [bundle, setBundle] = useState<{ geo: ArchiveGeoData; map: ArchiveMapData } | null>(null);
  const [loadError, setLoadError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<MapTab>('volume');
  const [termScope, setTermScope] = useState<TermScope>('all');
  const [measure, setMeasure] = useState<MapMeasure>('qps');
  const [selectedMinistry, setSelectedMinistry] = useState<string>('');
  const [selectedState, setSelectedState] = useState<string>('Maharashtra');
  const [selectedPc, setSelectedPc] = useState<number>(-1);
  const [hoverInfo, setHoverInfo] = useState<{
    title: string;
    subtitle: string;
    x: number;
    y: number;
  } | null>(null);
  const [viewBox, setViewBox] = useState<[number, number, number, number]>([0, 0, 700, 786]);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const statePathRefs = useRef<Record<string, SVGPathElement | null>>({});
  const animRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    archiveClient
      .loadMapBundle()
      .then((res) => {
        if (cancelled) return;
        setBundle(res);
        const nat = res.map.data.all.nat || {};
        const sorted = Object.entries(nat).sort((a, b) => b[1] - a[1]);
        const defMin = sorted.find(([sl]) => sl === 'development-of-north-eastern-region')
          ? 'development-of-north-eastern-region'
          : sorted[0]?.[0] || '';
        setSelectedMinistry((prev) => prev || defMin);
        const parts = res.geo.viewBox.split(' ').map(Number) as [number, number, number, number];
        if (parts.length === 4) setViewBox(parts);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to load map data.');
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(animRef.current);
    };
  }, []);

  const defaultViewBox = useMemo<[number, number, number, number]>(() => {
    if (!bundle) return [0, 0, 700, 786];
    const parts = bundle.geo.viewBox.split(' ').map(Number);
    return parts.length === 4 ? [parts[0], parts[1], parts[2], parts[3]] : [0, 0, 700, 786];
  }, [bundle]);

  const animateViewBox = (target: [number, number, number, number], instant = false) => {
    cancelAnimationFrame(animRef.current);
    if (instant) {
      setViewBox(target);
      return;
    }
    const startBox = [...viewBox] as [number, number, number, number];
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 320);
      const ease = 1 - Math.pow(1 - k, 3);
      setViewBox([
        startBox[0] + (target[0] - startBox[0]) * ease,
        startBox[1] + (target[1] - startBox[1]) * ease,
        startBox[2] + (target[2] - startBox[2]) * ease,
        startBox[3] + (target[3] - startBox[3]) * ease,
      ]);
      if (k < 1) {
        animRef.current = requestAnimationFrame(step);
      }
    };
    animRef.current = requestAnimationFrame(step);
  };

  const zoomToState = (stateName: string) => {
    const pathEl = statePathRefs.current[stateName];
    if (!pathEl) return;
    const bb = pathEl.getBBox();
    const ratio = defaultViewBox[2] / defaultViewBox[3];
    const pad = Math.max(bb.width, bb.height * ratio) * 0.14;
    let w = bb.width + 2 * pad;
    let h = w / ratio;
    if (h < bb.height + 2 * pad) {
      h = bb.height + 2 * pad;
      w = h * ratio;
    }
    animateViewBox([bb.x + bb.width / 2 - w / 2, bb.y + bb.height / 2 - h / 2, w, h]);
  };

  const zoomBy = (factor: number) => {
    const cx = viewBox[0] + viewBox[2] / 2;
    const cy = viewBox[1] + viewBox[3] / 2;
    const w = Math.min(defaultViewBox[2], Math.max(80, viewBox[2] / factor));
    const h = Math.min(defaultViewBox[3], Math.max(90, viewBox[3] / factor));
    animateViewBox([cx - w / 2, cy - h / 2, w, h]);
  };

  const scopeData: MapScopeData | null = useMemo(() => {
    if (!bundle) return null;
    return bundle.map.data[termScope] || bundle.map.data.all;
  }, [bundle, termScope]);

  const ministryList = useMemo(() => {
    if (!bundle) return [];
    const nat = bundle.map.data.all.nat || {};
    return Object.entries(nat)
      .sort((a, b) => b[1] - a[1])
      .map(([slug, count]) => ({
        slug,
        name: bundle.map.ministries[slug] || slug,
        count,
      }));
  }, [bundle]);

  const groupLabel = (c: MapCluster | undefined): string => {
    if (!c || !bundle) return '';
    if (!c.over.length || c.over[0][1] < 2) return 'No distinctive pattern';
    return andList(c.over.slice(0, 3).map(([sl]) => bundle.map.ministries[sl] || sl));
  };

  const stValue = (s: string): number | null => {
    if (!scopeData) return null;
    const e = scopeData.states[s];
    if (!e || !e.q) return null;
    if (activeTab === 'heartland') {
      const h = e.hm && e.hm[selectedMinistry];
      return h ? h[1] : null;
    }
    if (measure === 'qpm') return e.qpm ?? null;
    if (measure === 'qpmp') return e.mps ? e.q / e.mps : null;
    return e[measure] ?? null;
  };

  const paintState = useMemo(() => {
    if (!bundle || !scopeData) {
      return {
        fills: {} as Record<string, string>,
        pcFills: [] as string[],
        legend: [] as Array<[string, string]>,
      };
    }

    const fills: Record<string, string> = {};
    const pcFills: string[] = [];
    const legend: Array<[string, string]> = [];
    const stateKeys = Object.keys(bundle.geo.states);

    if (activeTab === 'volume') {
      const vals = stateKeys.map(stValue).filter((v): v is number => v !== null);
      const c = cuts(vals, 5);
      const mx = vals.length ? Math.max(...vals) : 0;
      const lf = measure === 'q' ? fmt : f1;
      rangeLabels(c, mx, lf).forEach((l, i) => legend.push([SEQ[i], l]));
      legend.push([NONE, 'no questions']);
      for (const s of stateKeys) {
        const v = stValue(s);
        fills[s] = v === null ? NONE : SEQ[bin(v, c)];
      }
    } else if (activeTab === 'clusters') {
      scopeData.clusters.forEach((cl, i) => {
        legend.push([GRP[i % GRP.length], `${groupLabel(cl)} (${cl.states.length} states)`]);
      });
      legend.push([NONE, 'fewer than 300 questions, not grouped']);
      for (const s of stateKeys) {
        const e = scopeData.states[s];
        fills[s] = e && e.cl != null ? GRP[e.cl % GRP.length] : NONE;
      }
    } else if (activeTab === 'heartland') {
      LQLAB.forEach((l, i) => legend.push([LQC[i], l]));
      legend.push([NONE, 'fewer than 10 questions']);
      for (const s of stateKeys) {
        const v = stValue(s);
        fills[s] = v === null ? NONE : LQC[bin(v, LQCUT)];
      }
    } else {
      const vals = bundle.map.pcs
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((p) => p[0])
        .filter((v) => v > 0);
      const c = cuts(vals, 5);
      const mx = vals.length ? Math.max(...vals) : 0;
      rangeLabels(c, mx, fmt).forEach((l, i) => legend.push([SEQ[i], l]));
      legend.push([NONE, 'no match or no questions']);
      for (let j = 0; j < bundle.geo.pcs.length; j++) {
        const m = bundle.map.pcs[j];
        pcFills[j] = m && m[0] > 0 ? SEQ[bin(m[0], c)] : NONE;
      }
    }

    return { fills, pcFills, legend };
  }, [bundle, scopeData, activeTab, measure, selectedMinistry]);

  const handleStateClick = (s: string) => {
    setSelectedPc(-1);
    if (activeTab === 'sitting') {
      setSelectedState(s);
      zoomToState(s);
    } else {
      setSelectedState((prev) => (prev === s ? '' : s));
    }
  };

  const handleTabSwitch = (next: MapTab) => {
    setActiveTab(next);
    setSelectedPc(-1);
    if (next === 'sitting') {
      setSelectedState('');
    } else if (!selectedState) {
      setSelectedState('Maharashtra');
    }
    animateViewBox(defaultViewBox, true);
  };

  const updatePointerTooltip = (
    e: React.MouseEvent<SVGElement>,
    title: string,
    subtitle: string
  ) => {
    const rect = mapContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHoverInfo({
      title,
      subtitle,
      x: Math.min(Math.max(8, rect.width - 250), Math.max(8, e.clientX - rect.left + 12)),
      y: Math.max(8, e.clientY - rect.top + 14),
    });
  };

  const stateTooltipSubtitle = (s: string): string => {
    if (!scopeData || !bundle) return '';
    const e = scopeData.states[s];
    if (!e || !e.q) return 'No questions from this state in this selection.';
    if (activeTab === 'volume') return `${fmt(e.q)} questions · ${f1(e.qps)} per seat`;
    if (activeTab === 'heartland') {
      const h = e.hm && e.hm[selectedMinistry];
      return h
        ? `${fmt(h[0])} questions · ${f1(h[1])} times the national share`
        : 'Fewer than 10 questions to this ministry';
    }
    if (activeTab === 'clusters') {
      return e.cl != null
        ? groupLabel(scopeData.clusters[e.cl])
        : 'Too few questions to group';
    }
    return `${fmt(e.q)} questions`;
  };

  if (loadError) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-10 text-[15px] text-[#85351A]">
        Could not load map data: {loadError}
      </div>
    );
  }

  if (!bundle || !scopeData) {
    return (
      <div className="max-w-[920px] mx-auto px-5 py-10 text-[15px] text-[#5C5B55] italic">
        Loading map of parliamentary questions across India…
      </div>
    );
  }

  const { geo, map } = bundle;
  const activeStateStats = selectedState ? scopeData.states[selectedState] : undefined;
  const allStateNamesWithQ = Object.keys(scopeData.states).filter((s) => scopeData.states[s].q > 0);
  const stateNamesSorted = Object.keys(geo.states).sort();

  const topMinistriesForState = activeStateStats
    ? Object.entries(activeStateStats.m)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
    : [];
  const maxStateMinCount = topMinistriesForState.length
    ? Math.max(...topMinistriesForState.map(([, c]) => c), 1)
    : 1;

  const topActiveMpsForTable = map.pcs
    .map((m, j) => (m ? { j, m } : null))
    .filter((item): item is { j: number; m: NonNullable<ArchiveMapData['pcs'][number]> } =>
      Boolean(item)
    )
    .sort((a, b) => b.m[0] - a.m[0])
    .slice(0, 25);

  const selectedPcGeo = selectedPc >= 0 ? geo.pcs[selectedPc] : null;
  const selectedPcData = selectedPc >= 0 ? map.pcs[selectedPc] : null;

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
              onClick={() => handleTabSwitch(tab.id)}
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
          {activeTab !== 'sitting' && (
            <div>
              <label htmlFor="map-term-select" className="block text-[12px] text-[#5C5B55] mb-1">
                Lok Sabha
              </label>
              <select
                id="map-term-select"
                value={termScope}
                onChange={(e) => setTermScope(e.target.value as TermScope)}
                className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
              >
                <option value="all">All (2014 onwards)</option>
                <option value="16">16th (2014 to 2019)</option>
                <option value="17">17th (2019 to 2024)</option>
                <option value="18">18th (2024 onwards)</option>
              </select>
            </div>
          )}

          {activeTab === 'heartland' && (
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
                {ministryList.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name} ({fmt(m.count)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeTab === 'volume' && (
            <div>
              <label htmlFor="map-measure-select" className="block text-[12px] text-[#5C5B55] mb-1">
                Measure
              </label>
              <select
                id="map-measure-select"
                value={measure}
                onChange={(e) => setMeasure(e.target.value as MapMeasure)}
                className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
              >
                <option value="qps">Questions per seat</option>
                <option value="qpm">Questions per million people</option>
                <option value="q">Total questions</option>
                <option value="qpmp">Questions per MP who asked</option>
              </select>
            </div>
          )}

          {activeTab === 'sitting' && (
            <div>
              <label htmlFor="map-zoom-state-select" className="block text-[12px] text-[#5C5B55] mb-1">
                Zoom to
              </label>
              <select
                id="map-zoom-state-select"
                value={selectedState}
                onChange={(e) => {
                  const s = e.target.value;
                  setSelectedState(s);
                  setSelectedPc(-1);
                  if (s) zoomToState(s);
                  else animateViewBox(defaultViewBox);
                }}
                className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B]"
              >
                <option value="">All India</option>
                {stateNamesSorted.map((s) => (
                  <option key={s} value={s}>
                    {niceState(s)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <p className="mt-3 font-serif-editorial italic text-[13.5px] text-[#5C5B55] leading-relaxed">
          {activeTab === 'heartland'
            ? 'Colours show how many times its national share a state asks this ministry. A dashed outline means one MP is behind most of the questions.'
            : activeTab === 'clusters'
            ? 'States are grouped by which ministries they ask about more or less than the rest of India. The groups are loose, and most states have no distinctive pattern.'
            : activeTab === 'sitting'
            ? 'Each constituency is coloured by how many questions its sitting MP (18th Lok Sabha) has asked since 2024. Click a constituency or use "Zoom to" to look closer.'
            : "Colours show the chosen measure. Darker means more. Click a state, or pick it from the table below. When all three Lok Sabhas are chosen, a seat's questions add up across its MPs in each term."}
        </p>
      </section>

      {/* Map + Details Split */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: SVG Map */}
        <figure id="mapfig" className="lg:col-span-7 bg-white border border-[#D8D3C6] p-3 relative">
          <div
            ref={mapContainerRef}
            className="overflow-hidden relative bg-[#FAF8F4] border border-[#EFECE3]"
          >
            <svg
              ref={svgRef}
              viewBox={viewBox.join(' ')}
              role="group"
              aria-label="Map of India"
              className="w-full h-auto block"
            >
              {/* 543 Constituencies Layer (Sitting MPs) */}
              {activeTab === 'sitting' && (
                <g id="g-pc">
                  {geo.pcs.map((pc, j) => {
                    const m = map.pcs[j];
                    const isSel = j === selectedPc;
                    return (
                      <path
                        key={`${pc.s}-${pc.n}-${j}`}
                        d={pc.d}
                        fill={paintState.pcFills[j] || NONE}
                        stroke={isSel ? '#1D1D1B' : '#FFFFFF'}
                        strokeWidth={isSel ? 1.5 : 0.4}
                        className="cursor-pointer hover:opacity-85"
                        onClick={() => {
                          setSelectedPc(j);
                          setSelectedState('');
                        }}
                        onMouseMove={(e) =>
                          updatePointerTooltip(
                            e,
                            `${pc.n} · ${niceState(pc.s)}`,
                            m
                              ? `${m[2]} (${m[3] || 'party not listed'}): ${fmt(m[0])} questions`
                              : 'No questions found for the sitting MP'
                          )
                        }
                        onMouseLeave={() => setHoverInfo(null)}
                      />
                    );
                  })}
                </g>
              )}

              {/* States Layer */}
              {activeTab !== 'sitting' && (
                <g id="g-st">
                  {Object.entries(geo.states).map(([s, d]) => {
                    const isSel = s === selectedState;
                    const h =
                      activeTab === 'heartland' &&
                      scopeData.states[s]?.hm &&
                      scopeData.states[s].hm![selectedMinistry];
                    const oneMp = Boolean(h && h[3] >= 0.6);
                    return (
                      <path
                        key={s}
                        ref={(el) => {
                          statePathRefs.current[s] = el;
                        }}
                        d={d}
                        fill={paintState.fills[s] || NONE}
                        stroke={isSel ? '#1D1D1B' : oneMp ? '#8a3b2a' : '#FFFFFF'}
                        strokeWidth={isSel ? 2.2 : oneMp ? 1.6 : 0.9}
                        strokeDasharray={oneMp && !isSel ? '4 2.5' : undefined}
                        className="cursor-pointer hover:opacity-90"
                        tabIndex={0}
                        role="button"
                        aria-label={`${niceState(s)}: ${stateTooltipSubtitle(s)}`}
                        onClick={() => handleStateClick(s)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleStateClick(s);
                          }
                        }}
                        onMouseMove={(e) =>
                          updatePointerTooltip(e, niceState(s), stateTooltipSubtitle(s))
                        }
                        onMouseLeave={() => setHoverInfo(null)}
                      />
                    );
                  })}
                </g>
              )}

              {/* State Outlines Overlay in PC view */}
              {activeTab === 'sitting' && (
                <g id="g-out" pointerEvents="none">
                  {Object.entries(geo.states).map(([s, d]) => (
                    <path
                      key={s}
                      ref={(el) => {
                        statePathRefs.current[s] = el;
                      }}
                      d={d}
                      fill="none"
                      stroke="#1D1D1B"
                      strokeOpacity={0.45}
                      strokeWidth={0.9}
                    />
                  ))}
                </g>
              )}

              {/* Small UT Circle Marks */}
              {activeTab !== 'sitting' && geo.marks && (
                <g id="g-mk">
                  {Object.entries(geo.marks).map(([s, [cx, cy]]) => {
                    const isSel = s === selectedState;
                    return (
                      <circle
                        key={s}
                        cx={cx}
                        cy={cy}
                        r={7}
                        fill={paintState.fills[s] || NONE}
                        stroke={isSel ? '#1D1D1B' : '#FFFFFF'}
                        strokeWidth={isSel ? 2.2 : 1.1}
                        className="cursor-pointer"
                        tabIndex={0}
                        role="button"
                        aria-label={`${niceState(s)}: ${stateTooltipSubtitle(s)}`}
                        onClick={() => handleStateClick(s)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleStateClick(s);
                          }
                        }}
                        onMouseMove={(e) =>
                          updatePointerTooltip(e, niceState(s), stateTooltipSubtitle(s))
                        }
                        onMouseLeave={() => setHoverInfo(null)}
                      />
                    );
                  })}
                </g>
              )}
            </svg>

            {/* Hover Tooltip */}
            {hoverInfo && (
              <div
                className="absolute z-20 bg-[#1D1D1B] text-[#F8F6F0] px-3 py-1.5 text-xs pointer-events-none max-w-[240px] shadow"
                style={{ left: hoverInfo.x, top: hoverInfo.y }}
              >
                <div className="font-semibold">{hoverInfo.title}</div>
                <div className="text-[#D8D3C6]">{hoverInfo.subtitle}</div>
              </div>
            )}

            {/* Zoom Controls */}
            <div className="absolute bottom-3 right-3 flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => zoomBy(1.6)}
                className="w-8 h-8 bg-white border border-[#1D1D1B] text-[#1D1D1B] font-bold hover:bg-[#EFECE3] cursor-pointer"
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => zoomBy(1 / 1.6)}
                className="w-8 h-8 bg-white border border-[#1D1D1B] text-[#1D1D1B] font-bold hover:bg-[#EFECE3] cursor-pointer"
              >
                &minus;
              </button>
              <button
                type="button"
                onClick={() => {
                  animateViewBox(defaultViewBox);
                  if (activeTab === 'sitting') setSelectedState('');
                }}
                className="h-8 px-2.5 bg-white border border-[#1D1D1B] text-xs font-medium text-[#1D1D1B] hover:bg-[#EFECE3] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Discrete Legend */}
          <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[11.5px] text-[#5C5B55]">
            {paintState.legend.map(([color, label]) => (
              <span key={label} className="inline-flex items-center gap-1.5">
                <i
                  className="inline-block w-3 h-3 border border-[#D8D3C6]"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                {label}
              </span>
            ))}
          </div>
        </figure>

        {/* Right: Details Sidebar */}
        <aside
          aria-label="Details"
          className="lg:col-span-5 border-t-2 border-[#1D1D1B] pt-4 space-y-5"
        >
          {activeTab === 'sitting' && selectedPc >= 0 && selectedPcGeo ? (
            <div className="space-y-3">
              <div>
                <h2 className="font-serif-editorial text-[26px] font-bold text-[#1D1D1B] leading-tight">
                  {selectedPcGeo.n}
                </h2>
                <p className="text-[13px] text-[#5C5B55]">{niceState(selectedPcGeo.s)}</p>
              </div>
              {selectedPcData ? (
                <>
                  <p className="font-mono-tabular text-[22px] font-bold text-[#1D1D1B]">
                    {fmt(selectedPcData[0])} questions
                  </p>
                  <p className="text-[14px]">
                    <button
                      type="button"
                      onClick={() => onSelectMp('ls', selectedPcData[1])}
                      className="text-[#1D4B34] font-semibold underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
                    >
                      {selectedPcData[2]}
                    </button>
                    {selectedPcData[3] ? ` · ${selectedPcData[3]}` : ''}
                  </p>
                  <p className="text-[13px] text-[#5C5B55] leading-relaxed">
                    Asks most of{' '}
                    <strong className="text-[#1D1D1B]">
                      {map.ministries[selectedPcData[4]] || 'n/a'}
                    </strong>{' '}
                    ({Math.round(100 * selectedPcData[5])}% of their questions). Counts questions
                    asked alone or with others since the 18th Lok Sabha began.
                  </p>
                </>
              ) : (
                <p className="text-[13.5px] text-[#5C5B55]">
                  No questions found for the sitting MP of this constituency. The MP may not have
                  asked any since 2024, or the name could not be matched.
                </p>
              )}
            </div>
          ) : !activeStateStats || !activeStateStats.q ? (
            <div className="space-y-3">
              <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">Details</h2>
              <p className="text-[14px] text-[#5C5B55] leading-relaxed">
                {selectedState && scopeData.states[selectedState]
                  ? 'No questions from this state in this selection.'
                  : activeTab === 'volume'
                  ? 'Pick a state to see how much it asks, which ministries, and which MPs ask the most.'
                  : activeTab === 'clusters'
                  ? 'Pick a state to see which states ask a similar mix of questions.'
                  : activeTab === 'heartland'
                  ? 'Pick a state to see how it compares on this ministry.'
                  : 'Pick a constituency on the map or from the table below to see its sitting MP.'}
              </p>
              {activeTab === 'heartland' && (() => {
                const topHeartland = Object.keys(scopeData.states)
                  .filter(
                    (s) =>
                      scopeData.states[s].hm &&
                      scopeData.states[s].hm![selectedMinistry] &&
                      scopeData.states[s].hm![selectedMinistry][1] >= 1.5 &&
                      scopeData.states[s].hm![selectedMinistry][2] >= 4
                  )
                  .sort(
                    (a, b) =>
                      scopeData.states[b].hm![selectedMinistry][2] -
                      scopeData.states[a].hm![selectedMinistry][2]
                  )
                  .slice(0, 4);
                return (
                  <p className="text-[13.5px] text-[#5C5B55]">
                    {topHeartland.length
                      ? `Clearest over-asking: ${topHeartland
                          .map(
                            (s) =>
                              `${niceState(s)} (${f1(
                                scopeData.states[s].hm![selectedMinistry][1]
                              )}×)`
                          )
                          .join(', ')}.`
                      : 'No state stands out clearly for this ministry.'}
                  </p>
                );
              })()}
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-serif-editorial text-[26px] font-bold text-[#1D1D1B] leading-tight">
                  {niceState(selectedState)}
                </h2>
                <p className="font-mono-tabular text-[22px] font-bold text-[#1D1D1B] mt-1">
                  {fmt(activeStateStats.q)} questions
                </p>
                <p className="text-[12.5px] text-[#5C5B55] mt-0.5 tabular-nums">
                  {f1(activeStateStats.qps)} per seat &middot;{' '}
                  {activeStateStats.qpm != null
                    ? `${f1(activeStateStats.qpm)} per million people · `
                    : ''}
                  {fmt(activeStateStats.mps)} MPs asked, in {fmt(activeStateStats.seats)} seats
                </p>
              </div>

              {/* Asks most */}
              <div>
                <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-2">
                  Asks most
                </h3>
                <div className="space-y-2">
                  {topMinistriesForState.map(([slug, count]) => {
                    const h = activeStateStats.hm && activeStateStats.hm[slug];
                    const widthPct = Math.max(4, Math.round((count / maxStateMinCount) * 100));
                    return (
                      <div key={slug} className="text-[12.5px]">
                        <div className="flex items-baseline justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onFilterByMinistry(slug, selectedState)}
                            className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline truncate text-left cursor-pointer"
                          >
                            {map.ministries[slug] || slug}
                          </button>
                          <span className="font-mono-tabular text-[#5C5B55] shrink-0">
                            {pct((100 * count) / activeStateStats.q)}
                            {h ? ` (${f1(h[1])}×)` : ''}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#EFECE3] mt-1">
                          <div className="h-full bg-[#1D4B34]" style={{ width: `${widthPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11.5px] text-[#5C5B55] mt-1.5">
                  The multiplier shows how many times the national share.
                </p>
              </div>

              {activeTab === 'heartland' && (
                <div className="text-[13px] text-[#5C5B55] bg-[#EFECE3] p-3 border border-[#D8D3C6]">
                  <div className="font-semibold text-[#1D1D1B] mb-0.5">
                    {map.ministries[selectedMinistry]}
                  </div>
                  {activeStateStats.hm && activeStateStats.hm[selectedMinistry] ? (
                    (() => {
                      const h = activeStateStats.hm![selectedMinistry];
                      return (
                        <p>
                          {fmt(h[0])} questions, {pct((100 * h[0]) / activeStateStats.q)} of this
                          state&apos;s, {f1(h[1])} times the national share. The biggest single MP
                          accounts for {Math.round(100 * h[3])}%. Above the national share in {h[5]}{' '}
                          of {h[6]} years.
                        </p>
                      );
                    })()
                  ) : (
                    <p>Fewer than 10 questions to this ministry.</p>
                  )}
                </div>
              )}

              {/* Keeps returning to */}
              <div>
                <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-1.5">
                  Keeps returning to
                </h3>
                {activeStateStats.sig && activeStateStats.sig.length > 0 ? (
                  <ul className="space-y-1 text-[13px]">
                    {activeStateStats.sig.map(([slug, lq]) => {
                      const h = activeStateStats.hm && activeStateStats.hm[slug];
                      return (
                        <li key={slug} className="leading-snug">
                          <strong className="text-[#1D1D1B]">
                            {map.ministries[slug] || slug}
                          </strong>{' '}
                          <span className="font-mono-tabular">{f1(lq)}&times;</span>
                          {h && (
                            <span className="text-[#5C5B55] text-[12px]">
                              {' '}
                              &middot; {h[5]} of {h[6]} years{h[3] > 0.6 ? ', mostly one MP' : ''}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-[12.5px] text-[#5C5B55]">
                    No ministry stands out clearly. This state asks close to the national mix.
                  </p>
                )}
              </div>

              {/* Most active MPs */}
              {activeStateStats.top && activeStateStats.top.length > 0 && (
                <div>
                  <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-1.5">
                    Most active MPs
                  </h3>
                  <ul className="space-y-1 text-[13px]">
                    {activeStateStats.top.map(([id, name, count]) => (
                      <li key={id} className="flex items-baseline justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectMp('ls', id)}
                          className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] text-left cursor-pointer"
                        >
                          {name}
                        </button>
                        <span className="font-mono-tabular text-xs text-[#5C5B55] shrink-0">
                          ({fmt(count)})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Similar states in clusters view */}
              {activeTab === 'clusters' && activeStateStats.sim && activeStateStats.sim.length > 0 && (
                <div>
                  <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-1">
                    Most similar mix
                  </h3>
                  <p className="text-[13px] text-[#1D1D1B]">
                    {activeStateStats.sim.map((sName, idx) => (
                      <React.Fragment key={sName}>
                        <button
                          type="button"
                          onClick={() => setSelectedState(sName)}
                          className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
                        >
                          {niceState(sName)}
                        </button>
                        {idx < activeStateStats.sim!.length - 1 ? ', ' : ''}
                      </React.Fragment>
                    ))}
                  </p>
                </div>
              )}

              {/* By year mini bar chart */}
              {Object.entries(activeStateStats.y).length > 1 && (() => {
                const yrs = Object.entries(activeStateStats.y).sort((a, b) =>
                  a[0].localeCompare(b[0])
                );
                const mxY = Math.max(...yrs.map((y) => y[1]), 1);
                const w = 260;
                const h = 64;
                const bw = w / yrs.length;
                return (
                  <div>
                    <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-1">
                      By year
                    </h3>
                    <svg
                      viewBox={`0 0 ${w} ${h + 14}`}
                      className="w-full max-w-[280px]"
                      role="img"
                      aria-label="Questions by year"
                    >
                      {yrs.map(([yr, val], i) => {
                        const bh = Math.max(2, (h * val) / mxY);
                        return (
                          <g key={yr}>
                            <rect
                              x={i * bw + 1}
                              y={h - bh}
                              width={Math.max(2, bw - 2)}
                              height={bh}
                              fill="#1D4B34"
                            >
                              <title>{`${yr}: ${fmt(val)}`}</title>
                            </rect>
                            {(i % 2 === 0 || yrs.length < 8) && (
                              <text
                                x={i * bw + bw / 2}
                                y={h + 11}
                                textAnchor="middle"
                                fontSize="9"
                                fill="#5C5B55"
                              >
                                {String(yr).slice(2)}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => onFilterByState(selectedState)}
                className="w-full bg-[#1D1D1B] text-[#F8F6F0] py-2 px-4 text-[13.5px] font-semibold hover:bg-[#33322E] cursor-pointer"
              >
                Search questions from {niceState(selectedState)}
              </button>
            </>
          )}
        </aside>
      </div>

      {/* Bottom Table / Groups Section */}
      <section aria-label="Table" className="mt-9 pt-6 border-t border-[#1D1D1B]">
        {activeTab === 'volume' && (
          <>
            <h2 className="font-serif-editorial text-[22px] font-bold text-[#1D1D1B] mb-3">
              All states and territories, highest first
            </h2>
            <div className="overflow-x-auto bg-white border border-[#D8D3C6]">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#1D1D1B] bg-[#EFECE3] text-[#1D1D1B]">
                    <th className="py-2.5 px-3 font-semibold">State</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Questions</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Per seat</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Per million people</th>
                    <th className="py-2.5 px-3 font-semibold text-right">MPs who asked</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Seats</th>
                  </tr>
                </thead>
                <tbody>
                  {[...allStateNamesWithQ]
                    .sort((a, b) => (stValue(b) ?? -1) - (stValue(a) ?? -1))
                    .map((s) => {
                      const st = scopeData.states[s];
                      return (
                        <tr
                          key={s}
                          className={`border-b border-[#EFECE3] hover:bg-[#FAF8F4] ${
                            s === selectedState ? 'bg-[#F4F0E5]' : ''
                          }`}
                        >
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() => handleStateClick(s)}
                              className="font-medium text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer text-left"
                            >
                              {niceState(s)}
                            </button>
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{fmt(st.q)}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{f1(st.qps)}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {st.qpm != null ? f1(st.qpm) : 'n/a'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{fmt(st.mps)}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{fmt(st.seats)}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeTab === 'clusters' && (
          <div className="space-y-5">
            <h2 className="font-serif-editorial text-[22px] font-bold text-[#1D1D1B]">The groups</h2>
            {scopeData.clusters.map((c, i) => (
              <div key={c.id} className="bg-white border border-[#D8D3C6] p-4 space-y-1.5">
                <h3 className="font-serif-editorial font-bold text-[16px] text-[#1D1D1B] flex items-center gap-2">
                  <i
                    className="inline-block w-3.5 h-3.5 shrink-0"
                    style={{ backgroundColor: GRP[i % GRP.length] }}
                    aria-hidden="true"
                  />
                  {groupLabel(c)}
                </h3>
                <p className="text-[13.5px] leading-relaxed">
                  {c.states.map((s, k) => (
                    <React.Fragment key={s}>
                      <button
                        type="button"
                        onClick={() => handleStateClick(s)}
                        className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
                      >
                        {niceState(s)}
                      </button>
                      {k < c.states.length - 1 ? ', ' : ''}
                    </React.Fragment>
                  ))}
                </p>
                <p className="text-[12.5px] text-[#5C5B55]">
                  {c.over[0]?.[1] >= 2
                    ? `Ask more than the rest of India about: ${c.over
                        .map(([sl]) => map.ministries[sl] || sl)
                        .join(', ')}.`
                    : 'These states are close to the national pattern.'}
                </p>
              </div>
            ))}
            {scopeData.grouped != null && (
              <p className="text-[12.5px] text-[#5C5B55]">
                {scopeData.grouped} states with at least 300 questions were grouped (silhouette{' '}
                {scopeData.silhouette}, which means the groups overlap a good deal). Smaller states
                and territories are left out.
              </p>
            )}
          </div>
        )}

        {activeTab === 'heartland' && (() => {
          const nat = (scopeData.nat[selectedMinistry] || 0) / (scopeData.slots || 1);
          const rows = allStateNamesWithQ
            .filter((s) => scopeData.states[s].hm && scopeData.states[s].hm![selectedMinistry])
            .sort(
              (a, b) =>
                scopeData.states[b].hm![selectedMinistry][2] -
                scopeData.states[a].hm![selectedMinistry][2]
            );
          return (
            <>
              <h2 className="font-serif-editorial text-[22px] font-bold text-[#1D1D1B] mb-1.5">
                Who asks {map.ministries[selectedMinistry]} the most
              </h2>
              <p className="text-[13px] text-[#5C5B55] mb-3 max-w-[74ch]">
                Nationally, {pct(100 * nat)} of questions go to this ministry. States with fewer
                than 10 questions to it are left out. A regional habit means 1.5 times the national
                share or more, very unlikely to be chance, spread over several MPs and not driven by
                one.
              </p>
              <div className="overflow-x-auto bg-white border border-[#D8D3C6]">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-[#1D1D1B] bg-[#EFECE3] text-[#1D1D1B]">
                      <th className="py-2.5 px-3 font-semibold">State</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Questions</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Share of state</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Times national</th>
                      <th className="py-2.5 px-3 font-semibold text-right">z-score</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Top MP share</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Years over</th>
                      <th className="py-2.5 px-3 font-semibold">Pattern</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => {
                      const st = scopeData.states[s];
                      const h = st.hm![selectedMinistry];
                      const hab = h[1] >= 1.5 && h[2] >= 4 && h[3] <= 0.5 && h[4] >= 3;
                      const one = h[1] >= 1.5 && h[2] >= 4 && h[3] > 0.6;
                      return (
                        <tr
                          key={s}
                          className={`border-b border-[#EFECE3] hover:bg-[#FAF8F4] ${
                            s === selectedState ? 'bg-[#F4F0E5]' : ''
                          }`}
                        >
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() => handleStateClick(s)}
                              className="font-medium text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer text-left"
                            >
                              {niceState(s)}
                            </button>
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{fmt(h[0])}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {pct((100 * h[0]) / st.q)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{f1(h[1])}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{f1(h[2])}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {Math.round(100 * h[3])}%
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {h[5]} / {h[6]}
                          </td>
                          <td className="py-2 px-3 text-[#5C5B55]">
                            {hab ? 'Regional habit' : one ? 'Mostly one MP' : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          );
        })()}

        {activeTab === 'sitting' && (
          <>
            <h2 className="font-serif-editorial text-[22px] font-bold text-[#1D1D1B] mb-3">
              The sitting MPs who have asked the most since 2024
            </h2>
            <div className="overflow-x-auto bg-white border border-[#D8D3C6]">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#1D1D1B] bg-[#EFECE3] text-[#1D1D1B]">
                    <th className="py-2.5 px-3 font-semibold">Constituency</th>
                    <th className="py-2.5 px-3 font-semibold">MP</th>
                    <th className="py-2.5 px-3 font-semibold">Party</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Questions</th>
                    <th className="py-2.5 px-3 font-semibold">Asks most</th>
                  </tr>
                </thead>
                <tbody>
                  {topActiveMpsForTable.map(({ j, m }) => (
                    <tr
                      key={j}
                      className={`border-b border-[#EFECE3] hover:bg-[#FAF8F4] ${
                        j === selectedPc ? 'bg-[#F4F0E5]' : ''
                      }`}
                    >
                      <td className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPc(j);
                            setSelectedState('');
                          }}
                          className="font-medium text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer text-left"
                        >
                          {geo.pcs[j].n}, {niceState(geo.pcs[j].s)}
                        </button>
                      </td>
                      <td className="py-2 px-3">
                        <button
                          type="button"
                          onClick={() => onSelectMp('ls', m[1])}
                          className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline cursor-pointer text-left"
                        >
                          {m[2]}
                        </button>
                      </td>
                      <td className="py-2 px-3 text-[#5C5B55]">{m[3] || ''}</td>
                      <td className="py-2 px-3 text-right font-mono-tabular font-semibold">
                        {fmt(m[0])}
                      </td>
                      <td className="py-2 px-3 text-[#5C5B55]">{map.ministries[m[4]] || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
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
