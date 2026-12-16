import type { MapMeasure, MapTab, StateArchiveRecord } from '../types/parliament';

export interface StateMetricResult {
  id: string;
  name: string;
  value: number;
  displayValue: string;
  intensity: number; // 0..1
  subtitle: string;
}

export interface StateDetailSummary {
  id: string;
  name: string;
  seats: number;
  totalQuestions: number;
  questionsPerSeat: number;
  questionsPerMillion: number;
  clusterLabel: string;
  topMinistries: Array<{
    ministry: string;
    count: number;
    stateSharePct: number;
    indiaSharePct: number;
    overAskingRatio: number;
  }>;
  topMps: Array<{ name: string; constituency: string; party: string; questions: number }>;
}

export interface MinistryTrendRow {
  ministry: string;
  share16: number;
  share17: number;
  share18: number;
  indiaShare16: number;
  indiaShare17: number;
  indiaShare18: number;
  count16: number;
  count17: number;
  count18: number;
  deltaPts: number;
}

function getAggregatedTermData(state: StateArchiveRecord, termFilter: 'all' | '16' | '17' | '18') {
  if (termFilter === '16') return state.terms[16];
  if (termFilter === '17') return state.terms[17];
  if (termFilter === '18') return state.terms[18];

  const byMinistry: Record<string, number> = {};
  for (const term of [16, 17, 18] as const) {
    for (const [m, count] of Object.entries(state.terms[term].byMinistry)) {
      byMinistry[m] = (byMinistry[m] || 0) + count;
    }
  }
  return {
    totalQuestions:
      state.terms[16].totalQuestions +
      state.terms[17].totalQuestions +
      state.terms[18].totalQuestions,
    activeMps: Math.max(
      state.terms[16].activeMps,
      state.terms[17].activeMps,
      state.terms[18].activeMps
    ),
    byMinistry,
  };
}

export function computeStateMapMetrics(
  states: StateArchiveRecord[],
  tab: MapTab,
  termFilter: 'all' | '16' | '17' | '18',
  measure: MapMeasure,
  selectedMinistry: string
): StateMetricResult[] {
  // Compute national ministry share for heartland mode
  let nationalTotal = 0;
  const nationalByMinistry: Record<string, number> = {};
  for (const st of states) {
    const agg = getAggregatedTermData(st, termFilter);
    nationalTotal += agg.totalQuestions;
    for (const [m, c] of Object.entries(agg.byMinistry)) {
      nationalByMinistry[m] = (nationalByMinistry[m] || 0) + c;
    }
  }
  const nationalMinistryShare =
    nationalTotal > 0 ? (nationalByMinistry[selectedMinistry] || 0) / nationalTotal : 0;

  const rawItems = states.map((st) => {
    const agg = getAggregatedTermData(st, termFilter);
    let value = 0;
    let displayValue = '0';
    let subtitle = '';

    if (tab === 'heartland') {
      const mCount = agg.byMinistry[selectedMinistry] || 0;
      const stateShare = agg.totalQuestions > 0 ? mCount / agg.totalQuestions : 0;
      const ratio = nationalMinistryShare > 0 ? stateShare / nationalMinistryShare : 0;
      value = ratio;
      displayValue = `${ratio.toFixed(2)}×`;
      subtitle = `${(stateShare * 100).toFixed(1)}% of state questions`;
    } else if (tab === 'clusters') {
      const clusterIndex: Record<string, number> = {
        'Infrastructure & Industry': 0.9,
        'Agrarian & Rural Welfare': 0.65,
        'Coastal, Health & Services': 0.45,
        'Border & Special Category': 0.25,
      };
      value = clusterIndex[st.clusterLabel] ?? 0.5;
      displayValue = st.clusterLabel;
      subtitle = `${agg.totalQuestions.toLocaleString()} questions`;
    } else if (tab === 'sitting') {
      const q18 = st.terms[18].totalQuestions;
      value = st.seats > 0 ? q18 / st.seats : 0;
      displayValue = `${value.toFixed(1)} / seat`;
      subtitle = `18th LS · ${st.topSittingMp}`;
    } else {
      if (measure === 'per_seat') {
        value = st.seats > 0 ? agg.totalQuestions / st.seats : 0;
        displayValue = `${value.toFixed(1)}`;
        subtitle = `${agg.totalQuestions.toLocaleString()} across ${st.seats} seats`;
      } else if (measure === 'per_million') {
        value = st.populationMillions > 0 ? agg.totalQuestions / st.populationMillions : 0;
        displayValue = `${value.toFixed(1)}`;
        subtitle = `${st.populationMillions.toFixed(1)}M population`;
      } else if (measure === 'per_mp') {
        value = agg.activeMps > 0 ? agg.totalQuestions / agg.activeMps : 0;
        displayValue = `${value.toFixed(1)}`;
        subtitle = `${agg.activeMps} asking MPs`;
      } else {
        value = agg.totalQuestions;
        displayValue = value.toLocaleString();
        subtitle = `${st.seats} Lok Sabha seats`;
      }
    }

    return {
      id: st.id,
      name: st.name,
      value,
      displayValue,
      subtitle,
    };
  });

  const maxVal = Math.max(...rawItems.map((i) => i.value), 0.001);
  const minVal = Math.min(...rawItems.map((i) => i.value), 0);
  const span = Math.max(maxVal - minVal, 0.001);

  return rawItems.map((item) => ({
    ...item,
    intensity: tab === 'clusters' ? item.value : Math.max(0.08, (item.value - minVal) / span),
  }));
}

