import { campuses, factories, factoryById, markets, seriesList as series, sites, sourceById, stateByAbbr, timeline } from '../data';
import { COMPANY_LABEL, escapeHtml, fmtMw, SEGMENT_LABEL, STATUS_LABEL } from '../lib/format';

interface Row {
  id: string;
  kind: 'bloom' | 'fcel' | 'campus';
  org: string;
  name: string;
  customer: string;
  state: string;
  mw: number | null;
  status: string;
  year: number;
  segment: string;
  supply: string;
  verified: boolean;
  source: string;
  sourceUrl: string;
  where: string;
  lng: number | null;
  lat: number | null;
}

const LOC_LABEL = { exact: '확인', approx: '근사', undisclosed: '비공개' } as const;
const stateName = (abbr: string) => (stateByAbbr.get(abbr) ? `${stateByAbbr.get(abbr)!.ko} (${abbr})` : abbr === 'US' ? '미국 (비공개)' : abbr === 'Global' ? '글로벌' : abbr);

const COLUMNS: { key: keyof Row; label: string; num?: boolean }[] = [
  { key: 'org', label: '회사/운영사' },
  { key: 'name', label: '프로젝트' },
  { key: 'customer', label: '고객' },
  { key: 'state', label: '주' },
  { key: 'where', label: '위치' },
  { key: 'mw', label: '용량', num: true },
  { key: 'status', label: '상태' },
  { key: 'year', label: '연도', num: true },
  { key: 'segment', label: '구분' },
  { key: 'supply', label: '공급 거점' },
  { key: 'source', label: '출처' },
];

function rows(): Row[] {
  const fromSites: Row[] = sites.map((s) => {
    const src = sourceById.get(s.sources[0])!;
    return {
      id: s.id,
      kind: s.company,
      org: COMPANY_LABEL[s.company],
      name: s.name,
      customer: s.customer,
      state: s.state,
      mw: s.mw,
      status: STATUS_LABEL[s.status],
      year: s.year,
      segment: SEGMENT_LABEL[s.segment],
      supply: factoryById.get(s.factory)?.name ?? '',
      verified: s.verified,
      source: src.publisher,
      sourceUrl: src.url,
      where: LOC_LABEL[s.location],
      lng: s.lng,
      lat: s.lat,
    };
  });
  const fromCampuses: Row[] = campuses.map((c) => {
    const src = sourceById.get(c.sources[0])!;
    return {
      id: c.id,
      kind: 'campus',
      org: c.operator,
      name: c.name,
      customer: '—',
      state: c.state,
      mw: c.mw,
      status: STATUS_LABEL[c.status],
      year: c.year,
      segment: 'AI 데이터센터',
      supply: '—',
      verified: c.verified,
      source: src.publisher,
      sourceUrl: src.url,
      where: '확인',
      lng: c.lng,
      lat: c.lat,
    };
  });
  return [...fromSites, ...fromCampuses];
}

function toCsv(list: Row[]) {
  const head = [...COLUMNS.map((c) => c.label), 'verified', 'source_url'];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = list.map((r) => [...COLUMNS.map((c) => r[c.key]), r.verified, r.sourceUrl].map(esc).join(','));
  return '﻿' + [head.join(','), ...body].join('\n');
}

