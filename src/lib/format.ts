import type { Company, Segment, Status } from '../types/data';

export const COMPANY_LABEL: Record<Company, string> = { bloom: 'Bloom Energy', fcel: 'FuelCell Energy' };
export const STATUS_LABEL: Record<Status, string> = { operating: '운영', construction: '건설', announced: '발표' };
export const SEGMENT_LABEL: Record<Segment, string> = {
  datacenter: '데이터센터',
  utility: '유틸리티',
  industrial: '산업',
  commercial: '상업',
};

/** RGB colors shared by deck.gl layers, charts and CSS (keep in sync with tokens.css). */
export const RGB = {
  bloom: [52, 245, 197] as [number, number, number],
  fcel: [255, 159, 67] as [number, number, number],
  dc: [140, 190, 255] as [number, number, number],
  campus: [235, 240, 255] as [number, number, number],
};

export const hex = (c: [number, number, number]) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

export const fmtMw = (mw: number | null) =>
  mw === null ? '비공개' : mw >= 1000 ? `${(mw / 1000).toFixed(mw % 1000 === 0 ? 0 : 1)} GW` : `${mw.toLocaleString('ko-KR')} MW`;

export const fmtNum = (n: number, digits = 0) =>
  n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
