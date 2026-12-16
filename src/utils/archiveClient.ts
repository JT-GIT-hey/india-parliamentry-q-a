import type {
  ArchiveGeoData,
  ArchiveHouse,
  ArchiveLexicon,
  ArchiveMapData,
  ArchiveMeta,
  FullTextMeta,
  LiveQuestionRow,
  QuestionDetailData,
  RawMpEntry,
} from '../types/archive';
import type { QuestionRecord } from '../types/parliament';

const REMOTE_DATA_BASE = 'https://parliament-questions.pages.dev/data';

export const SECTORS: Array<[string, string, string[]]> = [
  [
    'Economy, finance and industry',
    '#b88a2a',
    [
      'finance',
      'commerce-and-industry',
      'micro-small-and-medium-enterprises',
      'corporate-affairs',
      'textiles',
      'chemicals-and-fertilizers',
      'steel',
      'mines',
      'coal',
      'heavy-industries',
      'consumer-affairs-food-and-public-distribution',
      'planning',
      'statistics-and-programme-implementation',
    ],
  ],
  [
    'Agriculture and rural India',
    '#2e7d4f',
    [
      'agriculture-and-farmers-welfare',
      'rural-development',
      'fisheries-animal-husbandry-and-dairying',
      'food-processing-industries',
      'panchayati-raj',
      'cooperation',
      'development-of-north-eastern-region',
    ],
  ],
  [
    'Health, welfare and social justice',
    '#8c2f39',
    [
      'health-and-family-welfare',
      'ayush',
      'women-and-child-development',
      'social-justice-and-empowerment',
      'tribal-affairs',
      'minority-affairs',
      'labour-and-employment',
    ],
  ],
  [
    'Education, skills, culture and sport',
    '#2b5f8a',
    [
      'education',
      'skill-development-and-entrepreneurship',
      'culture',
      'tourism',
      'youth-affairs-and-sports',
      'information-and-broadcasting',
    ],
  ],
  [
    'Infrastructure, energy and water',
    '#1f7a7a',
    [
      'railways',
      'road-transport-and-highways',
      'civil-aviation',
      'ports-shipping-and-waterways',
      'housing-and-urban-affairs',
      'jal-shakti',
      'power',
      'new-and-renewable-energy',
      'petroleum-and-natural-gas',
      'communications',
      'communications-and-information-technology',
      'electronics-and-information-technology',
    ],
  ],
  [
    'Security, law, science and governance',
    '#4a5568',
    [
      'home-affairs',
      'defence',
      'external-affairs',
      'law-and-justice',
      'personnel-public-grievances-and-pensions',
      'environment-forest-and-climate-change',
      'science-and-technology',
      'earth-sciences',
      'atomic-energy',
      'space',
      'parliamentary-affairs',
      'overseas-indian-affairs',
      'prime-minister',
    ],
  ],
];

