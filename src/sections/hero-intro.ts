import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { prefersReducedMotion } from '../lib/format';

gsap.registerPlugin(SplitText);

/** Title + HUD entrance. Kept out of the map chunk so it runs before MapLibre/deck.gl load. */
export function introTitle() {
  const title = document.querySelector<HTMLElement>('[data-split]');
  if (!title || prefersReducedMotion()) return;
  const split = SplitText.create(title, { type: 'words,chars', charsClass: 'char' });
  gsap.from(split.chars, {
    yPercent: 60,
    opacity: 0.01, // not 0: Chrome skips fully transparent text as an LCP candidate
    filter: 'blur(10px)',
    duration: 1.1,
    ease: 'expo.out',
    stagger: 0.025,
    delay: 0.15,
  });
  gsap.from('.hero__copy .lede, .hero__copy .eyebrow, .hero__hud, .hero__legend', {
    opacity: 0.01, // not 0: Chrome skips fully transparent text as an LCP candidate
    y: 20,
    duration: 1,
    ease: 'power3.out',
    stagger: 0.12,
    delay: 0.6,
  });
}
