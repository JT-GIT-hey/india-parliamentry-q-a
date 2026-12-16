import type {
  ParsedQuery,
  QuestionRecord,
  QuestionType,
  SearchAggregations,
  SearchFilters,
} from '../types/parliament';

const MONTHS: Record<string, string> = {
  january: '01',
  jan: '01',
  february: '02',
  feb: '02',
  march: '03',
  mar: '03',
  april: '04',
  apr: '04',
  may: '05',
  june: '06',
  jun: '06',
  july: '07',
  jul: '07',
  august: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  october: '10',
  oct: '10',
  november: '11',
  nov: '11',
  december: '12',
  dec: '12',
};

const STOPWORDS_FULLTEXT = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'are',
  'was',
  'were',
  'have',
  'has',
  'been',
  'whether',
  'government',
  'details',
  'state',
  'states',
  'country',
  'thereof',
  'if',
  'so',
  'of',
  'in',
  'to',
  'on',
  'by',
  'a',
  'an',
  'is',
  'as',
  'at',
]);

export function formatIndianNumber(value: number): string {
  const rounded = Math.round(value);
  const str = Math.abs(rounded).toString();
  if (str.length <= 3) return rounded < 0 ? `-${str}` : str;
  const lastThree = str.slice(-3);
  const rest = str.slice(0, -3);
  const grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rounded < 0 ? '-' : ''}${grouped},${lastThree}`;
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return isoDate;
  return `${day} ${monthNames[monthIdx]} ${year}`;
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function parseSearchQuery(raw: string): ParsedQuery {
  const result: ParsedQuery = {
    terms: [],
    phrases: [],
    excluded: [],
  };

  let input = raw.trim();
  if (!input) return result;

  // Extract natural date: e.g., "10 December 2019"
  input = input.replace(
    /\b(\d{1,2})\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{4})\b/gi,
    (_m, d, mon, y) => {
      const month = MONTHS[mon.toLowerCase()];
      const day = String(parseInt(d, 10)).padStart(2, '0');
      if (month) result.exactDate = `${y}-${month}-${day}`;
      return ' ';
    }
  );

  // Extract "2019 onwards" or "since 2019"
  input = input.replace(/\b(\d{4})\s+onwards\b/gi, (_m, y) => {
    result.yearFrom = parseInt(y, 10);
    return ' ';
  });
  input = input.replace(/\bsince\s+(\d{4})\b/gi, (_m, y) => {
    result.yearFrom = parseInt(y, 10);
    return ' ';
  });

  // Extract "pre 2019" or "before 2019"
  input = input.replace(/\b(?:pre|before)\s+(\d{4})\b/gi, (_m, y) => {
    result.yearTo = parseInt(y, 10) - 1;
    return ' ';
  });

  // Tokenize respecting key:"quoted value" and "exact phrase"
  const tokenRegex = /(\w+:"[^"]+"|"[^"]+"|\S+)/g;
  const rawTokens = input.match(tokenRegex) || [];

  for (const tok of rawTokens) {
    const colonIdx = tok.indexOf(':');
    if (colonIdx > 0 && !tok.startsWith('"') && !tok.startsWith('-')) {
      const key = tok.slice(0, colonIdx).toLowerCase();
      let val = tok.slice(colonIdx + 1).trim();
      if (val.startsWith('"') && val.endsWith('"')) {
        val = val.slice(1, -1);
      }
      if (!val) continue;

      if (key === 'party') {
        result.party = val;
        continue;
      }
      if (key === 'ministry') {
        result.ministry = val;
        continue;
      }
      if (key === 'state') {
        result.state = val;
        continue;
      }
      if (key === 'mp') {
        result.mp = val;
        continue;
      }
      if (key === 'type') {
        const lower = val.toLowerCase();
        if (lower === 'starred' || lower === 'oral') result.type = 'Starred';
        else if (lower === 'unstarred' || lower === 'written') result.type = 'Unstarred';
        continue;
      }
      if (key === 'year') {
        const rangeMatch = val.match(/^(\d{4})-(\d{4})$/);
        if (rangeMatch) {
          result.yearFrom = parseInt(rangeMatch[1], 10);
          result.yearTo = parseInt(rangeMatch[2], 10);
        } else if (/^\d{4}$/.test(val)) {
          const y = parseInt(val, 10);
          result.yearFrom = y;
          result.yearTo = y;
        }
        continue;
      }
    }

    if (tok.startsWith('"') && tok.endsWith('"') && tok.length > 2) {
      result.phrases.push(tok.slice(1, -1).toLowerCase());
      continue;
    }

    if (tok.startsWith('-') && tok.length > 1) {
      result.excluded.push(tok.slice(1).toLowerCase());
      continue;
    }

    const cleaned = tok.toLowerCase();
    if (cleaned === 'ministry' && result.terms.length > 0) {
      // Allow "health ministry" style searches without requiring literal "ministry" word on every match
      continue;
    }
    if (cleaned === 'mps' || cleaned === 'mp' || cleaned === 'on') {
      continue;
    }
    result.terms.push(cleaned);
  }

  return result;
}

function matchesWholeWord(haystackLower: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b${escaped}\\b`, 'i');
  return re.test(haystackLower);
}

