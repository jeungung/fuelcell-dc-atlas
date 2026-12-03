import { MapboxOverlay } from '@deck.gl/mapbox';
import { ArcLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers';
import { HeatmapLayer, HexagonLayer } from '@deck.gl/aggregation-layers';
import type { PickingInfo } from '@deck.gl/core';
import type { IControl } from 'maplibre-gl';
import { campuses, factories, factoryById, mappedSites, markets, periodLabel, sites, sourceById, stateByAbbr, states, totalMarketMw, type MappedSite } from '../data';
import type { Market } from '../types/data';
import { buildDensity, type DensityPoint } from '../lib/geo';
import { COMPANY_LABEL, escapeHtml, fmtMw, RGB, SEGMENT_LABEL, STATUS_LABEL } from '../lib/format';
import { createMap, isLightBasemap, maplibregl, US_BOUNDS, type Basemap } from '../map/basemap';
import { KO_FONT, stateLabels } from '../map/labels';
import type { Campus, Factory, Status } from '../types/data';

type Site = MappedSite;
type Picked = Site | Campus | Factory;

const isSite = (d: Picked): d is Site => 'customer' in d;
const isFactory = (d: Picked): d is Factory => 'capacityMwYr' in d;

/** Zoom used when jumping to a state; big states need a wider view. */
const STATE_ZOOM: Record<string, number> = { TX: 4.6, CA: 4.8, MT: 5, NV: 5, AZ: 5.4, NM: 5.4, OR: 5.5, WY: 5.5, CO: 5.5, ID: 5.2, UT: 5.5 };

function readChips(id: string): Set<string> {
  return new Set(
    [...document.querySelectorAll<HTMLButtonElement>(`#${id} .chip`)]
      .filter((b) => b.getAttribute('aria-pressed') === 'true')
      .map((b) => b.dataset.key!),
  );
}

function bindChips(id: string, onChange: () => void) {
  document.querySelectorAll<HTMLButtonElement>(`#${id} .chip`).forEach((b) =>
    b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      onChange();
    }),
  );
}

function stateLine(abbr: string) {
  const st = stateByAbbr.get(abbr);
  return st ? `${st.ko} (${st.en}, ${abbr}) · ${st.iso}` : abbr;
}

function sourceLinks(ids: string[]) {
  return ids
    .map((id) => sourceById.get(id))
    .filter(Boolean)
    .map((s) => `<a href="${s!.url}" target="_blank" rel="noopener">${escapeHtml(s!.label)} ↗</a>`)
    .join('<br>');
}

