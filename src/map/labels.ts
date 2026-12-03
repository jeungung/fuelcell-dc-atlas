// deck.gl side of the map: kept apart from basemap.ts so MapLibre (basemap) and
// deck.gl (overlays) load and evaluate as separate chunks / tasks.
import { TextLayer } from '@deck.gl/layers';
import { states } from '../data';
import type { StateInfo } from '../types/data';

export const KO_FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", Inter, sans-serif';

/**
 * Korean + English state labels drawn by deck.gl (the basemap glyph servers have no Hangul).
 * Fades in with zoom so the national view stays readable.
 */
export function stateLabels(zoom: number, light = false, id = 'state-labels') {
  const a = Math.round(255 * Math.min(1, Math.max(0, (zoom - 2.6) / 1.2)) * (zoom > 8 ? 0.35 : 1));
  const size = Math.min(15, 9 + (zoom - 3) * 2.2);
  return new TextLayer<StateInfo>({
    id,
    data: states,
    getPosition: (d) => [d.lng, d.lat],
    getText: (d) => (zoom >= 4.2 ? `${d.ko}\n${d.en} · ${d.abbr}` : `${d.ko}\n${d.abbr}`),
    getSize: size,
    getColor: light ? [40, 48, 64, a] : [215, 225, 240, a],
    fontFamily: KO_FONT,
    fontWeight: 700,
    characterSet: 'auto',
    lineHeight: 1.15,
    fontSettings: { sdf: true, fontSize: 64, buffer: 6 },
    outlineWidth: 4,
    outlineColor: light ? [255, 255, 255, a] : [0, 0, 0, a],
    getTextAnchor: 'middle',
    getAlignmentBaseline: 'center',
    updateTriggers: { getText: zoom >= 4.2, getColor: [a, light], getSize: size },
    visible: a > 0,
  });
}

