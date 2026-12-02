export type Company = 'bloom' | 'fcel';
export type Status = 'operating' | 'construction' | 'announced';
export type Segment = 'datacenter' | 'utility' | 'industrial' | 'commercial';

/** Every record points at one or more entries in sources.json. */
interface Sourced {
  sources: string[];
  /** ISO date the figures were last checked against the source. */
  asOf: string;
  /** false = figure or location is approximate / not yet checked against the primary source. */
  verified: boolean;
}

export interface Source {
  id: string;
  label: string;
  publisher: string;
  url: string;
}

export interface Factory extends Sourced {
  id: string;
  company: Company;
  name: string;
  city: string;
  state: string;
  lng: number;
  lat: number;
  /** Current annual manufacturing capacity, MW per year. */
  capacityMwYr: number | null;
  /** Announced capacity target and its completion date (YYYY-MM). */
  targetMwYr: number | null;
  targetDate: string | null;
  note: string;
}

export interface Site extends Sourced {
  id: string;
  company: Company;
  name: string;
  customer: string;
  /** Two-letter state, or 'US' / 'Global' when the site is not disclosed. */
  state: string;
  /** exact = known site; approx = city/region-level; undisclosed = not on the map. */
  location: 'exact' | 'approx' | 'undisclosed';
  lng: number | null;
  lat: number | null;
  mw: number | null;
  status: Status;
  year: number;
  segment: Segment;
  /** Which factory supplies it (for supply-chain arcs). */
  factory: string;
  note: string;
}

export interface Campus extends Sourced {
  id: string;
  name: string;
  operator: string;
  state: string;
  lng: number;
  lat: number;
  /** Announced campus power capacity, MW. */
  mw: number | null;
  status: Status;
  year: number;
  note: string;
}

/** Market-level data-center capacity. Illustrative estimates — see sources.json `market-estimates`. */
export interface Market {
  id: string;
  name: string;
  state: string;
  lng: number;
  lat: number;
  /** Estimated operating IT/critical capacity in MW at the given years. */
  mw: { '2015': number; '2020': number; '2025': number; '2030': number };
  /** CBRE colocation inventory (MW), primary markets only. */
  cbre?: { h2_2025: number; h1_2026: number };
}

export interface StateInfo {
  abbr: string;
  en: string;
  ko: string;
  lng: number;
  lat: number;
  /** Grid operator / market (ISO/RTO or vertically integrated). */
  iso: string;
  utility: string;
}

export interface TimelineEvent extends Sourced {
  date: string; // YYYY-MM
  company: Company | 'market';
  title: string;
  detail: string;
}

export interface SeriesPoint {
  x: string;
  y: number;
  verified?: boolean;
}

export interface Series extends Sourced {
  id: string;
  label: string;
  unit: string;
  points: SeriesPoint[];
}

export interface TechProfile {
  id: string;
  name: string;
  efficiency: string;
  deploy: string;
  fuel: string;
  note: string;
  /** Editorial 1–5 scores for the radar chart. */
  scores: { efficiency: number; speed: number; localEmissions: number; modularity: number; fuelFlex: number };
}