function detailHtml(d: Picked): string {
  const est = 'verified' in d && !d.verified ? ' <span class="badge badge--est">추정</span>' : '';
  if (isFactory(d)) {
    return `<div class="detail">
      <span class="badge badge--${d.company}">${COMPANY_LABEL[d.company]} · 제조</span>${est}
      <h4>${escapeHtml(d.name)}</h4>
      <dl><dt>위치</dt><dd>${escapeHtml(d.city)}, ${stateByAbbr.get(d.state)?.ko ?? d.state} (${d.state})</dd>
      <dt>현재 능력</dt><dd class="mono">${d.capacityMwYr ? `${d.capacityMwYr.toLocaleString()} MW/yr` : '비공개'}</dd>
      <dt>증설 목표</dt><dd class="mono">${d.targetMwYr ? `${d.targetMwYr.toLocaleString()} MW/yr · ${d.targetDate}` : '—'}</dd>
      <dt>공급 사이트</dt><dd>${sites.filter((s) => s.factory === d.id).length}곳 (본 DB)</dd></dl>
      <p>${escapeHtml(d.note)}</p>${sourceLinks(d.sources)}</div>`;
  }
  if (isSite(d)) {
    const f = factoryById.get(d.factory);
    return `<div class="detail">
      <span class="badge badge--${d.company}">${COMPANY_LABEL[d.company]}</span> <span class="badge">${SEGMENT_LABEL[d.segment]}</span>${est}
      <h4>${escapeHtml(d.name)}</h4>
      <dl><dt>고객</dt><dd>${escapeHtml(d.customer)}</dd>
      <dt>주</dt><dd>${escapeHtml(stateLine(d.state))}</dd>
      <dt>위치</dt><dd>${d.location === 'exact' ? '사이트 확인' : '도시·권역 단위 근사'}</dd>
      <dt>용량</dt><dd class="mono">${fmtMw(d.mw)}</dd>
      <dt>상태</dt><dd>${STATUS_LABEL[d.status]} · ${d.year}</dd>
      <dt>공급</dt><dd>${f ? escapeHtml(f.name) : '—'}</dd></dl>
      <p>${escapeHtml(d.note)}</p>${sourceLinks(d.sources)}</div>`;
  }
  return `<div class="detail">
    <span class="badge">AI/하이퍼스케일 캠퍼스</span>${est}
    <h4>${escapeHtml(d.name)}</h4>
    <dl><dt>운영사</dt><dd>${escapeHtml(d.operator)}</dd>
    <dt>주</dt><dd>${escapeHtml(stateLine(d.state))}</dd>
    <dt>용량</dt><dd class="mono">${fmtMw(d.mw)}</dd>
    <dt>상태</dt><dd>${STATUS_LABEL[d.status]} · ${d.year}</dd></dl>
    <p>${escapeHtml(d.note)}</p>${sourceLinks(d.sources)}</div>`;
}

function marketHtml(m: Market): string {
  const rows = m.points
    .map((p) => `<dt>${p.basis} ${periodLabel(p.date)}</dt><dd class="mono">${fmtMw(Math.round(p.mw))}</dd>`)
    .join('');
  return `<div class="detail">
    <span class="badge">DC 시장 · 코로케이션 재고</span>
    <h4>${escapeHtml(m.name)}</h4>
    <dl><dt>주</dt><dd>${escapeHtml(stateLine(m.state))}</dd>${rows || '<dt>재고</dt><dd>공개치 없음</dd>'}</dl>
    ${m.note ? `<p>${escapeHtml(m.note)}</p>` : ''}
    <p class="stat-note">CBRE·JLL 보고서 공개치. 하이퍼스케일 자가 구축분은 포함하지 않습니다.</p>${sourceLinks(m.sources.filter((s) => m.points.some((p) => p.source === s)))}</div>`;
}

function tooltip({ object }: PickingInfo) {
  if (!object || 'market' in object || 'iso' in object) return null;
  const d = object as Picked;
  const st = stateByAbbr.get(d.state);
  const where = st ? `${st.ko} · ${d.state}` : d.state;
  const sub = isFactory(d)
    ? `${COMPANY_LABEL[d.company]} 제조 거점 · ${where}`
    : isSite(d)
      ? `${COMPANY_LABEL[d.company]} · ${fmtMw(d.mw)} · ${STATUS_LABEL[d.status]} · ${where}`
      : `${escapeHtml(d.operator)} · ${fmtMw(d.mw)} · ${where}`;
  return { html: `<b>${escapeHtml(d.name)}</b><br><span style="color:#9aa1ad">${sub}</span>`, className: 'deck-tooltip' };
}

export interface ExplorerApi {
  focus(lng: number, lat: number, zoom?: number): void;
  focusState(abbr: string): void;
  /** Select a site / campus / factory by id. Returns false if it has no map location. */
  focusPlace(id: string): boolean;
}

/** Keep ?place= / ?state= in the URL so a view can be shared (one at a time). */
function setParam(key: 'place' | 'state', value: string) {
  const url = new URL(location.href);
  url.searchParams.delete('place');
  url.searchParams.delete('state');
  url.searchParams.set(key, value);
  url.hash = 'explorer';
  history.replaceState(null, '', url);
}

