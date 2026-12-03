import type { Campus, Factory, Market, Series, Site, Source, StateInfo, TechProfile, TimelineEvent } from '../types/data';
import sourcesJson from './sources.json';
import factoriesJson from './factories.json';
import sitesJson from './sites.json';
import campusesJson from './campuses.json';
import marketsJson from './markets.json';
import timelineJson from './timeline.json';
import seriesJson from './series.json';
import techJson from './tech.json';
import statesJson from './states.json';

export const sources = sourcesJson as Source[];
export const factories = factoriesJson as Factory[];
export const sites = sitesJson as Site[];
export const campuses = campusesJson as Campus[];
export const markets = marketsJson as Market[];
export const timeline = timelineJson as TimelineEvent[];
export const seriesList = seriesJson as Series[];
export const tech = techJson as TechProfile[];
export const states = statesJson as StateInfo[];
export const stateByAbbr = new Map(states.map((s) => [s.abbr, s]));

/** Sites that can be drawn on the map (undisclosed locations are table-only). */
export type MappedSite = Site & { lng: number; lat: number };
export const mappedSites = sites.filter((s): s is MappedSite => s.lng !== null && s.lat !== null);

export const factoryById = new Map(factories.map((f) => [f.id, f]));
export const sourceById = new Map(sources.map((s) => [s.id, s]));

export function series(id: string): Series {
  const s = seriesList.find((x) => x.id === id);
  if (!s) throw new Error(`unknown series ${id}`);
  return s;
}

export const YEAR_MIN = 2010;
export const YEAR_MAX = 2030;
const toYear = (date: string) => Number(date.slice(0, 4)) + Number(date.slice(5, 7)) / 12;

/**
 * Published colocation inventory (MW) at a fractional year. 0 before the first published
 * report, straight line between two published reports, held flat after the latest one.
 */
export function marketMw(m: Market, year: number): number {
  const p = m.points;
  if (!p.length || year < toYear(p[0].date)) return 0;
  for (let i = 1; i < p.length; i++) {
    const y0 = toYear(p[i - 1].date);
    const y1 = toYear(p[i].date);
    if (year <= y1) return p[i - 1].mw + ((p[i].mw - p[i - 1].mw) * (year - y0)) / (y1 - y0);
  }
  return p[p.length - 1].mw;
}

/** Latest published point of a market, if any. */
export const latestPoint = (m: Market) => m.points.at(-1) ?? null;
export const marketMaxMw = (m: Market) => Math.max(0, ...m.points.map((p) => p.mw));
/** "H1 2026" style label for a point date. */
export const periodLabel = (date: string) => `${Number(date.slice(5, 7)) <= 6 ? 'H1' : 'H2'} ${date.slice(0, 4)}`;

/** Inverse of marketMw: the year at which a market first reaches `mw`. */
export function yearMarketReaches(m: Market, mw: number): number {
  let lo = YEAR_MIN - 5;
  let hi = YEAR_MAX;
  if (marketMw(m, YEAR_MIN) >= mw) return YEAR_MIN - 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (marketMw(m, mid) >= mw) hi = mid;
    else lo = mid;
  }
  return hi;
}

export const totalMarketMw = (year: number) => markets.reduce((s, m) => s + marketMw(m, year), 0);
