import { campuses, latestPoint, markets, periodLabel, sites, states } from '../data';
import { escapeHtml, fmtMw } from '../lib/format';
import type { StateInfo } from '../types/data';

interface StateRow {
  st: StateInfo;
  dcMw: number;
  basis: string;
  campusMw: number;
  marketNames: string[];
  be: { n: number; mw: number };
  fc: { n: number; mw: number };
  campuses: string[];
}

function rows(): StateRow[] {
  return states
    .map((st) => {
      const ms = markets.filter((m) => m.state === st.abbr);
      const ss = sites.filter((s) => s.state === st.abbr);
      const agg = (c: 'bloom' | 'fcel') => {
        const l = ss.filter((s) => s.company === c);
        return { n: l.length, mw: l.reduce((a, s) => a + (s.mw ?? 0), 0) };
      };
      return {
        st,
        dcMw: ms.reduce((a, m) => a + (latestPoint(m)?.mw ?? 0), 0),
        basis: [...new Set(ms.map(latestPoint).filter(Boolean).map((p) => `${p!.basis} ${periodLabel(p!.date)}`))].join(' · '),
        campusMw: campuses.filter((c) => c.state === st.abbr).reduce((a, c) => a + (c.mw ?? 0), 0),
        marketNames: ms.map((m) => m.name),
        be: agg('bloom'),
        fc: agg('fcel'),
        campuses: campuses.filter((c) => c.state === st.abbr).map((c) => c.name),
      };
    })
    .filter((r) => r.dcMw > 0 || r.marketNames.length || r.be.n || r.fc.n || r.campuses.length);
}

function card(r: StateRow) {
  const { st } = r;
  const fuel = r.be.mw + r.fc.mw;
  return `<button class="state-card card spot" data-state="${st.abbr}" aria-label="${st.ko} 지도에서 보기">
    <header>
      <span class="state-card__abbr mono">${st.abbr}</span>
      <span><b>${st.ko}</b><small>${st.en}</small></span>
      <span class="badge">${escapeHtml(st.iso)}</span>
    </header>
    <dl>
      <div><dt>코로케이션 재고${r.basis ? ` <small>${r.basis}</small>` : ''}</dt><dd class="mono">${r.dcMw ? fmtMw(Math.round(r.dcMw)) : '공개치 없음'}</dd></div>
      <div><dt>AI 캠퍼스 (공개)</dt><dd class="mono">${r.campusMw ? fmtMw(r.campusMw) : '—'}</dd></div>
      <div><dt class="c-bloom">Bloom</dt><dd class="mono">${r.be.n ? `${r.be.n} · ${fmtMw(r.be.mw)}` : '—'}</dd></div>
      <div><dt class="c-fcel">FuelCell</dt><dd class="mono">${r.fc.n ? `${r.fc.n} · ${fmtMw(r.fc.mw)}` : '—'}</dd></div>
    </dl>
    <div class="state-card__bar" style="--w-dc:${Math.min(100, r.dcMw / 45)}%;--w-fc:${Math.min(100, fuel / 4)}%"><i></i><i></i></div>
    <p>${r.marketNames.length ? `<span>시장</span> ${escapeHtml(r.marketNames.join(', '))}<br>` : ''}${
      r.campuses.length ? `<span>캠퍼스</span> ${escapeHtml(r.campuses.join(', '))}<br>` : ''
    }<span>유틸리티</span> ${escapeHtml(st.utility)}</p>
  </button>`;
}

export function initStates(onPick: (abbr: string) => void) {
  const grid = document.getElementById('state-grid')!;
  const all = rows();
  let sort = 'dc';
  const render = () => {
    const list = [...all].sort((a, b) =>
      sort === 'name' ? a.st.ko.localeCompare(b.st.ko, 'ko') : sort === 'fc' ? b.be.mw + b.fc.mw - (a.be.mw + a.fc.mw) : b.dcMw - a.dcMw || b.campusMw - a.campusMw,
    );
    grid.innerHTML = list.map(card).join('');
  };
  grid.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-state]');
    if (el) onPick(el.dataset.state!);
  });
  const btns = [...document.querySelectorAll<HTMLButtonElement>('#st-sort .chip')];
  btns.forEach((b) =>
    b.addEventListener('click', () => {
      sort = b.dataset.key!;
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const swap = () => render();
      if (document.startViewTransition) document.startViewTransition(swap);
      else swap();
    }),
  );
  render();
}