function fuzzyWordMatch(haystackLower: string, term: string): boolean {
  if (haystackLower.includes(term)) return true;
  if (term.length < 5) return false;
  const words = haystackLower.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  for (const w of words) {
    if (Math.abs(w.length - term.length) <= 2 && levenshtein(w, term) <= 1) {
      return true;
    }
  }
  return false;
}

export function hasActiveCriteria(filters: SearchFilters): boolean {
  return Boolean(
    filters.query.trim() ||
      (filters.ministry && filters.ministry !== 'all') ||
      (filters.scheme && filters.scheme !== 'all') ||
      (filters.term && filters.term !== 'all') ||
      (filters.year && filters.year !== 'all') ||
      (filters.type && filters.type !== 'all') ||
      (filters.party && filters.party !== 'all') ||
      filters.mp.trim() ||
      filters.state.trim()
  );
}

export function filterAndScoreQuestions(
  questions: QuestionRecord[],
  filters: SearchFilters
): {
  items: QuestionRecord[];
  aggregations: SearchAggregations;
  highlightTokens: string[];
} {
  const parsed = parseSearchQuery(filters.query);

  const scored: Array<{ q: QuestionRecord; score: number }> = [];

  for (const q of questions) {
    if (q.house !== filters.house) continue;

    if (filters.ministry && filters.ministry !== 'all' && q.ministry !== filters.ministry) {
      continue;
    }
    if (filters.scheme && filters.scheme !== 'all' && !q.schemes.includes(filters.scheme)) {
      continue;
    }
    if (filters.term && filters.term !== 'all' && String(q.lokSabhaTerm || '') !== filters.term) {
      continue;
    }
    if (filters.year && filters.year !== 'all' && String(q.year) !== filters.year) {
      continue;
    }
    if (filters.type && filters.type !== 'all' && q.type !== (filters.type as QuestionType)) {
      continue;
    }
    if (filters.party && filters.party !== 'all') {
      const hasParty =
        q.leadParty === filters.party || q.askers.some((a) => a.party === filters.party);
      if (!hasParty) continue;
    }
    if (filters.mp.trim()) {
      const mpNeedle = filters.mp.trim().toLowerCase();
      const matchedMp = q.askers.some((a) => a.name.toLowerCase().includes(mpNeedle));
      if (!matchedMp) continue;
    }
    if (filters.state.trim()) {
      const stNeedle = filters.state.trim().toLowerCase();
      const matchedState = q.states.some((s) => s.toLowerCase() === stNeedle);
      if (!matchedState) continue;
    }

    // Inline query operators
    if (parsed.party) {
      const pNeedle = parsed.party.toLowerCase();
      const ok =
        (q.leadParty && q.leadParty.toLowerCase() === pNeedle) ||
        q.askers.some((a) => a.party && a.party.toLowerCase() === pNeedle);
      if (!ok) continue;
    }
    if (parsed.ministry) {
      if (!q.ministry.toLowerCase().includes(parsed.ministry.toLowerCase())) continue;
    }
    if (parsed.state) {
      const sNeedle = parsed.state.toLowerCase();
      if (!q.states.some((s) => s.toLowerCase().includes(sNeedle))) continue;
    }
    if (parsed.type && q.type !== parsed.type) {
      continue;
    }
    if (parsed.mp) {
      const mpNeedle = parsed.mp.toLowerCase();
      if (!q.askers.some((a) => fuzzyWordMatch(a.name.toLowerCase(), mpNeedle) || a.name.toLowerCase().includes(mpNeedle))) {
        continue;
      }
    }
    if (parsed.exactDate && q.date !== parsed.exactDate) {
      continue;
    }
    if (parsed.yearFrom !== undefined && q.year < parsed.yearFrom) {
      continue;
    }
    if (parsed.yearTo !== undefined && q.year > parsed.yearTo) {
      continue;
    }

    const askersText = q.askers
      .map((a) => `${a.name} ${a.party || ''} ${a.constituency || ''} ${a.state || ''}`)
      .join(' ');
    const openingText = q.questionText.slice(0, 260);
    const metaBlob = [
      q.subject,
      q.ministry,
      q.originalMinistryLabel || '',
      askersText,
      q.leadParty || '',
      q.states.join(' '),
      q.schemes.join(' '),
      openingText,
    ]
      .join(' ')
      .toLowerCase();

    const fullBlob = `${metaBlob} ${q.questionText.toLowerCase()} ${q.answerText.toLowerCase()}`;
    const searchSurface = filters.fullText ? fullBlob : metaBlob;

    // Exclusions
    let excludedHit = false;
    for (const ex of parsed.excluded) {
      if (searchSurface.includes(ex)) {
        excludedHit = true;
        break;
      }
    }
    if (excludedHit) continue;

    // Exact phrases
    let phraseMiss = false;
    for (const ph of parsed.phrases) {
      if (!searchSurface.includes(ph)) {
        phraseMiss = true;
        break;
      }
    }
    if (phraseMiss) continue;

    // Terms & scoring
    let termMiss = false;
    let score = 0;

    for (const term of parsed.terms) {
      if (filters.fullText) {
        if (STOPWORDS_FULLTEXT.has(term)) continue;
        if (!matchesWholeWord(fullBlob, term)) {
          termMiss = true;
          break;
        }
        if (matchesWholeWord(q.subject.toLowerCase(), term)) score += 12;
        else if (matchesWholeWord(metaBlob, term)) score += 6;
        else score += 3;
      } else {
        if (!fuzzyWordMatch(metaBlob, term)) {
          termMiss = true;
          break;
        }
        if (q.subject.toLowerCase().includes(term)) score += 12;
        else if (q.schemes.join(' ').toLowerCase().includes(term)) score += 8;
        else if (q.states.join(' ').toLowerCase().includes(term)) score += 7;
        else if (askersText.toLowerCase().includes(term)) score += 6;
        else score += 3;
      }
    }
    if (termMiss) continue;

    score += parsed.phrases.length * 10;
    // Mild recency tie-breaker
    score += (q.year - 2010) * 0.05;

    scored.push({ q, score });
  }

  // Sort
  if (filters.sort === 'newest') {
    scored.sort((a, b) => b.q.date.localeCompare(a.q.date) || b.q.number - a.q.number);
  } else if (filters.sort === 'oldest') {
    scored.sort((a, b) => a.q.date.localeCompare(b.q.date) || a.q.number - b.q.number);
  } else {
    scored.sort((a, b) => b.score - a.score || b.q.date.localeCompare(a.q.date));
  }

  const items = scored.map((s) => s.q);

  // Aggregations
  const yearMap = new Map<number, number>();
  const partyMap = new Map<string, number>();
  const askerMap = new Map<string, number>();

  for (const item of items) {
    yearMap.set(item.year, (yearMap.get(item.year) || 0) + 1);

    const partyKey = item.leadParty || item.askers[0]?.party;
    if (partyKey) {
      partyMap.set(partyKey, (partyMap.get(partyKey) || 0) + 1);
    }

    for (const asker of item.askers) {
      askerMap.set(asker.name, (askerMap.get(asker.name) || 0) + 1);
    }
  }

  const byYear = Array.from(yearMap.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);

  const byParty = Array.from(partyMap.entries())
    .map(([party, count]) => ({ party, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const topAskers = Array.from(askerMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 7);

  const highlightTokens = [
    ...parsed.phrases,
    ...parsed.terms.filter((t) => t.length >= 2 && (!filters.fullText || !STOPWORDS_FULLTEXT.has(t))),
  ];

  return {
    items,
    aggregations: {
      total: items.length,
      byYear,
      byParty,
      topAskers,
    },
    highlightTokens,
  };
}

export function buildHighlightSegments(
  text: string,
  tokens: string[]
): Array<{ text: string; hit: boolean }> {
  const cleanTokens = tokens.map((t) => t.trim()).filter((t) => t.length >= 2);
  if (cleanTokens.length === 0 || !text) {
    return [{ text, hit: false }];
  }

  const sorted = [...cleanTokens].sort((a, b) => b.length - a.length);
  const pattern = sorted.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const regex = new RegExp(`(${pattern})`, 'gi');

  const parts = text.split(regex);
  const lowerSet = new Set(sorted.map((t) => t.toLowerCase()));

  return parts
    .filter((p) => p.length > 0)
    .map((p) => ({
      text: p,
      hit: lowerSet.has(p.toLowerCase()),
    }));
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportQuestionsCsv(questions: QuestionRecord[]): string {
  const header = [
    'House',
    'Term',
    'Session',
    'Question No',
    'Type',
    'Date',
    'Subject',
    'Ministry',
    'Askers',
    'Lead Party',
    'States',
    'Schemes',
    'Question Text',
    'Answer Text',
  ];

  const rows = questions.map((q) => [
    q.house === 'lok_sabha' ? 'Lok Sabha' : 'Rajya Sabha',
    q.lokSabhaTerm ? String(q.lokSabhaTerm) : '',
    String(q.session),
    String(q.number),
    q.type,
    q.date,
    q.subject,
    q.ministry,
    q.askers.map((a) => a.name).join('; '),
    q.leadParty || '',
    q.states.join('; '),
    q.schemes.join('; '),
    q.questionText,
    q.answerText,
  ]);

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