export function initProjects() {
  const table = document.getElementById('pj-table') as HTMLTableElement;
  const search = document.getElementById('pj-search') as HTMLInputElement;
  const filterBtns = [...document.querySelectorAll<HTMLButtonElement>('#pj-filter .chip')];
  const count = document.getElementById('pj-count')!;
  const all = rows();
  let sortKey: keyof Row = 'year';
  let sortDir: 1 | -1 = -1;
  let kind = 'all';

  const current = () => {
    const q = search.value.trim().toLowerCase();
    return all
      .filter((r) => kind === 'all' || r.kind === kind)
      .filter((r) => !q || [r.org, r.name, r.customer, r.state, stateName(r.state), r.segment, r.supply].join(' ').toLowerCase().includes(q))
      .sort((a, b) => {
        const x = a[sortKey];
        const y = b[sortKey];
        if (x === y) return 0;
        if (x === null) return 1;
        if (y === null) return -1;
        return (x > y ? 1 : -1) * sortDir;
      });
  };

  function render() {
    const list = current();
    table.innerHTML = `<thead><tr>${COLUMNS.map(
      (c) =>
        `<th scope="col" data-key="${c.key}" tabindex="0" aria-sort="${c.key === sortKey ? (sortDir === 1 ? 'ascending' : 'descending') : 'none'}">${c.label}</th>`,
    ).join('')}</tr></thead><tbody>${list
      .map(
        (r) => `<tr>
          <td><span class="badge ${r.kind === 'campus' ? '' : 'badge--' + r.kind}">${escapeHtml(r.org)}</span></td>
          <td class="wrap">${escapeHtml(r.name)}${r.verified ? '' : ' <span class="badge badge--est">추정</span>'}</td>
          <td class="wrap">${escapeHtml(r.customer)}</td>
          <td>${escapeHtml(stateName(r.state))}</td>
          <td>${r.lng !== null ? `<button class="link-btn" data-id="${r.id}" data-lng="${r.lng}" data-lat="${r.lat}">${r.where} · 지도 ↗</button>` : r.where}</td>
          <td class="num">${fmtMw(r.mw)}</td>
          <td>${r.status}</td>
          <td class="num">${r.year}</td>
          <td>${escapeHtml(r.segment)}</td>
          <td class="wrap">${escapeHtml(r.supply)}</td>
          <td><a href="${r.sourceUrl}" target="_blank" rel="noopener">${escapeHtml(r.source)} ↗</a></td>
        </tr>`,
      )
      .join('')}</tbody>`;
    const mw = list.reduce((s, r) => s + (r.mw ?? 0), 0);
    count.textContent = `${list.length}건 · 공개 용량 합계 ${fmtMw(mw)} · 열 제목을 클릭하면 정렬됩니다.`;
  }

  table.addEventListener('click', (e) => {
    const go = (e.target as HTMLElement).closest<HTMLElement>('[data-lng]');
    if (go) {
      document.dispatchEvent(new CustomEvent('atlas:focus', { detail: { id: go.dataset.id, lng: Number(go.dataset.lng), lat: Number(go.dataset.lat) } }));
      return;
    }
    const th = (e.target as HTMLElement).closest('th');
    if (!th) return;
    const key = th.dataset.key as keyof Row;
    sortDir = key === sortKey ? ((-sortDir) as 1 | -1) : 1;
    sortKey = key;
    render();
  });
  table.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'TH') (e.target as HTMLElement).click();
  });
  search.addEventListener('input', render);
  filterBtns.forEach((b) =>
    b.addEventListener('click', () => {
      kind = b.dataset.key!;
      filterBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      render();
    }),
  );
  document.getElementById('pj-csv')!.addEventListener('click', () => {
    const blob = new Blob([toCsv(current())], { type: 'text/csv;charset=utf-8' });
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: `fuelcell-dc-projects-${new Date().toISOString().slice(0, 10)}.csv`,
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  render();
}

export function initSources() {
  const used = new Map<string, number>();
  const records = [...factories, ...sites, ...campuses, ...markets, ...timeline, ...series];
  for (const r of records) for (const s of r.sources) used.set(s, (used.get(s) ?? 0) + 1);
  const ok = records.filter((r) => r.verified).length;
  const asOf = records.map((r) => r.asOf).sort().at(-1);
  const summary = document.getElementById('sources-summary');
  if (summary)
    summary.innerHTML = `<b class="mono">${ok}/${records.length}</b> 레코드 1차 출처 대조 완료 · 출처 <b class="mono">${sourceById.size}</b>건 · 기준일 <span class="mono">${asOf}</span>
      <small>공장 ${factories.length} · 사이트 ${sites.length} · 캠퍼스 ${campuses.length} · DC 시장 ${markets.length} · 타임라인 ${timeline.length} · 시계열 ${series.length}. 편집 추정치는 없습니다. 시장 재고는 CBRE·JLL 보고서의 공개치만 쓰고, 두 보고 시점 사이만 직선으로 잇습니다.</small>`;
  document.getElementById('sources-list')!.innerHTML = [...sourceById.values()]
    .map(
      (s) =>
        `<li><a href="${s.url}" target="_blank" rel="noopener">${escapeHtml(s.label)}</a> <small>— ${escapeHtml(s.publisher)}${used.get(s.id) ? ` · ${used.get(s.id)}개 레코드` : ''}</small></li>`,
    )
    .join('');
}
