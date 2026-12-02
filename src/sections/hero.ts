import { MapboxOverlay } from '@deck.gl/mapbox';
import { PathLayer, ScatterplotLayer } from '@deck.gl/layers';
import type { IControl } from 'maplibre-gl';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { campuses, factories, factoryById, mappedSites, sites, totalMarketMw, YEAR_MAX, YEAR_MIN, type MappedSite } from '../data';
import { along, buildDensity, curve, type DensityPoint, type LngLat } from '../lib/geo';
import { prefersReducedMotion, RGB } from '../lib/format';
import { createMap, stateLabels, US_BOUNDS } from '../map/basemap';
import type { Campus, Factory } from '../types/data';

gsap.registerPlugin(SplitText);

type Site = MappedSite;

interface Arc {
  site: Site;
  path: LngLat[];
  color: [number, number, number];
  seed: number;
}

export function initHero() {
  const container = document.getElementById('hero-map')!;
  const yearEl = document.getElementById('hero-year')!;
  const gwEl = document.getElementById('hero-gw')!;
  const beEl = document.getElementById('hero-be')!;
  const fcEl = document.getElementById('hero-fc')!;
  const range = document.getElementById('hero-range') as HTMLInputElement;
  const playBtn = document.getElementById('hero-play') as HTMLButtonElement;

  introTitle();

  const wide = window.innerWidth > 860;
  const map = createMap({
    container,
    basemap: 'minimal',
    bounds: US_BOUNDS,
    fitBoundsOptions: { padding: wide ? { top: 200, bottom: 40, left: window.innerWidth * 0.3, right: 30 } : 20 },
    interactive: false,
    pitch: wide ? 32 : 0,
    bearing: wide ? -6 : 0,
  });

  const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
  map.addControl(overlay as unknown as IControl);

  const density = buildDensity(25);
  const arcs: Arc[] = mappedSites.map((s, i) => {
    const f = factoryById.get(s.factory)!;
    return { site: s, path: curve([f.lng, f.lat], [s.lng, s.lat]), color: RGB[s.company], seed: (i * 0.137) % 1 };
  });

  const state = { year: YEAR_MIN, time: 0 };
  let zoom = map.getZoom();
  map.on('resize', () => (zoom = map.getZoom()));
  map.on('load', () => (zoom = map.getZoom()));
  let lastYearKey = -1;
  let visibleDensity: DensityPoint[] = [];

  function render() {
    const { year, time } = state;
    // Re-filter the cloud only when the year moved by ≥ 0.02 — cheap but avoids churn.
    const key = Math.round(year * 50);
    if (key !== lastYearKey) {
      lastYearKey = key;
      visibleDensity = density.filter((p) => p.appear <= year);
      updateHud(year);
    }
    const flash = (d: DensityPoint) => Math.exp(-(year - d.appear) * 2.5);
    const liveArcs = arcs.filter((a) => a.site.year <= year);
    const liveCampuses = campuses.filter((c) => c.year <= year);
    const liveSites = liveArcs.map((a) => a.site);

    overlay.setProps({
      layers: [
        stateLabels(zoom),
        new ScatterplotLayer<DensityPoint>({
          id: 'dc-glow',
          data: visibleDensity,
          getPosition: (d) => d.position,
          getRadius: (d) => 5 + 16 * flash(d),
          getFillColor: (d) => [...RGB.dc, 18 + 60 * flash(d)],
          radiusUnits: 'pixels',
          updateTriggers: { getRadius: key, getFillColor: key },
        }),
        new ScatterplotLayer<DensityPoint>({
          id: 'dc-core',
          data: visibleDensity,
          getPosition: (d) => d.position,
          getRadius: (d) => 1.3 + 2.5 * flash(d),
          getFillColor: (d) => [200 + 55 * flash(d), 225, 255, 170 + 85 * flash(d)],
          radiusUnits: 'pixels',
          updateTriggers: { getRadius: key, getFillColor: key },
        }),
        new PathLayer<Arc>({
          id: 'supply-paths',
          data: liveArcs,
          // Newly announced routes "draw" themselves over ~0.8 year.
          getPath: (a) => {
            const k = Math.min(1, (year - a.site.year) / 0.8 + 0.02);
            return k >= 1 ? a.path : a.path.slice(0, Math.max(2, Math.ceil(a.path.length * k)));
          },
          getColor: (a) => [...a.color, 120],
          getWidth: 1.4,
          widthUnits: 'pixels',
          capRounded: true,
          updateTriggers: { getPath: key },
        }),
        new ScatterplotLayer<{ p: LngLat; c: [number, number, number] }>({
          id: 'supply-particles',
          data: liveArcs.flatMap((a) =>
            [0, 0.34, 0.67].map((o) => ({ p: along(a.path, (time * 0.28 + o + a.seed) % 1), c: a.color })),
          ),
          getPosition: (d) => d.p,
          getRadius: 2.6,
          getFillColor: (d) => [...d.c, 255],
          radiusUnits: 'pixels',
        }),
        new ScatterplotLayer<Campus | Site>({
          id: 'pulse',
          data: [...liveCampuses, ...liveSites],
          getPosition: (d) => [d.lng, d.lat],
          getRadius: (_d, { index }) => 4 + 26 * ((time * 0.5 + index * 0.21) % 1),
          getLineColor: (d, { index }) => {
            const c = 'company' in d ? RGB[d.company] : RGB.campus;
            return [...c, 220 * (1 - ((time * 0.5 + index * 0.21) % 1))];
          },
          stroked: true,
          filled: false,
          lineWidthMinPixels: 1.2,
          radiusUnits: 'pixels',
          updateTriggers: { getRadius: time, getLineColor: time },
        }),
        new ScatterplotLayer<Campus | Site>({
          id: 'sites',
          data: [...liveCampuses, ...liveSites],
          getPosition: (d) => [d.lng, d.lat],
          getRadius: (d) => ('company' in d ? 4 : 3.5),
          getFillColor: (d) => ('company' in d ? [...RGB[d.company], 255] : [0, 0, 0, 255]),
          getLineColor: (d) => ('company' in d ? [0, 0, 0, 255] : [...RGB.campus, 255]),
          stroked: true,
          lineWidthMinPixels: 1.5,
          radiusUnits: 'pixels',
        }),
        new ScatterplotLayer<Factory>({
          id: 'factories',
          data: factories,
          getPosition: (d) => [d.lng, d.lat],
          getRadius: 7,
          getFillColor: (d) => [...RGB[d.company], 255],
          getLineColor: [255, 255, 255, 230],
          stroked: true,
          lineWidthMinPixels: 2,
          radiusUnits: 'pixels',
        }),
      ],
    });
  }

  function updateHud(year: number) {
    yearEl.textContent = String(Math.floor(year));
    gwEl.textContent = (totalMarketMw(year) / 1000).toFixed(1);
    beEl.textContent = String(sites.filter((s) => s.company === 'bloom' && s.year <= year).length);
    fcEl.textContent = String(sites.filter((s) => s.company === 'fcel' && s.year <= year).length);
    range.value = String(year);
    range.style.setProperty('--p', `${((year - YEAR_MIN) / (YEAR_MAX - YEAR_MIN)) * 100}%`);
  }

  // Autoplay timeline 2010 → 2030, hold, loop.
  const reduced = prefersReducedMotion();
  const tl = gsap.to(state, {
    year: YEAR_MAX,
    duration: 18,
    ease: 'none',
    repeat: -1,
    repeatDelay: 3,
    paused: true,
  });
  if (reduced) state.year = 2025;

  const setPlaying = (on: boolean) => {
    if (on) tl.play();
    else tl.pause();
    playBtn.textContent = on ? '❚❚' : '▶';
    playBtn.setAttribute('aria-pressed', String(on));
  };
  playBtn.addEventListener('click', () => setPlaying(tl.paused()));
  range.addEventListener('input', () => {
    setPlaying(false);
    tl.progress((Number(range.value) - YEAR_MIN) / (YEAR_MAX - YEAR_MIN));
    state.year = Number(range.value);
  });

  // Only spend GPU while the hero is on screen.
  let visible = true;
  let started = false;
  let raf = 0;
  const loop = (t: number) => {
    state.time = t / 1000;
    render();
    raf = requestAnimationFrame(loop);
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible) raf = requestAnimationFrame(loop);
    if (started && !reduced && playBtn.getAttribute('aria-pressed') !== 'false') visible ? tl.play() : tl.pause();
  }).observe(container);

  map.once('load', () => {
    started = true;
    if (!reduced) setPlaying(true);
    else setPlaying(false);
  });
  // Even if the basemap never loads, keep the data animating.
  setTimeout(() => {
    if (!started) {
      started = true;
      if (!reduced) setPlaying(true);
    }
  }, 2500);

  render();
  return map;
}

function introTitle() {
  const title = document.querySelector<HTMLElement>('[data-split]');
  if (!title || prefersReducedMotion()) return;
  const split = SplitText.create(title, { type: 'words,chars', charsClass: 'char' });
  gsap.from(split.chars, {
    yPercent: 60,
    opacity: 0,
    filter: 'blur(10px)',
    duration: 1.1,
    ease: 'expo.out',
    stagger: 0.025,
    delay: 0.15,
  });
  gsap.from('.hero__copy .lede, .hero__copy .eyebrow, .hero__hud, .hero__legend', {
    opacity: 0,
    y: 20,
    duration: 1,
    ease: 'power3.out',
    stagger: 0.12,
    delay: 0.6,
  });
}
