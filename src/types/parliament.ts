export type HouseType = 'lok_sabha' | 'rajya_sabha';

export type QuestionType = 'Starred' | 'Unstarred';

export type AppView = 'questions' | 'map' | 'trends';

export interface AskerRecord {
  name: string;
  party?: string;
  state?: string;
  constituency?: string;
}

export interface QuestionRecord {
  id: string;
  house: HouseType;
  number: number;
  type: QuestionType;
  lokSabhaTerm?: 16 | 17 | 18;
  session: number;
  date: string; // ISO YYYY-MM-DD
  year: number;
  subject: string;
  ministry: string;
  originalMinistryLabel?: string;
  askers: AskerRecord[];
  leadParty?: string;
  states: string[];
  schemes: string[];
  questionText: string;
  answerText: string;
  ministerTitle: string;
  pdfUrl?: string;
}

export interface MPDirectoryEntry {
  id: string;
  name: string;
  aliases?: string[];
  party: string;
  state: string;
  constituency: string;
  house: HouseType;
  totalQuestions: number;
}

export interface SearchFilters {
  house: HouseType;
  query: string;
  fullText: boolean;
  ministry: string;
  scheme: string;
  term: string; // 'all' | '16' | '17' | '18'
  year: string;
  type: string; // 'all' | 'Starred' | 'Unstarred'
  party: string;
  mp: string;
  state: string;
  sort: 'best' | 'newest' | 'oldest';
}

export interface ParsedQuery {
  terms: string[];
  phrases: string[];
  excluded: string[];
  party?: string;
  ministry?: string;
  state?: string;
  type?: QuestionType;
  mp?: string;
  yearFrom?: number;
  yearTo?: number;
  exactDate?: string;
}

export interface SearchAggregations {
  total: number;
  byYear: Array<{ year: number; count: number }>;
  byParty: Array<{ party: string; count: number }>;
  topAskers: Array<{ name: string; count: number }>;
}

export interface MinistryGroup {
  label: string;
  ministries: string[];
}

export interface StateTermData {
  totalQuestions: number;
  activeMps: number;
  byMinistry: Record<string, number>;
}

export interface StateArchiveRecord {
  id: string; // ISO/slug e.g. 'maharashtra'
  name: string;
  seats: number;
  populationMillions: number;
  clusterLabel: string;
  topSittingMp: string;
  terms: {
    16: StateTermData;
    17: StateTermData;
    18: StateTermData;
  };
  sampleMps: Array<{ name: string; constituency: string; party: string; questions: number }>;
}

export type MapTab = 'volume' | 'clusters' | 'heartland' | 'sitting';
export type MapMeasure = 'per_seat' | 'per_million' | 'total' | 'per_mp';

export interface SiteConfig {
  siteTitle: string;
  siteSubtitle: string;
  maintainerName: string;
  githubUrl: string;
  aboutSummary: string;
  enableRajyaSabha: boolean;
}
