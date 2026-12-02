import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre v6 resolves its worker relative to its own module URL, which breaks once Vite
// pre-bundles/fingerprints it. Point it at the emitted asset explicitly.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { TextLayer } from '@deck.gl/layers';
import { states } from '../data';
import type { StateInfo } from '../types/data';

maplibregl.setWorkerUrl(workerUrl);

export type Basemap = 'dark' | 'streets' | 'satellite' | 'minimal';

const CARTO = 'https://basemaps.cartocdn.com/gl';
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';

const SATELLITE: StyleSpecification = {
  version: 8,
  sources: {
    imagery: {
      type: 'raster',
      tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    },
    labels: {
      type: 'raster',
      // CARTO raster label tiles now return an "API key required" watermark; Esri's
      // reference layer (boundaries + place names) is keyless.
      tiles: [`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Labels © Esri',
    },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#000' } },
    { id: 'imagery', type: 'raster', source: 'imagery', paint: { 'raster-brightness-max': 0.85, 'raster-saturation': -0.15 } },
    { id: 'labels', type: 'raster', source: 'labels' },
  ],
};

const STYLES: Record<Basemap, string | StyleSpecification> = {
  dark: `${CARTO}/dark-matter-gl-style/style.json`,
  minimal: `${CARTO}/dark-matter-nolabels-gl-style/style.json`,
  streets: `${CARTO}/voyager-gl-style/style.json`,
  satellite: SATELLITE,
};

/** Plain black style used if the remote basemap cannot be fetched (offline, blocked CDN). */
const FALLBACK: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#000' } }],
};

export const US_BOUNDS: [[number, number], [number, number]] = [
  [-125, 24.5],
  [-66.5, 49.5],
];

export const isLightBasemap = (b: Basemap) => b === 'streets';

/**
 * Tune CARTO dark-matter: land (background) dark slate, water pure black, brighter
 * borders and labels so place names read clearly — closer to a "real" map.
 */
function tuneDark(map: maplibregl.Map) {
  for (const layer of map.getStyle().layers ?? []) {
    try {
      if (layer.type === 'background') map.setPaintProperty(layer.id, 'background-color', '#0c0f14');
      else if (layer.id.includes('water') && layer.type === 'fill') map.setPaintProperty(layer.id, 'fill-color', '#000');
      else if (layer.id.includes('boundary') && layer.type === 'line') {
        const isState = /state|admin_1|_4|region/.test(layer.id);
        map.setPaintProperty(layer.id, 'line-color', isState ? 'rgba(160,180,210,0.45)' : 'rgba(190,205,230,0.6)');
      } else if (layer.type === 'line' && /road|highway|motorway|trunk/.test(layer.id))
        map.setPaintProperty(layer.id, 'line-color', 'rgba(120,135,160,0.35)');
      else if (layer.type === 'symbol') {
        map.setPaintProperty(layer.id, 'text-color', /country/.test(layer.id) ? '#e8edf5' : '#b8c2d2');
        map.setPaintProperty(layer.id, 'text-halo-color', 'rgba(0,0,0,0.9)');
        map.setPaintProperty(layer.id, 'text-halo-width', 1.4);
      }
    } catch {
      /* layer shape differs between style versions — ignore */
    }
  }
}

export interface AtlasMap extends maplibregl.Map {
  basemap: Basemap;
  setBasemap(b: Basemap): void;
}

export function createMap(options: Omit<maplibregl.MapOptions, 'style'> & { basemap?: Basemap }): AtlasMap {
  const { basemap = 'dark', ...rest } = options;
  const map = new maplibregl.Map({
    style: STYLES[basemap],
    attributionControl: { compact: true },
    ...rest,
  }) as AtlasMap;
  map.basemap = basemap;

  let styled = false;
  map.on('style.load', () => {
    styled = true;
    if (map.basemap === 'dark' || map.basemap === 'minimal') tuneDark(map);
  });
  map.on('error', (ev) => {
    const e = ev as unknown as { error?: Error };
    if (!styled) {
      console.warn('[atlas] basemap unavailable, using fallback', e.error?.message);
      styled = true;
      map.setStyle(FALLBACK);
    }
  });
  map.setBasemap = (b: Basemap) => {
    if (b === map.basemap) return;
    map.basemap = b;
    map.setStyle(STYLES[b], { diff: false });
  };
  return map;
}

const KO_FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", Inter, sans-serif';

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

export { maplibregl, KO_FONT };
