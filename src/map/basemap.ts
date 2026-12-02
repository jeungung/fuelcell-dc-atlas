import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre v6 resolves its worker relative to its own module URL, which breaks once Vite
// pre-bundles/fingerprints it. Point it at the emitted asset explicitly.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(workerUrl);

const CARTO = 'https://basemaps.cartocdn.com/gl';
export const STYLE_NOLABELS = `${CARTO}/dark-matter-nolabels-gl-style/style.json`;
export const STYLE_LABELS = `${CARTO}/dark-matter-gl-style/style.json`;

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

/** Tune CARTO dark-matter: land = background layer (dark slate), water = pure black, crisp borders. */
function deepen(map: maplibregl.Map) {
  for (const layer of map.getStyle().layers ?? []) {
    try {
      if (layer.type === 'background') map.setPaintProperty(layer.id, 'background-color', '#0b0e13'); // land
      else if (layer.id.includes('water') && layer.type === 'fill') map.setPaintProperty(layer.id, 'fill-color', '#000');
      else if (layer.id.includes('boundary') && layer.type === 'line')
        map.setPaintProperty(layer.id, 'line-color', 'rgba(150,170,200,0.22)');
      else if (layer.type === 'fill' && /landcover|landuse|park/.test(layer.id)) map.setLayoutProperty(layer.id, 'visibility', 'none');
    } catch {
      /* layer shape differs between style versions — ignore */
    }
  }
}

export function createMap(options: Omit<maplibregl.MapOptions, 'style'> & { labels?: boolean }): maplibregl.Map {
  const { labels = false, ...rest } = options;
  const map = new maplibregl.Map({
    style: labels ? STYLE_LABELS : STYLE_NOLABELS,
    attributionControl: { compact: true },
    ...rest,
  });
  let styled = false;
  map.once('style.load', () => {
    styled = true;
    deepen(map);
  });
  map.on('error', (ev) => {
    const e = ev as unknown as { error?: Error };
    if (!styled) {
      console.warn('[atlas] basemap unavailable, using fallback', e.error?.message);
      styled = true;
      map.setStyle(FALLBACK);
    }
  });
  return map;
}

export { maplibregl };