async function decodeResponseBuffer(buf: ArrayBuffer): Promise<Uint8Array> {
  const u = new Uint8Array(buf);
  if (u.length >= 2 && u[0] === 0x1f && u[1] === 0x8b) {
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return u;
}

export async function fetchJsonOrGzip<T>(localPath: string, remoteFallbackPath?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(localPath);
    if (!res.ok && remoteFallbackPath) {
      res = await fetch(remoteFallbackPath);
    }
  } catch (err) {
    if (remoteFallbackPath) {
      res = await fetch(remoteFallbackPath);
    } else {
      throw err;
    }
  }
  if (!res.ok) {
    throw new Error(`Failed to fetch ${localPath} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  const decoded = await decodeResponseBuffer(buf);
  return JSON.parse(new TextDecoder().decode(decoded)) as T;
}

async function fetchBinaryGzip(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  return decodeResponseBuffer(buf);
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatArchiveDate(yyyymmdd: number): string {
  const s = String(yyyymmdd);
  if (s.length !== 8) return s;
  const mon = MON[parseInt(s.slice(4, 6), 10) - 1] || '';
  return `${parseInt(s.slice(6, 8), 10)} ${mon} ${s.slice(0, 4)}`;
}

export function formatIsoYmd(yyyymmdd: number): string {
  const s = String(yyyymmdd);
  if (s.length !== 8) return s;
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

// --- Lexicon & Query Engine ---

export interface CompiledLexicon {
  ready: boolean;
  variants: Array<[RegExp, string]>;
  concepts: Array<{ label: string; terms: string[]; trig: RegExp[] }>;
  stop: Set<string>;
  parties: Record<string, string[]>;
  months: Record<string, number>;
}

export function compileLexicon(raw: ArchiveLexicon): CompiledLexicon {
  return {
    ready: true,
    variants: (raw.variants || []).map(([p, r]) => [new RegExp(p, 'g'), ` ${r} `]),
    concepts: Object.values(raw.concepts || {}).map((c) => ({
      label: c.label,
      terms: c.terms,
      trig: (c.triggers || []).map(
        (t) =>
          new RegExp(
            `(?<![a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`
          )
      ),
    })),
    stop: new Set(raw.stop || []),
    parties: raw.parties || {},
    months: raw.months || {},
  };
}

const EMPTY_LEX: CompiledLexicon = {
  ready: false,
  variants: [],
  concepts: [],
  stop: new Set(),
  parties: {},
  months: {},
};

export function lexNorm(text: string, lex: CompiledLexicon): string {
  let t = String(text || '').toLowerCase().replace(/\u2019/g, "'");
  if (lex.ready) {
    for (const [rx, rep] of lex.variants) {
      t = t.replace(rx, rep);
    }
  }
  return t.replace(/\s+/g, ' ').trim();
}

const _wordRxCache: Record<string, RegExp> = {};
export function wordRx(term: string): RegExp {
  if (!_wordRxCache[term]) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    _wordRxCache[term] = new RegExp(`(?<![a-z0-9])${escaped}(?:s|es)?(?![a-z0-9])`);
  }
  return _wordRxCache[term];
}

export interface QueryGroup {
  alts: string[];
  strict?: boolean;
  own?: Set<string>;
  phrase?: boolean;
}

export interface ParsedLiveTextQuery {
  groups: QueryGroup[];
  words: string[];
  labels: string[];
  excl: string[];
  normChanged: boolean;
}

export function parseLiveTextQuery(q: string, lex: CompiledLexicon): ParsedLiveTextQuery {
  let src = String(q || '');
  const phrases: string[] = [];
  const excl: string[] = [];

  src = src.replace(/"([^"]+)"/g, (_, p) => {
    const n = lexNorm(p, lex);
    if (n) phrases.push(n);
    return ' ';
  });
  src = src.replace(/(?:^|\s)-([A-Za-z0-9][\w+\-]*)/g, (_, w) => {
    excl.push(lexNorm(w, lex));
    return ' ';
  });

  const nq = lexNorm(src, lex);
  const groups: QueryGroup[] = [];
  const labels: string[] = [];
  let rest = ` ${nq} `;

  if (lex.ready) {
    for (const c of lex.concepts) {
      for (const rx of c.trig) {
        const m = rest.match(rx);
        if (m) {
          rest = rest.replace(rx, ' ');
          const alts = [...new Set([m[0], ...c.terms])];
          groups.push({ alts, strict: true, own: new Set([m[0]]) });
          labels.push(c.label);
          break;
        }
      }
    }
  }

  for (const p of phrases) {
    groups.push({ alts: [p], strict: true, own: new Set([p]), phrase: true });
  }
  for (const t of rest.split(/\s+/).filter(Boolean)) {
    groups.push({ alts: [t] });
  }

  const words = [
    ...new Set([
      ...groups.flatMap((g) => g.alts.filter((a) => !/\s/.test(a))),
      ...phrases.flatMap((p) => p.split(' ')),
    ]),
  ];

  return {
    groups,
    words,
    labels,
    excl,
    normChanged: nq !== src.toLowerCase().replace(/\s+/g, ' ').trim() || phrases.length > 0,
  };
}

const PLAB: Record<string, string[]> = {
  NCP: ['NCP', 'NCP(SP)'],
  'JD(U)': ['JD(U)', 'JDU'],
};

export interface ParsedLiveFilters {
  rest: string;
  from: number;
  to: number;
  parties: string[];
  type: 0 | 1 | null;
  house: ArchiveHouse | null;
  ministries: string[];
  notes: string[];
  mpText: string;
  state: string;
}

export function extractLiveQueryFilters(
  q: string,
  activeHouse: ArchiveHouse,
  meta: ArchiveMeta | null,
  lex: CompiledLexicon
): ParsedLiveFilters {
  const ops: Array<[string, string]> = [];
  const src0 = String(q || '').replace(
    /\b(party|ministry|year|house|type|mp|asker|state):("[^"]+"|\S+)/gi,
    (_, k, v) => {
      ops.push([k.toLowerCase(), v.replace(/^"|"$/g, '')]);
      return ' ';
    }
  );
  const quoted: string[] = [];
  let raw =
    ' ' +
    src0.replace(/"[^"]*"/g, (m) => {
      quoted.push(m);
      return ` \u0001${quoted.length - 1}\u0001 `;
    }) +
    ' ';

  const f: ParsedLiveFilters = {
    rest: '',
    from: 0,
    to: 0,
    parties: [],
    type: null,
    house: null,
    ministries: [],
    notes: [],
    mpText: '',
    state: '',
  };

  if (!lex.ready) {
    return { ...f, rest: src0.trim() };
  }

  const take = (rx: RegExp) => {
    const m = raw.match(rx);
    if (m) raw = raw.replace(rx, ' ');
    return m;
  };

  for (const [k, v0] of ops) {
    const v = v0.trim();
    const lv = v.toLowerCase();
    if (k === 'party') {
      let lab = v;
      for (const [l, al] of Object.entries(lex.parties)) {
        if (l.toLowerCase() === lv || al.includes(lv)) {
          lab = l;
          break;
        }
      }
      f.parties.push(...(PLAB[lab] || [lab]));
      f.notes.push(`party ${lab}`);
    } else if (k === 'ministry') {
      const hit = meta
        ? meta.ministries.filter(
            (m) => m.name.toLowerCase().includes(lv) || m.slug.includes(lv.replace(/\s+/g, '-'))
          )
        : [];
      f.ministries.push(...hit.map((m) => m.slug));
      f.notes.push(
        hit.length
          ? `ministry ${hit.map((m) => m.name).slice(0, 2).join(' / ')}`
          : `no ministry named "${v}"`
      );
      if (!hit.length) f.ministries.push('__none__');
    } else if (k === 'year') {
      const m = v.match(/^(\d{4})(?:\s*[-–]\s*(\d{4}))?$/);
      if (m) {
        f.from = +m[1] * 10000 + 101;
        f.to = +(m[2] || m[1]) * 10000 + 1231;
      }
    } else if (k === 'house') {
      f.house = /^(rs|rajya)/.test(lv) ? 'rs' : /^(ls|lok)/.test(lv) ? 'ls' : null;
    } else if (k === 'type') {
      if (/^unstar/.test(lv)) {
        f.type = 1;
        f.notes.push('unstarred');
      } else if (/^star/.test(lv)) {
        f.type = 0;
        f.notes.push('starred');
      }
    } else if (k === 'mp' || k === 'asker') {
      f.mpText = v;
    } else if (k === 'state') {
      f.state = lv;
      f.notes.push(`state ${v}`);
    }
  }

  const MO = lex.months;
  const mon = Object.keys(MO)
    .sort((a, b) => b.length - a.length)
    .join('|');
  const ymd = (y: number, m: number, d: number) => y * 10000 + m * 100 + d;

  let d = take(
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${mon})\\.?,?\\s+(\\d{4})\\b`, 'i')
  );
  if (d) {
    f.from = f.to = ymd(+d[3], MO[d[2].toLowerCase()], +d[1]);
  } else if (
    (d = take(new RegExp(`\\b(${mon})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'i')))
  ) {
    f.from = f.to = ymd(+d[3], MO[d[1].toLowerCase()], +d[2]);
  } else if ((d = take(/\b(\d{4})-(\d{2})-(\d{2})\b/))) {
    f.from = f.to = ymd(+d[1], +d[2], +d[3]);
  } else if ((d = take(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/))) {
    f.from = f.to = ymd(+d[3], +d[2], +d[1]);
  } else if ((d = take(new RegExp(`\\b(${mon})\\.?\\s+(\\d{4})\\b`, 'i')))) {
    const m = MO[d[1].toLowerCase()];
    f.from = ymd(+d[2], m, 1);
    f.to = ymd(+d[2], m, 31);
  } else if (
    (d =
      take(/\b(?:between|from)\s+(\d{4})\s*(?:and|to|-|–|till|until)\s*(\d{4})\b/i) ||
      take(/\b(\d{4})\s*(?:-|–|to)\s*(\d{4})\b/))
  ) {
    f.from = ymd(+d[1], 1, 1);
    f.to = ymd(+d[2], 12, 31);
  } else if (
    (d =
      take(/\b(?:from|since|after|post|starting|beginning)[-\s]+(\d{4})\b/i) ||
      take(/\b(\d{4})\s*(?:onwards?|and later|and after|\+)/i))
  ) {
    f.from = ymd(+d[1], /after/i.test(d[0]) ? 12 : 1, /after/i.test(d[0]) ? 31 : 1);
  } else if ((d = take(/\b(?:before|pre|prior to|earlier than)[-\s]+(\d{4})\b/i))) {
    f.to = ymd(+d[1] - 1, 12, 31);
  } else if ((d = take(/\b(?:until|till|up to|upto|through)\s+(\d{4})\b/i))) {
    f.to = ymd(+d[1], 12, 31);
  } else if ((d = take(/\b(?:in|during|for|of)\s+((?:19|20)\d{2})\b/i) || take(/\b((?:19|20)\d{2})\b/))) {
    f.from = ymd(+d[1], 1, 1);
    f.to = ymd(+d[1], 12, 31);
  }

  if (take(/\b(?:rajya sabha|rajyasabha)\b/i)) f.house = 'rs';
  else if (take(/\b(?:lok sabha|loksabha)\b/i)) f.house = 'ls';

  if (take(/\bunstarred\b/i)) f.type = 1;
  else if (take(/\bstarred\b/i)) f.type = 0;

  for (const [lab, al] of Object.entries(lex.parties)) {
    for (const a of [...al].sort((x, y) => y.length - x.length)) {
      const short = a.length <= 4 && !a.includes(' ');
      const rx = short
        ? new RegExp(`(?<![A-Za-z])${a.toUpperCase().replace(/[()]/g, '\\$&')}(?![A-Za-z])`)
        : new RegExp(
            `(?<![a-z])${a.replace(/[()]/g, '\\$&')}(?![a-z])\\s*(?:party|mps?|members?)?`,
            'i'
          );
      if ((a === 'independent' || a === 'independents') && !/\bmps?\b/i.test(raw)) continue;
      if (take(rx)) {
        f.parties.push(...(PLAB[lab] || [lab]));
        f.notes.push(lab);
        break;
      }
    }
  }

  if (meta) {
    for (const m of meta.ministries) {
      const nm = m.name.toLowerCase();
      const al = [
        ...new Set([
          nm,
          nm.split(/\s+and\s+|,/)[0].trim(),
          ...(nm.includes('railway') ? ['railway', 'railways'] : []),
          ...(m.name === 'Home Affairs' ? ['home'] : []),
        ]),
      ];
      for (const a of al.sort((x, y) => y.length - x.length)) {
        const rx = new RegExp(`\\b${a}\\s+(?:ministry|department)\\b|\\bministry of ${a}\\b`, 'i');
        if (take(rx)) {
          f.ministries.push(m.slug);
          f.notes.push(`${m.name} ministry`);
          break;
        }
      }
    }
  }

  f.rest = raw
    .replace(/\b(?:questions?|asked|about|regarding|related|show|find|list|give|me|during|by|of|from|on|in|the)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\u0001(\d+)\u0001/g, (_, i) => quoted[+i]);

  if (f.from || f.to) {
    const MN = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const Y = (n: number) => Math.floor(n / 10000);
    const M = (n: number) => Math.floor(n / 100) % 100;
    const D = (n: number) => n % 100;
    const fd = (n: number) => `${D(n)} ${MN[M(n) - 1]} ${Y(n)}`;
    const wholeYear =
      f.from && f.to && M(f.from) === 1 && D(f.from) === 1 && M(f.to) === 12 && D(f.to) === 31;
    f.notes.push(
      f.from && f.to
        ? f.from === f.to
          ? fd(f.from)
          : wholeYear
          ? Y(f.from) === Y(f.to)
            ? `${Y(f.from)}`
            : `${Y(f.from)} to ${Y(f.to)}`
          : `${fd(f.from)} to ${fd(f.to)}`
        : f.from
        ? `from ${Y(f.from)} onwards`
        : `before ${Y(f.to) + 1}`
    );
  }
  if (f.type !== null) f.notes.push(f.type ? 'unstarred' : 'starred');
  void activeHouse;
  return f;
}

export function scoreLiveRow(r: LiveQuestionRow, qx: ParsedLiveTextQuery, lex: CompiledLexicon): number {
  if (!qx.groups.length) return 0;
  const subn = r.subn || (r.subn = lexNorm(r.subject, lex));
  const ask = (r.asker || '').toLowerCase();
  const prev = (r.prev || '').toLowerCase();
  const rs = r.sn || r.s;
  let sc = 0;
  let allInSubject = true;

  for (const g of qx.groups) {
    let best = 0;
    for (const a of g.alts) {
      const own = !g.own || g.own.has(a);
      const strict = Boolean(g.strict);
      const inSub = strict ? wordRx(a).test(subn) : subn.includes(a);
      let v = 0;
      if (inSub) v = strict ? (own ? 10 : 7) : ` ${subn}`.includes(` ${a}`) ? 10 : 5;
      else if (own && ask.includes(a)) v = 4;
      else if (strict ? wordRx(a).test(prev) : prev.includes(a)) v = own ? 3 : 2;
      else if (strict ? wordRx(a).test(rs) : rs.includes(a)) v = 1;
      if (v > best) best = v;
    }
    if (best < 5) allInSubject = false;
    sc += best;
  }

  const ownWords = qx.groups.filter((g) => !g.strict).map((g) => g.alts[0]);
  if (ownWords.length > 1 && subn.includes(ownWords.join(' '))) sc += 6;
  if (qx.groups.length > 1 && allInSubject) sc += 3;
  return sc;
}

// --- Phonetic MP Matching ---

const phon = (w: string) =>
  w
    .toLowerCase()
    .replace(/sh|ch(?=h)/g, 's')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/(.)\1+/g, '$1')
    .replace(/[aeiouy]+/g, 'a')
    .replace(/h(?=[^aeiou]|$)/g, '');

const nameToks = (s: string) =>
  String(s || '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[.']/g, ' ')
    .split(/[^a-z]+/)
    .filter((t) => t && !['shri', 'smt', 'dr', 'prof', 'adv', 'ms', 'mr', 'mrs', 'kumari'].includes(t));

type IndexedMpEntry = RawMpEntry & { _keys?: Array<{ t: string[]; p: string[] }> };

export function buildMpPhoneticIndex(dir: IndexedMpEntry[]): Map<string, Set<IndexedMpEntry>> {
  const ix = new Map<string, Set<IndexedMpEntry>>();
  for (const d of dir) {
    if (!d._keys) {
      d._keys = [d.n, ...(d.a || [])]
        .map((n) => nameToks(n))
        .filter((t) => t.length)
        .map((t) => ({ t, p: t.map(phon) }));
    }
    for (const k of d._keys) {
      for (const p of new Set(k.p)) {
        if (p.length > 2) {
          let set = ix.get(p);
          if (!set) {
            set = new Set();
            ix.set(p, set);
          }
          set.add(d);
        }
      }
    }
  }
  return ix;
}

export function matchMpInText(
  text: string,
  explicit: boolean,
  activeHouse: ArchiveHouse,
  dirs: Record<ArchiveHouse, RawMpEntry[]>,
  lex: CompiledLexicon,
  idxCache: Partial<Record<ArchiveHouse, Map<string, Set<IndexedMpEntry>>>>
): { d: RawMpEntry; house: ArchiveHouse; gram: string } | null {
  const words = (text.match(/[A-Za-z][A-Za-z'.\-]*/g) || [])
    .map((w) => w.replace(/[.']/g, ''))
    .filter(Boolean);
  let best: { d: RawMpEntry; house: ArchiveHouse; gram: string; n: number } | null = null;
  const order: ArchiveHouse[] = [activeHouse, activeHouse === 'ls' ? 'rs' : 'ls'];

  for (const n of explicit ? [4, 3, 2, 1] : [4, 3, 2]) {
    for (let i = 0; i + n <= words.length; i++) {
      const gram = words.slice(i, i + n);
      if (gram.some((w) => lex.stop.has(w.toLowerCase()))) continue;
      const gp = gram.map((w) => phon(w));
      const full = gram.filter((w) => w.length > 1);
      const ini = gram.filter((w) => w.length === 1);
      if (
        full.length < 1 ||
        (n === 2 && full.length < 2 && ini.length === 0) ||
        (n === 1 && (!explicit || full[0].length < 4))
      ) {
        continue;
      }

      const hits: Array<{ d: IndexedMpEntry; h: ArchiveHouse; exact: boolean; cur: boolean }> = [];
      for (const h of order) {
        const list = dirs[h] || [];
        if (!list.length) continue;
        if (!idxCache[h]) idxCache[h] = buildMpPhoneticIndex(list);
        const ix = idxCache[h]!;
        const cands = new Set<IndexedMpEntry>();
        for (const w of full) {
          for (const d of ix.get(phon(w)) || []) cands.add(d);
        }
        for (const d of cands) {
          for (const k of d._keys || []) {
            if (!full.every((w) => k.p.includes(phon(w)))) continue;
            if (!ini.every((w) => k.t.some((t) => t[0] === w.toLowerCase()))) continue;
            const exact =
              k.p.length === gp.length && [...k.p].sort().join() === [...gp].sort().join();
            hits.push({ d, h, exact, cur: h === activeHouse });
            break;
          }
        }
      }
      if (!hits.length) continue;
      const ex = hits.filter((x) => x.exact);
      const pool = ex.length ? ex : hits;
      const persons = new Set(pool.map((x) => x.d.n.toLowerCase()));
      if (!ex.length && pool.length > 1 && persons.size > 1) continue;
      pool.sort((a, b) => Number(b.cur) - Number(a.cur) || b.d.q - a.d.q);
      const cand = { d: pool[0].d, house: pool[0].h, gram: gram.join(' '), n };
      if (!best || n > best.n) best = cand;
    }
    if (best) break;
  }
  return best;
}

// --- Full-Text Inverted Index (Varint + Delta binary shards) ---

export const ftNorm = (w: string) =>
  w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;

export const ftHash = (w: string): number => {
  let h = 5381;
  for (let i = 0; i < w.length; i++) {
    h = (h * 33 + w.charCodeAt(i)) >>> 0;
  }
  return h;
};

export function decodeFtShardBinary(buf: Uint8Array): Map<string, Uint32Array> {
  const map = new Map<string, Uint32Array>();
  let i = 0;
  const rd = () => {
    let v = 0;
    let sh = 0;
    let b: number;
    do {
      b = buf[i++];
      v += (b & 127) * 2 ** sh;
      sh += 7;
    } while (b & 128);
    return v;
  };
  while (i < buf.length) {
    const L = rd();
    const w = String.fromCharCode(...buf.subarray(i, i + L));
    i += L;
    const c = rd();
    const a = new Uint32Array(c);
    let prev = 0;
    for (let k = 0; k < c; k++) {
      prev += rd();
      a[k] = prev;
    }
    map.set(w, a);
  }
  return map;
}

export function intersectFtLists(lists: Uint32Array[]): number[] {
  if (!lists.length) return [];
  const sorted = [...lists].sort((x, y) => x.length - y.length);
  let cur: number[] = Array.from(sorted[0]);
  for (let k = 1; k < sorted.length && cur.length; k++) {
    const o = sorted[k];
    const out: number[] = [];
    let j = 0;
    for (const d of cur) {
      while (j < o.length && o[j] < d) j++;
      if (j < o.length && o[j] === d) out.push(d);
    }
    cur = out;
  }
  return cur;
}

// --- Singleton Data Loader & Cache ---

class ArchiveClient {
  meta: Record<ArchiveHouse, ArchiveMeta | null> = { ls: null, rs: null };
  dir: Record<ArchiveHouse, RawMpEntry[]> = { ls: [], rs: [] };
  lexicon: CompiledLexicon = EMPTY_LEX;
  ministryName: Record<ArchiveHouse, Record<string, string>> = { ls: {}, rs: {} };
  schemeName: Record<number, string> = {};
  schemeIdByName: Record<string, number> = {};
  loadedMinistries: Record<string, LiveQuestionRow[]> = {};
  loadedMps: Record<string, LiveQuestionRow[]> = {};
  qChunks: Record<string, Array<[string, string, string, string | null, string | null]>> = {};
  ftMeta: Partial<Record<ArchiveHouse, FullTextMeta>> = {};
  ftShards: Record<string, Map<string, Uint32Array>> = {};
  mpPhoneticIdx: Partial<Record<ArchiveHouse, Map<string, Set<IndexedMpEntry>>>> = {};

  private bootPromise: Promise<void> | null = null;
  private mapPromise: Promise<{ geo: ArchiveGeoData; map: ArchiveMapData }> | null = null;

  async init(): Promise<void> {
    if (this.bootPromise) return this.bootPromise;
    this.bootPromise = (async () => {
      const [lsMeta, rsMeta, lsDir, rsDir, rawLex] = await Promise.all([
        fetchJsonOrGzip<ArchiveMeta>('./data/meta.json', `${REMOTE_DATA_BASE}/meta.json`),
        fetchJsonOrGzip<ArchiveMeta>('./data/rs/meta.json', `${REMOTE_DATA_BASE}/rs/meta.json`).catch(
          () => null
        ),
        fetchJsonOrGzip<RawMpEntry[]>(
          './data/mp/ls/dir.json.gz',
          `${REMOTE_DATA_BASE}/mp/ls/dir.json.gz`
        ).catch(() => []),
        fetchJsonOrGzip<RawMpEntry[]>(
          './data/mp/rs/dir.json.gz',
          `${REMOTE_DATA_BASE}/mp/rs/dir.json.gz`
        ).catch(() => []),
        fetchJsonOrGzip<ArchiveLexicon>(
          './data/lexicon.json',
          `${REMOTE_DATA_BASE}/lexicon.json`
        ).catch(() => null),
      ]);

      this.meta.ls = lsMeta;
      this.meta.rs = rsMeta;

      for (const s of lsMeta.schemes || []) {
        this.schemeName[s.id] = s.name;
        this.schemeIdByName[s.name] = s.id;
      }
      for (const m of lsMeta.ministries || []) {
        this.ministryName.ls[m.slug] = m.name;
      }
      if (rsMeta) {
        for (const m of rsMeta.ministries || []) {
          this.ministryName.rs[m.slug] = m.name;
        }
      }

      const enrich = (arr: RawMpEntry[]) =>
        arr.map((d) => ({
          ...d,
          hay: [d.n, ...(d.a || []), ...(d.t || []).flatMap((t) => [t[1], t[2], t[3]]), d.p || '']
            .join(' ')
            .toLowerCase(),
        }));

      this.dir.ls = enrich(lsDir);
      this.dir.rs = enrich(rsDir);
      if (rawLex) this.lexicon = compileLexicon(rawLex);
    })();
    return this.bootPromise;
  }

  async loadMapBundle(): Promise<{ geo: ArchiveGeoData; map: ArchiveMapData }> {
    if (this.mapPromise) return this.mapPromise;
    this.mapPromise = Promise.all([
      fetchJsonOrGzip<ArchiveGeoData>('./data/map/geo.json', `${REMOTE_DATA_BASE}/map/geo.json`),
      fetchJsonOrGzip<ArchiveMapData>('./data/map/map.json.gz', `${REMOTE_DATA_BASE}/map/map.json.gz`),
    ]).then(([geo, map]) => ({ geo, map }));
    return this.mapPromise;
  }

  private remoteHouseBase(house: ArchiveHouse): string {
    return house === 'ls' ? REMOTE_DATA_BASE : `${REMOTE_DATA_BASE}/rs`;
  }

  private remoteMpBase(house: ArchiveHouse): string {
    return `${REMOTE_DATA_BASE}/mp/${house}`;
  }

  async loadMinistry(house: ArchiveHouse, slug: string): Promise<LiveQuestionRow[]> {
    const cacheKey = `${house}:${slug}`;
    if (this.loadedMinistries[cacheKey]) return this.loadedMinistries[cacheKey];

    type RawIdxTuple = [
      'LS' | 'RS',
      number,
      number,
      0 | 1,
      number,
      string,
      string,
      string,
      number[],
      number,
      string,
      string?,
      number[]?
    ];
    const rows = await fetchJsonOrGzip<RawIdxTuple[]>(`${this.remoteHouseBase(house)}/idx/${slug}.json.gz`);
    const mName = this.ministryName[house][slug] || slug;

    const mapped: LiveQuestionRow[] = rows.map((r, p) => {
      const tags = r[8] || [];
      const kw = r[11] || '';
      const subject = r[5] || '';
      const asker = r[6] || '';
      const party = r[7] || '';
      const prev = r[10] || '';
      return {
        uid: `${house}:${slug}:${p}`,
        house,
        h: r[0],
        lok: r[1],
        sess: r[2],
        type: r[3],
        date: r[4],
        subject,
        asker,
        party,
        tags,
        qno: r[9],
        prev,
        kw,
        mp: r[12] || [],
        m: slug,
        p,
        s: `${subject} ${asker} ${party} ${prev} ${kw} ${tags
          .map((t) => this.schemeName[t] || '')
          .join(' ')} ${mName}`.toLowerCase(),
      };
    });

    this.loadedMinistries[cacheKey] = mapped;
    return mapped;
  }

  async loadMpQuestions(house: ArchiveHouse, mpId: string): Promise<LiveQuestionRow[]> {
    const cacheKey = `${house}:${mpId}`;
    if (this.loadedMps[cacheKey]) return this.loadedMps[cacheKey];

    type RawMpTuple = [
      number, // lok
      number, // sess
      0 | 1,  // type
      number, // date
      string, // subject
      string, // asker
      string, // party
      number[], // tags
      number, // qno
      string, // prev
      number[], // mp indices
      string, // ministry slug
      number  // p position inside ministry
    ];

    const rows = await fetchJsonOrGzip<RawMpTuple[]>(`${this.remoteMpBase(house)}/m/${mpId}.json.gz`);
    const mapped: LiveQuestionRow[] = rows.map((r) => {
      const tags = r[7] || [];
      const mSlug = r[11];
      const mName = this.ministryName[house][mSlug] || mSlug;
      return {
        uid: `${house}:${mSlug}:${r[12]}`,
        house,
        h: house === 'ls' ? 'LS' : 'RS',
        lok: r[0],
        sess: r[1],
        type: r[2],
        date: r[3],
        subject: r[4] || '',
        asker: r[5] || '',
        party: r[6] || '',
        tags,
        qno: r[8],
        prev: r[9] || '',
        kw: '',
        mp: r[10] || [],
        m: mSlug,
        p: r[12],
        s: `${r[4]} ${r[5]} ${r[6]} ${r[9]} ${tags
          .map((t) => this.schemeName[t] || '')
          .join(' ')} ${mName}`.toLowerCase(),
      };
    });

    this.loadedMps[cacheKey] = mapped;
    return mapped;
  }

  async loadQuestionDetail(row: LiveQuestionRow): Promise<QuestionDetailData> {
    if (row.customDetail) {
      return {
        q: row.customDetail.q,
        by: row.customDetail.by,
        a: row.customDetail.a,
        pdf: row.customDetail.pdf || null,
        orig: row.customDetail.orig || null,
      };
    }

    const chunkIdx = Math.floor(row.p / 200);
    const cacheKey = `${row.house}:${row.m}-${chunkIdx}`;
    if (!this.qChunks[cacheKey]) {
      this.qChunks[cacheKey] = await fetchJsonOrGzip(
        `${this.remoteHouseBase(row.house)}/q/${row.m}-${chunkIdx}.json.gz`
      );
    }
    const tuple = this.qChunks[cacheKey][row.p - chunkIdx * 200];
    return {
      q: tuple?.[0] || '',
      by: tuple?.[1] || '',
      a: tuple?.[2] || '',
      pdf: tuple?.[3] || null,
      orig: tuple?.[4] || null,
    };
  }

  async ftSearch(
    house: ArchiveHouse,
    groups: QueryGroup[]
  ): Promise<{ hits: Map<string, Set<number>>; used: string[]; ignored: string[] }> {
    if (!this.ftMeta[house]) {
      this.ftMeta[house] = await fetchJsonOrGzip<FullTextMeta>(
        `${REMOTE_DATA_BASE}/ft/${house}/meta.json`
      );
    }
    const M = this.ftMeta[house]!;
    if (!M.stopSet) M.stopSet = new Set(M.stop);
    const stop = M.stopSet;
    const used: string[] = [];
    const ignored: string[] = [];
    const gl: string[][] = [];

    for (const g of groups) {
      const ws: string[] = [];
      for (const t of g.alts) {
        if (/\s/.test(t)) continue;
        for (const w of t.match(/[a-z0-9]{3,}/g) || []) {
          const n = ftNorm(w);
          if (stop.has(n)) ignored.push(n);
          else ws.push(n);
        }
      }
      if (ws.length) {
        gl.push([...new Set(ws)]);
        used.push(...ws);
      }
    }

    if (!used.length) return { hits: new Map(), used, ignored };

    const lists = await Promise.all(
      gl.map(async (ws) => {
        const ls = await Promise.all(
          ws.map(async (w) => {
            const shardNum = ftHash(w) % M.shards;
            const shardKey = `${house}:${shardNum}`;
            if (!this.ftShards[shardKey]) {
              const bin = await fetchBinaryGzip(
                `${REMOTE_DATA_BASE}/ft/${house}/${shardNum}.bin.gz`
              );
              this.ftShards[shardKey] = decodeFtShardBinary(bin);
            }
            return this.ftShards[shardKey].get(w) || new Uint32Array(0);
          })
        );
        if (ls.length === 1) return ls[0];
        const union = [...new Set(ls.flatMap((a) => [...a]))].sort((x, y) => x - y);
        return Uint32Array.from(union);
      })
    );

    const docs = intersectFtLists(lists);
    const hits = new Map<string, Set<number>>();
    let m = 0;
    for (const d of docs) {
      while (m + 1 < M.off.length && M.off[m + 1] <= d) m++;
      const sl = M.slugs[m];
      let set = hits.get(sl);
      if (!set) {
        set = new Set<number>();
        hits.set(sl, set);
      }
      set.add(d - M.off[m]);
    }
    return { hits, used, ignored };
  }

  convertCustomQuestion(q: QuestionRecord): LiveQuestionRow {
    const house: ArchiveHouse = q.house === 'rajya_sabha' ? 'rs' : 'ls';
    const slug = q.ministry.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const ymdNum = parseInt(q.date.replace(/-/g, ''), 10) || 20260101;
    const tagIds = q.schemes
      .map((name) => this.schemeIdByName[name])
      .filter((id): id is number => id !== undefined);
    const askerNames = q.askers.map((a) => a.name).join(', ');
    return {
      uid: `custom:${q.id}`,
      house,
      h: house === 'ls' ? 'LS' : 'RS',
      lok: q.lokSabhaTerm || (house === 'ls' ? 18 : 0),
      sess: q.session,
      type: q.type === 'Starred' ? 0 : 1,
      date: ymdNum,
      subject: q.subject,
      asker: askerNames,
      party: q.leadParty || q.askers[0]?.party || '',
      tags: tagIds,
      qno: q.number,
      prev: q.questionText.slice(0, 140),
      kw: q.states.join(' '),
      mp: [],
      m: slug,
      p: -1,
      s: `${q.subject} ${askerNames} ${q.leadParty || ''} ${q.questionText.slice(0, 260)} ${q.schemes.join(
        ' '
      )} ${q.ministry} ${q.states.join(' ')}`.toLowerCase(),
      customDetail: {
        q: q.questionText,
        by: q.ministerTitle,
        a: q.answerText,
        pdf: q.pdfUrl,
        orig: q.originalMinistryLabel,
      },
    };
  }
}

export const archiveClient = new ArchiveClient();

export function exportLiveRowsCsv(
  rows: LiveQuestionRow[],
  house: ArchiveHouse,
  ministryNameMap: Record<string, string>,
  schemeNameMap: Record<number, string>
): string {
  const escCell = (v: string) => {
    if (/[",\n\r]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
    return v;
  };
  const header = [
    'House',
    'Ministry',
    'Lok Sabha',
    'Session',
    'Type',
    'Question no',
    'Date',
    'Subject',
    'Asker(s)',
    'Party',
    'Schemes and topics',
  ];
  const lines = [header.map(escCell).join(',')];
  const houseLabel = house === 'ls' ? 'Lok Sabha' : 'Rajya Sabha';
  for (const r of rows) {
    lines.push(
      [
        houseLabel,
        ministryNameMap[r.m] || r.m,
        r.lok ? String(r.lok) : '',
        String(r.sess),
        r.type === 0 ? 'Starred' : 'Unstarred',
        String(r.qno),
        formatIsoYmd(r.date),
        r.subject,
        r.asker,
        r.party,
        r.tags.map((id) => schemeNameMap[id] || '').filter(Boolean).join('; '),
      ]
        .map(escCell)
        .join(',')
    );
  }
  return '\uFEFF' + lines.join('\n');
}
