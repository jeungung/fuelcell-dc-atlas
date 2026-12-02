import { gsap } from 'gsap';
import { timeline } from '../data';
import { COMPANY_LABEL, escapeHtml, prefersReducedMotion } from '../lib/format';

export function initDeals() {
  const section = document.getElementById('deals')!;
  const track = document.getElementById('deals-track')!;

  track.innerHTML = timeline
    .map((e) => {
      const who = e.company === 'market' ? '시장' : COMPANY_LABEL[e.company];
      const badge = e.company === 'market' ? '' : `badge--${e.company}`;
      return `<article class="deal deal--${e.company}">
        <div class="card spot">
          <time datetime="${e.date}">${e.date.replace('-', '.')}</time>
          <h3>${escapeHtml(e.title)}</h3>
          <p>${escapeHtml(e.detail)}</p>
          <span class="badge ${badge}">${who}</span>
          ${e.verified ? '' : '<span class="badge badge--est">세부 확인 필요</span>'}
        </div>
      </article>`;
    })
    .join('');

  const mm = gsap.matchMedia();
  mm.add('(min-width: 861px) and (prefers-reduced-motion: no-preference)', () => {
    section.classList.remove('is-static');
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
      },
    });
    // Cards rise in as they cross the viewport.
    gsap.utils.toArray<HTMLElement>('.deal .card').forEach((card) => {
      gsap.from(card, {
        y: 60,
        opacity: 0.2,
        rotate: 2,
        ease: 'power2.out',
        scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 95%', end: 'left 60%', scrub: true },
      });
    });
    return () => section.classList.add('is-static');
  });
  mm.add('(max-width: 860px), (prefers-reduced-motion: reduce)', () => {
    section.classList.add('is-static');
  });
  if (prefersReducedMotion()) section.classList.add('is-static');
}
