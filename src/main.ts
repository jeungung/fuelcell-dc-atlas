import './styles/tokens.css';
import './styles/global.css';
import './styles/sections.css';
import 'lenis/dist/lenis.css';

import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { introTitle } from './sections/hero-intro';
import { initDeals } from './sections/deals';
import { initProjects, initSources } from './sections/projects';
import { prefersReducedMotion } from './lib/format';

gsap.registerPlugin(ScrollTrigger);

// ── Smooth scroll (Lenis) driven by GSAP's ticker so ScrollTrigger stays in sync.
const lenis = prefersReducedMotion() ? null : new Lenis({ lerp: 0.1, anchors: { offset: -60 } });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ── Reading progress bar
gsap.to('.progress', {
  scaleX: 1,
  ease: 'none',
  scrollTrigger: { start: 0, end: 'max', scrub: true },
});

// ── Cursor spotlight on cards (delegated)
document.addEventListener('pointermove', (e) => {
  const card = (e.target as HTMLElement).closest<HTMLElement>('.card.spot');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - r.left}px`);
  card.style.setProperty('--my', `${e.clientY - r.top}px`);
});

// ── Eager sections (light). The hero map (MapLibre + deck.gl, ~70% of the JS) loads as its
// own chunk once the first paint is done, so text and layout are not blocked by it.
introTitle();
{
  const startHeroMap = () =>
    import('./sections/hero')
      .then((m) => m.initHero())
      .catch((err) => console.error('[atlas] hero map failed', err));
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 1200 }) : setTimeout(cb, 300));
  if (document.readyState === 'complete') idle(startHeroMap);
  else window.addEventListener('load', () => idle(startHeroMap), { once: true });
}
initDeals();

// Nav triggers are created after the pinned Deals section so their positions include its pin spacing.
document.querySelectorAll<HTMLAnchorElement>('.nav__links a').forEach((a) => {
  const target = document.querySelector(a.getAttribute('href')!);
  if (!target) return;
  ScrollTrigger.create({
    trigger: target,
    start: 'top 50%',
    end: 'bottom 50%',
    onToggle: (self) => a.classList.toggle('is-active', self.isActive),
  });
});


// ── Lazy sections: load heavy chunks (ECharts, aggregation layers) as they approach.
function lazy(id: string, load: () => Promise<void>, margin = '600px 0px') {
  const el = document.getElementById(id);
  if (!el) return;
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      load()
        .then(() => ScrollTrigger.refresh())
        .catch((err) => console.error(`[atlas] failed to init #${id}`, err));
    },
    { rootMargin: margin },
  );
  io.observe(el);
}

// Story sits right under the 100vh hero; a 600px margin would pull ECharts into the first load.
lazy('story', async () => (await import('./sections/story')).initStory(), '0px 0px -1px 0px'); // edge-adjacent counts as intersecting
// The explorer is lazy; focus requests (state cards, table rows) wait for it and scroll to it.
type Api = import('./sections/explorer').ExplorerApi;
let resolveExplorer!: (a: Api) => void;
const explorerReady = new Promise<Api>((r) => (resolveExplorer = r));
let explorerLoading = false;
function loadExplorer() {
  if (explorerLoading) return;
  explorerLoading = true;
  import('./sections/explorer').then((m) => resolveExplorer(m.initExplorer()));
}
lazy('explorer', async () => loadExplorer());

function scrollToExplorer() {
  const el = document.getElementById('explorer')!;
  if (lenis) lenis.scrollTo(el, { offset: -10 });
  else el.scrollIntoView({ behavior: 'smooth' });
}
document.addEventListener('atlas:focus', (e) => {
  const d = (e as CustomEvent<{ lng?: number; lat?: number; state?: string; id?: string }>).detail;
  loadExplorer();
  scrollToExplorer();
  explorerReady.then((api) =>
    setTimeout(() => {
      if (d.state) api.focusState(d.state);
      else if (!(d.id && api.focusPlace(d.id)) && d.lng != null) api.focus(d.lng, d.lat!, 9);
    }, 700),
  );
});

// Deep links: ?place=<id> or ?state=<abbr> open the map focused on that view.
{
  const q = new URLSearchParams(location.search);
  const place = q.get('place');
  const state = q.get('state');
  if (place || state)
    window.addEventListener('load', () =>
      document.dispatchEvent(new CustomEvent('atlas:focus', { detail: state ? { state } : { id: place } })),
    );
}
lazy('states', async () =>
  (await import('./sections/states')).initStates((abbr) =>
    document.dispatchEvent(new CustomEvent('atlas:focus', { detail: { state: abbr } })),
  ),
);
lazy('indicators', async () => (await import('./sections/indicators')).initIndicators());
// Bottom-of-page sections: the full project table + source list are DOM-heavy, build them on approach.
lazy('projects', async () => initProjects());
lazy('sources', async () => initSources());

// Full-page re-measure (pin spacing etc.) is a long layout task on slow CPUs; run it when idle.
window.addEventListener('load', () =>
  'requestIdleCallback' in window ? requestIdleCallback(() => ScrollTrigger.refresh(), { timeout: 1500 }) : ScrollTrigger.refresh(),
);
