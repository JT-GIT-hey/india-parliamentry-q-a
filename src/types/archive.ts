export type ArchiveHouse = 'ls' | 'rs';

export interface ArchiveMinistryMeta {
  slug: string;
  name: string;
  count: number;
  chunks: number;
  first: number; // YYYYMMDD
  last: number;  // YYYYMMDD
  former: string[];
  years: Record<string, number>;
  schemes: Array<[number, number]>; // [schemeId, count]
  tagids: number[];
}

export interface ArchiveSchemeMeta {
  id: number;
  name: string;
  count: number;
}

export interface ArchiveMeta {
  built: string;
  house?: string;
  total: number;
  withtext?: number;
  houses?: Record<string, string>;
  schemes: ArchiveSchemeMeta[];
  ministries: ArchiveMinistryMeta[];
}

export interface RawMpEntry {
  i: number;       // index in dir array
  id: string;
  n: string;       // canonical name
  q: number;       // total questions
  f: number;       // first YYYYMMDD
  l: number;       // last YYYYMMDD
  t?: Array<[number, string, string, string]>; // [lok, constituency, party, state]
  lk?: number[];   // lok sabha terms
  p?: string;      // party
  a?: string[];    // aliases / alternate spellings
  dn?: boolean;    // duplicate name warning
  x?: [string, string]; // cross-house [id, name]
  hay?: string;    // normalized search string
}

/**
 * Compact question index row loaded from idx/<ministry>.json.gz
 */
export interface LiveQuestionRow {
  uid: string;
  house: ArchiveHouse;
  h: 'LS' | 'RS';
  lok: number;
  sess: number;
  type: 0 | 1; // 0 = Starred, 1 = Unstarred
  date: number; // YYYYMMDD
  subject: string;
  asker: string;
  party: string;
  tags: number[];
  qno: number;
  prev: string;
  kw: string;
  mp: number[]; // indices in dir[house]
  m: string;    // ministry slug
  p: number;    // position index inside ministry chunk
  s: string;    // lowercased metadata search blob
  subn?: string;
  sn?: string;
  _sc?: number;
  _k?: string;
  // Optional inline full details (for locally added custom questions)
  customDetail?: {
    q: string;
    by: string;
    a: string;
    pdf?: string;
    orig?: string;
  };
}

export interface QuestionDetailData {
  q: string;
  by: string;
  a: string;
  pdf: string | null;
  orig: string | null;
}

export interface LexiconConcept {
  label: string;
  terms: string[];
  triggers: string[];
}

export interface ArchiveLexicon {
  variants: Array<[string, string]>;
  concepts: Record<string, LexiconConcept>;
  stop: string[];
  parties: Record<string, string[]>;
  months: Record<string, number>;
}

export interface FullTextMeta {
  house: string;
  n: number;
  slugs: string[];
  off: number[];
  shards: number;
  stop: string[];
  stopSet?: Set<string>;
}

export interface GeoPC {
  n: string; // constituency name
  s: string; // state name
  d: string; // svg path
}

export interface ArchiveGeoData {
  viewBox: string;
  states: Record<string, string>;
  marks?: Record<string, [number, number]>;
  pcs: GeoPC[];
}

export interface MapCluster {
  id: number;
  states: string[];
  over: Array<[string, number]>;
  label?: string;
}

export interface MapStateStats {
  q: number;
  mps: number;
  seats: number;
  qps: number;
  qpm?: number;
  pop?: number;
  m: Record<string, number>;
  y: Record<string, number>;
  /** [count, locationQuotient, zScore, topMpShare, yearsAbove, yearsTotal, ...] */
  hm?: Record<string, [number, number, number, number, number, number, ...number[]]>;
  top?: Array<[string, string, number]>; // [mpId, mpName, count]
  cl?: number;
  sim?: string[];
  sig?: Array<[string, number, number]>;
}

export interface MapScopeData {
  states: Record<string, MapStateStats>;
  nat: Record<string, number>;
  slots: number;
  clusters: MapCluster[];
  grouped?: number;
  silhouette?: number;
}

export interface ArchiveMapData {
  built: string;
  scopes: string[];
  ministries: Record<string, string>;
  data: Record<string, MapScopeData>;
  /** 18th LS per-PC entry: [qCount, mpId, mpName, party, topMinistrySlug, topMinistryShare] */
  pcs: Array<[number, string, string, string, string, number] | null>;
}
