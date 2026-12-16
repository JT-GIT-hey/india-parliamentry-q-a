import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHighlightSegments,
  exportQuestionsCsv,
  filterAndScoreQuestions,
  formatIndianNumber,
  parseSearchQuery,
} from './searchEngine';
import type { QuestionRecord, SearchFilters } from '../types/parliament';

const SAMPLE_QUESTIONS: QuestionRecord[] = [
  {
    id: 'ls-18-3218',
    house: 'lok_sabha',
    number: 3218,
    type: 'Unstarred',
    lokSabhaTerm: 18,
    session: 6,
    date: '2025-12-18',
    year: 2025,
    subject: 'Benefits under PMAY-U in Maharashtra',
    ministry: 'Housing and Urban Affairs',
    askers: [{ name: 'Vishaldada Prakashbapu Patil', party: 'IND', state: 'Maharashtra' }],
    leadParty: 'IND',
    states: ['Maharashtra'],
    schemes: ['PM Awas Yojana (Urban and Gramin)'],
    questionText: '(a) whether families in Maharashtra face delays under PMAY-U;',
    answerText: 'The Ministry is reviewing urban housing documentation across Maharashtra.',
    ministerTitle: 'Minister of State, Shri Tokhan Sahu',
  },
  {
    id: 'ls-17-102',
    house: 'lok_sabha',
    number: 102,
    type: 'Starred',
    lokSabhaTerm: 17,
    session: 12,
    date: '2023-07-24',
    year: 2023,
    subject: 'Air Pollution and Stubble Burning Controls',
    ministry: 'Environment, Forest and Climate Change',
    askers: [{ name: 'Shashi Tharoor', party: 'INC', state: 'Kerala' }],
    leadParty: 'INC',
    states: ['Kerala'],
    schemes: ['National Clean Air Programme / air pollution'],
    questionText: '(a) steps taken to curb stubble burning in northern states;',
    answerText: 'Happy Seeder and bamboo bio-fuel initiatives have reduced paddy residue burning.',
    ministerTitle: 'Minister of Environment, Forest and Climate Change',
  },
  {
    id: 'rs-268-45',
    house: 'rajya_sabha',
    number: 45,
    type: 'Unstarred',
    session: 268,
    date: '2025-07-28',
    year: 2025,
    subject: 'Ayushman Bharat Coverage in Kerala',
    ministry: 'Health and Family Welfare',
    askers: [{ name: 'John Brittas', party: 'CPI(M)', state: 'Kerala' }],
    leadParty: 'CPI(M)',
    states: ['Kerala'],
    schemes: ['Ayushman Bharat (PM-JAY)'],
    questionText: '(a) total number of hospitals empanelled under AB-PMJAY in Kerala;',
    answerText: 'Over 580 public and private hospitals are empanelled in Kerala.',
    ministerTitle: 'Minister of Health and Family Welfare',
  },
];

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

test('formatIndianNumber formats lakhs and crores accurately', () => {
  assert.equal(formatIndianNumber(174283), '1,74,283');
  assert.equal(formatIndianNumber(977), '977');
  assert.equal(formatIndianNumber(12345678), '1,23,45,678');
});

test('parseSearchQuery handles operators, phrases, exclusions, and date ranges', () => {
  const parsed = parseSearchQuery('party:INC ministry:health year:2019-2021 "exact phrase" -stubble');
  assert.equal(parsed.party, 'INC');
  assert.equal(parsed.ministry, 'health');
  assert.equal(parsed.yearFrom, 2019);
  assert.equal(parsed.yearTo, 2021);
  assert.deepEqual(parsed.phrases, ['exact phrase']);
  assert.deepEqual(parsed.excluded, ['stubble']);

  const rangeParsed = parseSearchQuery('PMAY 2020 onwards');
  assert.equal(rangeParsed.yearFrom, 2020);
  assert.deepEqual(rangeParsed.terms, ['pmay']);
});

test('filterAndScoreQuestions separates houses and toggles full-text whole-word search', () => {
  // Without fullText, "bamboo" only exists in answerText of ls-17-102 so should return 0
  const metaOnly = filterAndScoreQuestions(SAMPLE_QUESTIONS, {
    ...DEFAULT_FILTERS,
    query: 'bamboo',
    fullText: false,
  });
  assert.equal(metaOnly.items.length, 0);

  // With fullText enabled, whole-word "bamboo" matches ls-17-102
  const withFull = filterAndScoreQuestions(SAMPLE_QUESTIONS, {
    ...DEFAULT_FILTERS,
    query: 'bamboo',
    fullText: true,
  });
  assert.equal(withFull.items.length, 1);
  assert.equal(withFull.items[0].id, 'ls-17-102');

  // Rajya Sabha switch finds rs-268-45
  const rsResults = filterAndScoreQuestions(SAMPLE_QUESTIONS, {
    ...DEFAULT_FILTERS,
    house: 'rajya_sabha',
    query: 'Ayushman',
  });
  assert.equal(rsResults.items.length, 1);
  assert.equal(rsResults.items[0].id, 'rs-268-45');
});

test('buildHighlightSegments highlights matched query tokens safely', () => {
  const segs = buildHighlightSegments('Benefits in Maharashtra under PMAY', ['Maharashtra', 'PMAY']);
  assert.equal(segs.filter((s) => s.hit).length, 2);
  assert.equal(segs.map((s) => s.text).join(''), 'Benefits in Maharashtra under PMAY');
});

test('exportQuestionsCsv escapes commas and quotes properly', () => {
  const csv = exportQuestionsCsv([SAMPLE_QUESTIONS[1]]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes('"Environment, Forest and Climate Change"'));
});
