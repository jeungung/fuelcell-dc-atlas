import './styles/tokens.css';
import './styles/global.css';
import './styles/sections.css';
import 'lenis/dist/lenis.css';

import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initHero } from './sections/hero';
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

// ── Eager sections
initHero();
initDeals();
initProjects();
initSources();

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
function lazy(id: string, load: () => Promise<void>) {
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
    { rootMargin: '600px 0px' },
  );
  io.observe(el);
}

lazy('story', async () => (await import('./sections/story')).initStory());
lazy('explorer', async () => void (await import('./sections/explorer')).initExplorer());
lazy('indicators', async () => (await import('./sections/indicators')).initIndicators());

window.addEventListener('load', () => ScrollTrigger.refresh());