interface SearchItem {
  kind: 'state' | 'place' | 'market';
  key: string;
  label: string;
  sub: string;
  hay: string;
  lng: number;
  lat: number;
}

const KIND_LABEL = { state: '주', place: '', market: 'DC 시장' } as const;

function searchIndex(): SearchItem[] {
  const st = (abbr: string) => stateByAbbr.get(abbr)?.ko ?? abbr;
  const items: SearchItem[] = [
    ...states.map((s) => ({ kind: 'state' as const, key: s.abbr, label: `${s.ko} · ${s.en}`, sub: `${s.abbr} · ${s.iso}`, hay: '', lng: s.lng, lat: s.lat })),
    ...factories.map((f) => ({ kind: 'place' as const, key: f.id, label: f.name, sub: `${COMPANY_LABEL[f.company]} 제조 · ${f.city}, ${st(f.state)}`, hay: f.city, lng: f.lng, lat: f.lat })),
    ...mappedSites.map((d) => ({ kind: 'place' as const, key: d.id, label: d.name, sub: `${COMPANY_LABEL[d.company]} · ${fmtMw(d.mw)} · ${st(d.state)}`, hay: d.customer, lng: d.lng, lat: d.lat })),
    ...campuses.map((c) => ({ kind: 'place' as const, key: c.id, label: c.name, sub: `${c.operator} · ${fmtMw(c.mw)} · ${st(c.state)}`, hay: c.operator, lng: c.lng, lat: c.lat })),
    ...markets.map((m) => ({ kind: 'market' as const, key: m.id, label: m.name, sub: st(m.state), hay: '', lng: m.lng, lat: m.lat })),
  ];
  for (const i of items) i.hay = `${i.label} ${i.sub} ${i.hay}`.toLowerCase();
  return items;
}

function initSearch(cb: { onState(a: string): void; onPlace(id: string): void; onMarket(id: string): void }) {
  const input = document.getElementById('ex-search') as HTMLInputElement | null;
  const list = document.getElementById('ex-search-results');
  if (!input || !list) return;
  const index = searchIndex();
  let hits: SearchItem[] = [];
  let active = -1;

  const render = () => {
    list.hidden = !hits.length;
    input.setAttribute('aria-expanded', String(hits.length > 0));
    list.innerHTML = hits
      .map(
        (h, i) =>
          `<li role="option" id="ex-opt-${i}" aria-selected="${i === active}" data-i="${i}"><b>${escapeHtml(h.label)}</b><small>${
            KIND_LABEL[h.kind] ? `${KIND_LABEL[h.kind]} · ` : ''
          }${escapeHtml(h.sub)}</small></li>`,
      )
      .join('');
    if (active >= 0) input.setAttribute('aria-activedescendant', `ex-opt-${active}`);
    else input.removeAttribute('aria-activedescendant');
  };
  const choose = (h: SearchItem | undefined) => {
    if (!h) return;
    input.value = h.label;
    hits = [];
    active = -1;
    render();
    if (h.kind === 'state') cb.onState(h.key);
    else if (h.kind === 'place') cb.onPlace(h.key);
    else cb.onMarket(h.key);
  };

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    hits = terms.length ? index.filter((i) => terms.every((t) => i.hay.includes(t))).slice(0, 8) : [];
    active = hits.length ? 0 : -1;
    render();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!hits.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      render();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(hits[active]);
    } else if (e.key === 'Escape') {
      hits = [];
      render();
    }
  });
  list.addEventListener('mousedown', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (li) {
      e.preventDefault();
      choose(hits[Number(li.dataset.i)]);
    }
  });
  input.addEventListener('blur', () => {
    hits = [];
    render();
  });
}

