import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStateDetails, computeStateMapMetrics, computeTrendsData } from './analytics';
import type { StateArchiveRecord } from '../types/parliament';

const MOCK_STATES: StateArchiveRecord[] = [
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    seats: 48,
    populationMillions: 126,
    clusterLabel: 'Infrastructure & Industry',
    topSittingMp: 'Supriya Sadanand Sule',
    terms: {
      16: {
        totalQuestions: 1000,
        activeMps: 45,
        byMinistry: { 'Health and Family Welfare': 100, Railways: 200 },
      },
      17: {
        totalQuestions: 1200,
        activeMps: 46,
        byMinistry: { 'Health and Family Welfare': 150, Railways: 220 },
      },
      18: {
        totalQuestions: 800,
        activeMps: 44,
        byMinistry: { 'Health and Family Welfare': 160, Railways: 80 },
      },
    },
    sampleMps: [{ name: 'Supriya Sadanand Sule', constituency: 'Baramati', party: 'NCP(SP)', questions: 2065 }],
  },
  {
    id: 'kerala',
    name: 'Kerala',
    seats: 20,
    populationMillions: 35,
    clusterLabel: 'Coastal, Health & Services',
    topSittingMp: 'Shashi Tharoor',
    terms: {
      16: {
        totalQuestions: 500,
        activeMps: 19,
        byMinistry: { 'Health and Family Welfare': 100, Railways: 50 },
      },
      17: {
        totalQuestions: 600,
        activeMps: 20,
        byMinistry: { 'Health and Family Welfare': 150, Railways: 60 },
      },
      18: {
        totalQuestions: 400,
        activeMps: 20,
        byMinistry: { 'Health and Family Welfare': 120, Railways: 40 },
      },
    },
    sampleMps: [{ name: 'Shashi Tharoor', constituency: 'Thiruvananthapuram', party: 'INC', questions: 890 }],
  },
];

test('computeStateMapMetrics computes questions per seat and heartland ratios', () => {
  const perSeat = computeStateMapMetrics(MOCK_STATES, 'volume', 'all', 'per_seat', 'Railways');
  const mh = perSeat.find((s) => s.id === 'maharashtra')!;
  const kl = perSeat.find((s) => s.id === 'kerala')!;
  assert.equal(mh.displayValue, '62.5'); // 3000 / 48
  assert.equal(kl.displayValue, '75.0'); // 1500 / 20

  const heartland = computeStateMapMetrics(MOCK_STATES, 'heartland', 'all', 'per_seat', 'Railways');
  const mhHeart = heartland.find((s) => s.id === 'maharashtra')!;
  assert.ok(mhHeart.value > 1.0); // Maharashtra asks more Railways than national avg
});

test('computeStateDetails computes over-asking ratio relative to national share', () => {
  const details = computeStateDetails(MOCK_STATES[1], MOCK_STATES, 'all');
  assert.equal(details.totalQuestions, 1500);
  const health = details.topMinistries.find((m) => m.ministry === 'Health and Family Welfare')!;
  assert.ok(health.stateSharePct > health.indiaSharePct);
  assert.ok(health.overAskingRatio > 1);
});

test('computeTrendsData identifies risers and fallers from 16th to 18th', () => {
  const trends = computeTrendsData(MOCK_STATES, 'maharashtra', 'change');
  assert.equal(trends.risers[0].ministry, 'Health and Family Welfare');
  assert.equal(trends.fallers[0].ministry, 'Railways');
  assert.equal(Math.round(trends.risers[0].deltaPts), 10); // 10% -> 20%
  assert.equal(Math.round(trends.fallers[0].deltaPts), -10); // 20% -> 10%
});
