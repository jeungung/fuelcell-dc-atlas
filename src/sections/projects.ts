import { campuses, factoryById, sites, sourceById } from '../data';
import { COMPANY_LABEL, escapeHtml, fmtMw, SEGMENT_LABEL, STATUS_LABEL } from '../lib/format';

interface Row {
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
}

const COLUMNS: { key: keyof Row; label: string; num?: boolean }[] = [
  { key: 'org', label: '회사/운영사' },
  { key: 'name', label: '프로젝트' },
  { key: 'customer', label: '고객' },
  { key: 'state', label: '주' },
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
    };
  });
  const fromCampuses: Row[] = campuses.map((c) => {
    const src = sourceById.get(c.sources[0])!;
    return {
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
      .filter((r) => !q || [r.org, r.name, r.customer, r.state, r.segment, r.supply].join(' ').toLowerCase().includes(q))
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
          <td>${r.state}</td>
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
  for (const r of [...sites, ...campuses]) for (const s of r.sources) used.set(s, (used.get(s) ?? 0) + 1);
  document.getElementById('sources-list')!.innerHTML = [...sourceById.values()]
    .map(
      (s) =>
        `<li><a href="${s.url}" target="_blank" rel="noopener">${escapeHtml(s.label)}</a> <small>— ${escapeHtml(s.publisher)}${used.get(s.id) ? ` · ${used.get(s.id)}개 레코드` : ''}</small></li>`,
    )
    .join('');
}