export function initExplorer(): ExplorerApi {
  const yearInput = document.getElementById('ex-year') as HTMLInputElement;
  const yearLabel = document.getElementById('ex-year-label')!;
  const statsEl = document.getElementById('ex-stats')!;
  const detailEl = document.getElementById('ex-detail')!;
  const stateSelect = document.getElementById('ex-state') as HTMLSelectElement;
  const wide = window.innerWidth > 860;

  const map = createMap({
    container: 'explorer-map',
    basemap: 'dark',
    bounds: US_BOUNDS,
    fitBoundsOptions: { padding: wide ? { left: 350, right: 20, top: 10, bottom: 10 } : 10 },
    pitch: wide ? 35 : 0,
    bearing: wide ? -6 : 0,
    cooperativeGestures: true,
    maxPitch: 70,
    maxZoom: 18,
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  map.addControl(new maplibregl.FullscreenControl({ container: document.querySelector<HTMLElement>('.explorer__frame')! }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 120 }), 'bottom-right');

  const density = buildDensity(25);
  const flyTo = (lng: number, lat: number, zoom: number) =>
    map.flyTo({ center: [lng, lat], zoom, pitch: zoom > 7 ? 50 : 30, speed: 1.4, curve: 1.5, essential: true });

  const overlay = new MapboxOverlay({
    interleaved: false,
    getTooltip: tooltip,
    onClick: (info: PickingInfo) => {
      if (!info.object || 'market' in info.object) return;
      if ('iso' in info.object) return api.focusState(info.object.abbr as string);
      select(info.object as Picked);
    },
    layers: [],
  });
  map.addControl(overlay as unknown as IControl);

  /** Show a feature's detail card, fly to it and make the URL shareable. */
  function select(d: Picked, zoom?: number) {
    const html = detailHtml(d) + `<button class="link-btn share-btn" type="button" data-share>🔗 이 위치 링크 복사</button>`;
    const swap = () => (detailEl.innerHTML = html);
    if (document.startViewTransition) document.startViewTransition(swap);
    else swap();
    flyTo(d.lng, d.lat, zoom ?? Math.max(map.getZoom(), isFactory(d) ? 10 : 9));
    setParam('place', d.id);
  }
  detailEl.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-share]');
    if (!b) return;
    try {
      await navigator.clipboard.writeText(location.href);
      b.textContent = '✓ 링크를 복사했습니다';
    } catch {
      b.textContent = location.href;
    }
  });

  function update() {
    const year = Number(yearInput.value);
    const zoom = map.getZoom();
    const light = isLightBasemap(map.basemap);
    yearLabel.textContent = String(year);
    yearInput.style.setProperty('--p', `${((year - 2010) / 20) * 100}%`);
    const who = readChips('ex-companies');
    const lyr = readChips('ex-layers');
    const status = readChips('ex-status') as Set<Status>;

    const pts = density.filter((p) => p.appear <= year);
    const allSites = sites.filter((s) => who.has(s.company) && status.has(s.status) && s.year <= year);
    const vSites = mappedSites.filter((s) => allSites.includes(s));
    const vCampuses = who.has('campus') ? campuses.filter((c) => status.has(c.status) && c.year <= year) : [];
    const vFactories = factories.filter((f) => who.has(f.company));
    const labelled: Picked[] = [...vFactories, ...vSites, ...vCampuses];
    const labelAlpha = Math.round(255 * Math.min(1, Math.max(0, (zoom - 4.6) / 0.8)));

    overlay.setProps({
      layers: [
        lyr.has('hex') &&
          new HexagonLayer<DensityPoint>({
            id: 'hex',
            data: pts,
            getPosition: (d) => d.position,
            getElevationWeight: (d) => d.mw,
            getColorWeight: (d) => d.mw,
            elevationAggregation: 'SUM',
            colorAggregation: 'SUM',
            radius: 45000,
            elevationRange: [0, 400000],
            elevationScale: zoom > 6 ? 0.25 : 1,
            extruded: true,
            coverage: 0.82,
            // 45 km hexes swamp the street-level view: fade out between z5.5 and z7.2.
            opacity: 0.8 * Math.min(1, Math.max(0, (7.2 - zoom) / 1.7)),
            visible: zoom < 7.2,
            colorRange: [
              [20, 40, 80],
              [40, 80, 150],
              [70, 130, 210],
              [140, 190, 255],
              [200, 225, 255],
              [255, 255, 255],
            ],
            material: { ambient: 0.6, diffuse: 0.6, shininess: 20 },
          }),
        lyr.has('heat') &&
          new HeatmapLayer<DensityPoint>({
            id: 'heat',
            data: pts,
            getPosition: (d) => d.position,
            getWeight: (d) => d.mw,
            radiusPixels: 45,
            intensity: 1.2,
            colorRange: [
              [10, 20, 40],
              [30, 60, 120],
              [60, 120, 200],
              [140, 190, 255],
              [255, 209, 102],
              [255, 93, 115],
            ],
          }),
        lyr.has('arcs') &&
          new ArcLayer<Site>({
            id: 'arcs',
            data: vSites,
            getSourcePosition: (s) => {
              const f = factoryById.get(s.factory)!;
              return [f.lng, f.lat];
            },
            getTargetPosition: (s) => [s.lng, s.lat],
            getSourceColor: (s) => [...RGB[s.company], 60],
            getTargetColor: (s) => [...RGB[s.company], 230],
            getWidth: (s) => 1.2 + Math.sqrt(s.mw ?? 5) / 6,
            widthUnits: 'pixels',
            getHeight: 0.6,
          }),
        lyr.has('labels') && stateLabels(zoom, light, 'ex-state-labels'),
        new ScatterplotLayer<Campus>({
          id: 'campuses',
          data: vCampuses,
          pickable: true,
          getPosition: (d) => [d.lng, d.lat],
          getRadius: (d) => Math.sqrt(d.mw ?? 200) * 900,
          radiusMinPixels: 5,
          radiusMaxPixels: zoom > 8 ? 16 : 40,
          getFillColor: light ? [30, 60, 140, 40] : [...RGB.campus, 30],
          getLineColor: light ? [30, 60, 140, 230] : [...RGB.campus, 220],
          stroked: true,
          lineWidthMinPixels: 1.5,
          updateTriggers: { getFillColor: light, getLineColor: light },
        }),
        new ScatterplotLayer<Site>({
          id: 'sites',
          data: vSites,
          pickable: true,
          getPosition: (d) => [d.lng, d.lat],
          getRadius: (d) => Math.sqrt(d.mw ?? 20) * 1600,
          radiusMinPixels: 6,
          radiusMaxPixels: zoom > 8 ? 14 : 36,
          getFillColor: (d) => [...RGB[d.company], 210],
          getLineColor: (d) => (d.location === 'exact' ? [255, 255, 255, 255] : [0, 0, 0, 255]),
          stroked: true,
          lineWidthMinPixels: 1.2,
        }),
        lyr.has('factories') &&
          new ScatterplotLayer<Factory>({
            id: 'factories',
            data: vFactories,
            pickable: true,
            getPosition: (d) => [d.lng, d.lat],
            getRadius: 9,
            radiusUnits: 'pixels',
            getFillColor: (d) => [...RGB[d.company], 255],
            getLineColor: [255, 255, 255, 255],
            stroked: true,
            lineWidthMinPixels: 2.5,
          }),
        lyr.has('labels') &&
          labelAlpha > 0 &&
          new TextLayer<Picked>({
            id: 'site-labels',
            data: labelled,
            getPosition: (d) => [d.lng, d.lat],
            getText: (d) => d.name,
            getSize: 12,
            getPixelOffset: [0, 16],
            getColor: (d) => {
              const c = isFactory(d) || isSite(d) ? RGB[d.company] : light ? ([30, 50, 110] as [number, number, number]) : RGB.campus;
              return [...c, labelAlpha];
            },
            fontFamily: KO_FONT,
            fontWeight: 600,
            characterSet: 'auto',
            fontSettings: { sdf: true, fontSize: 64, buffer: 6 },
            outlineWidth: 4,
            outlineColor: light ? [255, 255, 255, labelAlpha] : [0, 0, 0, labelAlpha],
            getTextAnchor: 'middle',
            getAlignmentBaseline: 'top',
            updateTriggers: { getColor: [labelAlpha, light] },
          }),
      ].filter(Boolean),
    });

    const sum = (list: { mw: number | null }[]) => list.reduce((s, x) => s + (x.mw ?? 0), 0);
    const be = allSites.filter((s) => s.company === 'bloom');
    const fc = allSites.filter((s) => s.company === 'fcel');
    const hidden = allSites.length - vSites.length;
    statsEl.innerHTML = `
      <div class="stat"><small>코로케이션 재고 (CBRE·JLL 공개치)</small><b>${(totalMarketMw(year) / 1000).toFixed(1)} GW</b></div>
      <div class="stat"><small>AI 캠퍼스 (공개 용량)</small><b>${vCampuses.length} · ${fmtMw(sum(vCampuses))}</b></div>
      <div class="stat"><small class="c-bloom">Bloom 사이트·계약</small><b>${be.length} · ${fmtMw(sum(be))}</b></div>
      <div class="stat"><small class="c-fcel">FuelCell 사이트·계약</small><b>${fc.length} · ${fmtMw(sum(fc))}</b></div>
      ${hidden ? `<p class="stat-note">위치 비공개 ${hidden}건(Oracle·NTT 등)은 합계에만 포함, 지도 미표시</p>` : ''}`;
  }

  // Basemap switcher
  const baseBtns = [...document.querySelectorAll<HTMLButtonElement>('#ex-basemap .chip')];
  baseBtns.forEach((b) =>
    b.addEventListener('click', () => {
      baseBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      map.setBasemap(b.dataset.key as Basemap);
      document.querySelector('.explorer__frame')!.classList.toggle('is-light', b.dataset.key === 'streets');
      update();
    }),
  );

  // State jump menu (sorted by Korean name)
  stateSelect.innerHTML =
    '<option value="">미국 전체</option>' +
    [...states]
      .sort((a, b) => a.ko.localeCompare(b.ko, 'ko'))
      .map((s) => `<option value="${s.abbr}">${s.ko} · ${s.en} (${s.abbr})</option>`)
      .join('');
  stateSelect.addEventListener('change', () => {
    if (stateSelect.value) api.focusState(stateSelect.value);
    else map.fitBounds(US_BOUNDS, { padding: wide ? { left: 350, right: 20, top: 10, bottom: 10 } : 10, pitch: 30 });
  });

  let raf = 0;
  map.on('zoom', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(update);
  });

  const placeById = new Map<string, Picked>([...factories, ...mappedSites, ...campuses].map((d) => [d.id, d]));
  const api: ExplorerApi = {
    focus: (lng, lat, zoom = 9) => flyTo(lng, lat, zoom),
    focusState: (abbr) => {
      const st = stateByAbbr.get(abbr);
      if (!st) return;
      stateSelect.value = abbr;
      flyTo(st.lng, st.lat, STATE_ZOOM[abbr] ?? 6);
      setParam('state', abbr);
    },
    focusPlace: (id) => {
      const d = placeById.get(id);
      if (d) select(d);
      return !!d;
    },
  };

  initSearch({
    onState: (abbr) => api.focusState(abbr),
    onPlace: (id) => api.focusPlace(id),
    onMarket: (id) => {
      const m = markets.find((x) => x.id === id);
      if (!m) return;
      const swap = () => (detailEl.innerHTML = marketHtml(m));
      if (document.startViewTransition) document.startViewTransition(swap);
      else swap();
      flyTo(m.lng, m.lat, 8);
    },
  });

  yearInput.addEventListener('input', update);
  bindChips('ex-companies', update);
  bindChips('ex-layers', update);
  bindChips('ex-status', update);
  update();
  return api;
}
