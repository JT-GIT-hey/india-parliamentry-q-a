import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileLexicon,
  decodeFtShardBinary,
  exportLiveRowsCsv,
  extractLiveQueryFilters,
  formatArchiveDate,
  ftHash,
  ftNorm,
  intersectFtLists,
  matchMpInText,
  parseLiveTextQuery,
  scoreLiveRow,
} from './archiveClient';
import type { ArchiveLexicon, ArchiveMeta, LiveQuestionRow, RawMpEntry } from '../types/archive';

const SAMPLE_LEX: ArchiveLexicon = {
  variants: [['pmay', 'pradhan mantri awas yojana']],
  concepts: {
    unemployment: {
      label: 'unemployment',
      terms: ['joblessness', 'employment', 'vacancies'],
      triggers: ['unemployment'],
    },
  },
  stop: ['the', 'and', 'government'],
  parties: { INC: ['inc', 'congress'] },
  months: { december: 12, dec: 12 },
};

const SAMPLE_META: ArchiveMeta = {
  built: '2026-12-10',
  total: 174283,
  schemes: [{ id: 22, name: 'PM Awas Yojana (Urban and Gramin)', count: 1145 }],
  ministries: [
    {
      slug: 'health-and-family-welfare',
      name: 'Health and Family Welfare',
      count: 10082,
      chunks: 51,
      first: 20140711,
      last: 20260807,
      former: [],
      years: { '2025': 863 },
      schemes: [[31, 538]],
      tagids: [31],
    },
  ],
};

test('live query operators, date parsing, and phonetic MP matching work on real archive shapes', () => {
  const lex = compileLexicon(SAMPLE_LEX);
  const f = extractLiveQueryFilters('party:INC ministry:health year:2019-2021 PMAY', 'ls', SAMPLE_META, lex);
  assert.deepEqual(f.parties, ['INC']);
  assert.deepEqual(f.ministries, ['health-and-family-welfare']);
  assert.equal(f.from, 20190101);
  assert.equal(f.to, 20211231);
  assert.equal(f.rest, 'PMAY');

  const parsed = parseLiveTextQuery('unemployment -stubble', lex);
  assert.deepEqual(parsed.excl, ['stubble']);
  assert.ok(parsed.labels.includes('unemployment'));

  const dir: RawMpEntry[] = [
    { i: 0, id: 'pinaki-misra', n: 'Pinaki Misra', q: 645, f: 20140701, l: 20240201, p: 'BJD', a: ['Pinaki Mishra'] },
  ];
  const mpMatch = matchMpInText('Pinaki Mishra', true, 'ls', { ls: dir, rs: [] }, lex, {});
  assert.equal(mpMatch?.d.id, 'pinaki-misra');
});

test('full-text binary shard decoder and list intersection decode varint deltas cleanly', () => {
  // Encode word "bamboo" -> doc ids [5, 12, 20] (deltas: 5, 7, 8)
  const word = 'bamboo';
  const bytes = [
    word.length,
    ...word.split('').map((c) => c.charCodeAt(0)),
    3, // count
    5, // doc 5
    7, // doc 12
    8, // doc 20
  ];
  const map = decodeFtShardBinary(Uint8Array.from(bytes));
  const list = map.get('bamboo')!;
  assert.deepEqual(Array.from(list), [5, 12, 20]);

  const intersected = intersectFtLists([list, Uint32Array.from([2, 12, 30])]);
  assert.deepEqual(intersected, [12]);
  assert.equal(ftNorm('farmers'), 'farmer');
  assert.ok(ftHash('bamboo') >= 0);
});

test('scoreLiveRow prioritizes subject matches and exportLiveRowsCsv formats output', () => {
  const lex = compileLexicon(SAMPLE_LEX);
  const qx = parseLiveTextQuery('PMAY', lex);
  const row: LiveQuestionRow = {
    uid: 'ls:housing:0',
    house: 'ls',
    h: 'LS',
    lok: 18,
    sess: 6,
    type: 1,
    date: 20251218,
    subject: 'Benefits under Pradhan Mantri Awas Yojana in Maharashtra',
    asker: 'Supriya Sadanand Sule',
    party: 'NCP(SP)',
    tags: [22],
    qno: 3218,
    prev: '(a) whether the Government...',
    kw: '',
    mp: [0],
    m: 'housing-and-urban-affairs',
    p: 0,
    s: 'benefits under pradhan mantri awas yojana in maharashtra supriya sadanand sule',
  };
  assert.ok(scoreLiveRow(row, qx, lex) >= 10);
  assert.equal(formatArchiveDate(20251218), '18 Dec 2025');

  const csv = exportLiveRowsCsv(
    [row],
    'ls',
    { 'housing-and-urban-affairs': 'Housing and Urban Affairs' },
    { 22: 'PM Awas Yojana (Urban and Gramin)' }
  );
  assert.ok(csv.includes('Housing and Urban Affairs'));
  assert.ok(csv.includes('2025-12-18'));
});
