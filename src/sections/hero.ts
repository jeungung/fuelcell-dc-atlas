import { createMap, US_BOUNDS } from '../map/basemap';

/** Give the browser a turn (input, paint) between heavy steps so none becomes one long task. */
const yieldToMain = () =>
  new Promise<void>((r) => {
    const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (s?.yield) s.yield().then(r);
    else setTimeout(r, 0);
  });

/**
 * Hero map in two stages so MapLibre and deck.gl never evaluate in the same task:
 * 1) MapLibre chunk → basemap starts fetching tiles;
 * 2) after the basemap loads (or 2.5 s), the deck.gl chunk → animated overlay.
 */
export async function initHero() {
  const wide = window.innerWidth > 860;
  const map = createMap({
    container: document.getElementById('hero-map')!,
    basemap: 'minimal',
    bounds: US_BOUNDS,
    fitBoundsOptions: { padding: wide ? { top: 200, bottom: 40, left: window.innerWidth * 0.3, right: 30 } : 20 },
    interactive: false,
    pitch: wide ? 32 : 0,
    bearing: wide ? -6 : 0,
  });
  await new Promise<void>((r) => {
    if (map.loaded()) return r();
    map.once('load', () => r());
    setTimeout(r, 2500); // basemap unreachable → still show the data
  });
  await yieldToMain();
  const { startHeroLayers } = await import('./hero-layers');
  await yieldToMain();
  startHeroLayers(map);
  return map;
}
