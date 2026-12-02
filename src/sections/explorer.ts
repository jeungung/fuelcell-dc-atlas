import { MapboxOverlay } from '@deck.gl/mapbox';
import { ArcLayer, ScatterplotLayer } from '@deck.gl/layers';
import { HeatmapLayer, HexagonLayer } from '@deck.gl/aggregation-layers';
import type { PickingInfo } from '@deck.gl/core';
import type { IControl } from 'maplibre-gl';
import { campuses, factories, factoryById, sites, sourceById, totalMarketMw } from '../data';
import { buildDensity, type DensityPoint } from '../lib/geo';
import { COMPANY_LABEL, escapeHtml, fmtMw, RGB, SEGMENT_LABEL, STATUS_LABEL } from '../lib/format';
import { createMap, maplibregl, US_BOUNDS } from '../map/basemap';
import type { Campus, Factory, Site, Status } from '../types/data';

type Picked = Site | Campus | Factory;

const isSite = (d: Picked): d is Site => 'customer' in d;
const isFactory = (d: Picked): d is Factory => 'capacityMwYr' in d;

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
      <dl><dt>위치</dt><dd>${escapeHtml(d.city)}, ${d.state}</dd>
      <dt>생산능력</dt><dd>${d.capacityMwYr ? `${d.capacityMwYr.toLocaleString()} MW/yr` : '—'}</dd>
      <dt>공급 사이트</dt><dd>${sites.filter((s) => s.factory === d.id).length}곳 (본 DB)</dd></dl>
      <p>${escapeHtml(d.note)}</p>${sourceLinks(d.sources)}</div>`;
  }
  if (isSite(d)) {
    const f = factoryById.get(d.factory);
    return `<div class="detail">
      <span class="badge badge--${d.company}">${COMPANY_LABEL[d.company]}</span> <span class="badge">${SEGMENT_LABEL[d.segment]}</span>${est}
      <h4>${escapeHtml(d.name)}</h4>
      <dl><dt>고객</dt><dd>${escapeHtml(d.customer)}</dd>
      <dt>용량</dt><dd class="mono">${fmtMw(d.mw)}</dd>
      <dt>상태</dt><dd>${STATUS_LABEL[d.status]} · ${d.year}</dd>
      <dt>공급</dt><dd>${f ? escapeHtml(f.name) : '—'}</dd></dl>
      <p>${escapeHtml(d.note)}</p>${sourceLinks(d.sources)}</div>`;
  }
  return `<div class="detail">
    <span class="badge">AI/하이퍼스케일 캠퍼스</span>${est}
    <h4>${escapeHtml(d.name)}</h4>
    <dl><dt>운영사</dt><dd>${escapeHtml(d.operator)}</dd>
    <dt>용량</dt><dd class="mono">${fmtMw(d.mw)}</dd>
    <dt>상태</dt><dd>${STATUS_LABEL[d.status]} · ${d.year}</dd>
    <dt>주</dt><dd>${d.state}</dd></dl>
    <p>${escapeHtml(d.note)}</p>${sourceLinks(d.sources)}</div>`;
}

function tooltip({ object }: PickingInfo) {
  if (!object) return null;
  if ('market' in object) return null;
  const d = object as Picked;
  const title = escapeHtml(d.name);
  const sub = isFactory(d)
    ? `${COMPANY_LABEL[d.company]} 제조 거점`
    : isSite(d)
      ? `${COMPANY_LABEL[d.company]} · ${fmtMw(d.mw)} · ${STATUS_LABEL[d.status]}`
      : `${escapeHtml(d.operator)} · ${fmtMw(d.mw)}`;
  return { html: `<b>${title}</b><br><span style="color:#9aa1ad">${sub}</span>`, className: 'deck-tooltip' };
}

export function initExplorer() {
  const yearInput = document.getElementById('ex-year') as HTMLInputElement;
  const yearLabel = document.getElementById('ex-year-label')!;
  const statsEl = document.getElementById('ex-stats')!;
  const detailEl = document.getElementById('ex-detail')!;
  const wide = window.innerWidth > 860;

  const map = createMap({
    container: 'explorer-map',
    labels: true,
    bounds: US_BOUNDS,
    fitBoundsOptions: { padding: wide ? { left: 350, right: 20, top: 10, bottom: 10 } : 10 },
    pitch: wide ? 40 : 0,
    bearing: wide ? -8 : 0,
    cooperativeGestures: true,
    maxPitch: 70,
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

  const density = buildDensity(25);
  const overlay = new MapboxOverlay({
    interleaved: false,
    getTooltip: tooltip,
    onClick: (info: PickingInfo) => {
      if (!info.object || 'market' in info.object) return;
      const html = detailHtml(info.object as Picked);
      const swap = () => (detailEl.innerHTML = html);
      if (document.startViewTransition) document.startViewTransition(swap);
      else swap();
    },
    layers: [],
  });
  map.addControl(overlay as unknown as IControl);

  function update() {
    const year = Number(yearInput.value);
    yearLabel.textContent = String(year);
    yearInput.style.setProperty('--p', `${((year - 2010) / 20) * 100}%`);
    const who = readChips('ex-companies');
    const lyr = readChips('ex-layers');
    const status = readChips('ex-status') as Set<Status>;

    const pts = density.filter((p) => p.appear <= year);
    const vSites = sites.filter((s) => who.has(s.company) && status.has(s.status) && s.year <= year);
    const vCampuses = who.has('campus') ? campuses.filter((c) => status.has(c.status) && c.year <= year) : [];
    const vFactories = factories.filter((f) => who.has(f.company));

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
            extruded: true,
            elevationScale: 1,
            coverage: 0.82,
            opacity: 0.85,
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
        new ScatterplotLayer<Campus>({
          id: 'campuses',
          data: vCampuses,
          pickable: true,
          getPosition: (d) => [d.lng, d.lat],
          getRadius: (d) => Math.sqrt(d.mw ?? 200) * 900,
          radiusMinPixels: 5,
          radiusMaxPixels: 40,
          getFillColor: [...RGB.campus, 30],
          getLineColor: [...RGB.campus, 220],
          stroked: true,
          lineWidthMinPixels: 1.5,
        }),
        new ScatterplotLayer<Site>({
          id: 'sites',
          data: vSites,
          pickable: true,
          getPosition: (d) => [d.lng, d.lat],
          getRadius: (d) => Math.sqrt(d.mw ?? 20) * 1600,
          radiusMinPixels: 5,
          radiusMaxPixels: 36,
          getFillColor: (d) => [...RGB[d.company], 200],
          getLineColor: [0, 0, 0, 255],
          stroked: true,
          lineWidthMinPixels: 1,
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
      ].filter(Boolean),
    });

    const sum = (list: { mw: number | null }[]) => list.reduce((s, x) => s + (x.mw ?? 0), 0);
    const be = vSites.filter((s) => s.company === 'bloom');
    const fc = vSites.filter((s) => s.company === 'fcel');
    statsEl.innerHTML = `
      <div class="stat"><small>추정 DC 용량 <span class="badge badge--est">추정</span></small><b>${(totalMarketMw(year) / 1000).toFixed(1)} GW</b></div>
      <div class="stat"><small>AI 캠퍼스 (공개 용량)</small><b>${vCampuses.length} · ${fmtMw(sum(vCampuses))}</b></div>
      <div class="stat"><small class="c-bloom">Bloom 사이트</small><b>${be.length} · ${fmtMw(sum(be))}</b></div>
      <div class="stat"><small class="c-fcel">FuelCell 사이트</small><b>${fc.length} · ${fmtMw(sum(fc))}</b></div>`;
  }

  yearInput.addEventListener('input', update);
  bindChips('ex-companies', update);
  bindChips('ex-layers', update);
  bindChips('ex-status', update);
  update();
  return map;
}
