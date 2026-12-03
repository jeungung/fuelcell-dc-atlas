import { marketMaxMw, markets, yearMarketReaches } from '../data';
import type { Market } from '../types/data';

export type LngLat = [number, number];

/** Deterministic PRNG so the density cloud is identical on every load. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number) {
  const u = Math.max(rand(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

export interface DensityPoint {
  position: LngLat;
  /** Fractional year this unit of capacity comes online. */
  appear: number;
  mw: number;
  market: Market;
  seed: number;
}

/**
 * Turns market-level capacity into a cloud of points (one per `unitMw`) that
 * appear over time. Purely a visual device: points are NOT real facilities.
 */
export function buildDensity(unitMw = 25): DensityPoint[] {
  const rand = mulberry32(20261202);
  const out: DensityPoint[] = [];
  for (const m of markets) {
    const max = marketMaxMw(m);
    const n = Math.round(max / unitMw);
    // Spread scales gently with market size so megamarkets look like sprawling clusters.
    const spread = 0.12 + Math.min(0.35, Math.sqrt(max) / 300);
    for (let i = 0; i < n; i++) {
      const r = Math.abs(gaussian(rand)) * spread * (0.4 + (i / n) * 0.9);
      const a = rand() * Math.PI * 2;
      out.push({
        position: [m.lng + (Math.cos(a) * r) / Math.cos((m.lat * Math.PI) / 180), m.lat + Math.sin(a) * r * 0.85],
        appear: yearMarketReaches(m, (i + 0.5) * unitMw),
        mw: unitMw,
        market: m,
        seed: rand(),
      });
    }
  }
  return out.sort((a, b) => a.appear - b.appear);
}

/** Curved path between two points (quadratic Bézier with a perpendicular bow). */
export function curve(from: LngLat, to: LngLat, segments = 48, bow = 0.22): LngLat[] {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const dx = x1 - x0;
  const dy = y1 - y0;
  // Bow "north" so arcs read like flight paths on a flat map.
  const sign = dx >= 0 ? 1 : -1;
  const cx = mx - dy * bow * sign;
  const cy = my + Math.abs(dx) * bow;
  const pts: LngLat[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    pts.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]);
  }
  return pts;
}

/** Point at fraction t (0..1) along a polyline, by index (curves are evenly parameterised). */
export function along(path: LngLat[], t: number): LngLat {
  const f = Math.min(Math.max(t, 0), 1) * (path.length - 1);
  const i = Math.floor(f);
  const k = f - i;
  const a = path[i];
  const b = path[Math.min(i + 1, path.length - 1)];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