export function computeStateDetails(
  state: StateArchiveRecord,
  allStates: StateArchiveRecord[],
  termFilter: 'all' | '16' | '17' | '18'
): StateDetailSummary {
  const agg = getAggregatedTermData(state, termFilter);

  let indiaTotal = 0;
  const indiaByMin: Record<string, number> = {};
  for (const st of allStates) {
    const a = getAggregatedTermData(st, termFilter);
    indiaTotal += a.totalQuestions;
    for (const [m, c] of Object.entries(a.byMinistry)) {
      indiaByMin[m] = (indiaByMin[m] || 0) + c;
    }
  }

  const topMinistries = Object.entries(agg.byMinistry)
    .map(([ministry, count]) => {
      const stateSharePct = agg.totalQuestions > 0 ? (count / agg.totalQuestions) * 100 : 0;
      const indiaSharePct = indiaTotal > 0 ? ((indiaByMin[ministry] || 0) / indiaTotal) * 100 : 0;
      const overAskingRatio = indiaSharePct > 0 ? stateSharePct / indiaSharePct : 1;
      return {
        ministry,
        count,
        stateSharePct,
        indiaSharePct,
        overAskingRatio,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    id: state.id,
    name: state.name,
    seats: state.seats,
    totalQuestions: agg.totalQuestions,
    questionsPerSeat: state.seats > 0 ? agg.totalQuestions / state.seats : 0,
    questionsPerMillion:
      state.populationMillions > 0 ? agg.totalQuestions / state.populationMillions : 0,
    clusterLabel: state.clusterLabel,
    topMinistries,
    topMps: state.sampleMps,
  };
}

export function computeTrendsData(
  states: StateArchiveRecord[],
  selectedStateId: string,
  orderBy: 'change' | 'share'
): {
  totals: { 16: number; 17: number; 18: number };
  rows: MinistryTrendRow[];
  risers: MinistryTrendRow[];
  fallers: MinistryTrendRow[];
} {
  const indiaTotals = { 16: 0, 17: 0, 18: 0 };
  const indiaMin: Record<16 | 17 | 18, Record<string, number>> = { 16: {}, 17: {}, 18: {} };

  for (const st of states) {
    for (const t of [16, 17, 18] as const) {
      indiaTotals[t] += st.terms[t].totalQuestions;
      for (const [m, c] of Object.entries(st.terms[t].byMinistry)) {
        indiaMin[t][m] = (indiaMin[t][m] || 0) + c;
      }
    }
  }

  const targetStates =
    selectedStateId === 'all' ? states : states.filter((s) => s.id === selectedStateId);

  const stateTotals = { 16: 0, 17: 0, 18: 0 };
  const stateMin: Record<16 | 17 | 18, Record<string, number>> = { 16: {}, 17: {}, 18: {} };
  const allMinistries = new Set<string>();

  for (const st of targetStates) {
    for (const t of [16, 17, 18] as const) {
      stateTotals[t] += st.terms[t].totalQuestions;
      for (const [m, c] of Object.entries(st.terms[t].byMinistry)) {
        stateMin[t][m] = (stateMin[t][m] || 0) + c;
        allMinistries.add(m);
      }
    }
  }

  const rows: MinistryTrendRow[] = Array.from(allMinistries).map((ministry) => {
    const c16 = stateMin[16][ministry] || 0;
    const c17 = stateMin[17][ministry] || 0;
    const c18 = stateMin[18][ministry] || 0;

    const s16 = stateTotals[16] > 0 ? (c16 / stateTotals[16]) * 100 : 0;
    const s17 = stateTotals[17] > 0 ? (c17 / stateTotals[17]) * 100 : 0;
    const s18 = stateTotals[18] > 0 ? (c18 / stateTotals[18]) * 100 : 0;

    const i16 = indiaTotals[16] > 0 ? ((indiaMin[16][ministry] || 0) / indiaTotals[16]) * 100 : 0;
    const i17 = indiaTotals[17] > 0 ? ((indiaMin[17][ministry] || 0) / indiaTotals[17]) * 100 : 0;
    const i18 = indiaTotals[18] > 0 ? ((indiaMin[18][ministry] || 0) / indiaTotals[18]) * 100 : 0;

    return {
      ministry,
      share16: s16,
      share17: s17,
      share18: s18,
      indiaShare16: i16,
      indiaShare17: i17,
      indiaShare18: i18,
      count16: c16,
      count17: c17,
      count18: c18,
      deltaPts: s18 - s16,
    };
  });

  const risers = [...rows]
    .filter((r) => r.deltaPts > 0)
    .sort((a, b) => b.deltaPts - a.deltaPts)
    .slice(0, 4);

  const fallers = [...rows]
    .filter((r) => r.deltaPts < 0)
    .sort((a, b) => a.deltaPts - b.deltaPts)
    .slice(0, 4);

  if (orderBy === 'share') {
    rows.sort((a, b) => b.share18 - a.share18);
  } else {
    rows.sort((a, b) => Math.abs(b.deltaPts) - Math.abs(a.deltaPts));
  }

  return {
    totals: stateTotals,
    rows,
    risers,
    fallers,
  };
}
