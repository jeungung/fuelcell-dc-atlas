import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { markets, series, sites, tech } from '../data';
import { animation, gradient, makeChart, type EChartsOption } from '../charts/echarts';
import { escapeHtml, fmtNum, prefersReducedMotion } from '../lib/format';

interface Kpi {
  label: string;
  value: number;
  digits?: number;
  prefix?: string;
  suffix: string;
  note: string;
  cls?: string;
  est?: boolean;
}

function kpis(): Kpi[] {
  const beQ = series('be-revenue-quarterly').points.at(-1)!;
  const beY = series('be-revenue-annual').points.find((p) => p.x === '2025')!;
  const fc = series('fc-revenue-annual').points.at(-1)!;
  const queue = series('queue-total').points.at(-1)!;
  const wait = series('queue-duration').points.at(-1)!;
  const dcPipeline = sites.filter((s) => s.segment === 'datacenter').reduce((s, x) => s + (x.mw ?? 0), 0);
  return [
    { label: `Bloom 분기 매출 (${beQ.x})`, value: beQ.y / 1000, digits: 2, prefix: '$', suffix: 'B', note: '전년 대비 +138% · 8-K', cls: 'c-bloom' },
    { label: 'Bloom 2026 매출 가이던스', value: 4.5, digits: 1, prefix: '$', suffix: 'B', note: '44–46억 달러 중간값 · Q3 상향', cls: 'c-bloom' },
    { label: `Bloom 연매출 (${beY.x})`, value: beY.y / 1000, digits: 2, prefix: '$', suffix: 'B', note: '+37% · 총 백로그 약 $20B', cls: 'c-bloom' },
    { label: `FuelCell 연매출 (${fc.x})`, value: fc.y, digits: 1, prefix: '$', suffix: 'M', note: '+41% · 10월 결산', cls: 'c-fcel' },
    { label: 'FuelCell 데이터센터 파이프라인', value: 10, suffix: ' GW', note: 'FY26 3분기 기준 · 백로그 $3.6B', cls: 'c-fcel' },
    { label: '미국 DC 전력 (2023)', value: 176, suffix: ' TWh', note: '전체의 4.4% → 2028 최대 580 TWh · LBNL', cls: 'c-dc' },
    { label: `계통연계 대기 (${queue.x} 말)`, value: queue.y, suffix: ' GW', note: `신청→운전 중위 ${wait.y}개월 · LBNL` },
    { label: '데이터센터 연료전지 (본 DB)', value: dcPipeline, suffix: ' MW', note: '계약·발표 공개 용량 합계(옵션 포함)', est: true },
  ];
}

interface Company {
  key: 'bloom' | 'fcel';
  name: string;
  ticker: string;
  rows: [string, string][];
}

const COMPANIES: Company[] = [
  {
    key: 'bloom',
    name: 'Bloom Energy',
    ticker: 'NYSE: BE · S&P 500',
    rows: [
      ['기술', '고체산화물 연료전지(SOFC) Energy Server · 전해조'],
      ['본사 / 공장', 'San Jose, CA / Fremont, CA · Newark, DE'],
      ['생산능력', '연 1 GW → 2 GW (2026년 말), 부지 최대 ~5 GW'],
      ['최근 분기', 'Q3 2026 매출 $1,235.8M (+138%) · GAAP 매출총이익률 33.8%'],
      ['2026 가이던스', '$4.4–4.6B (연중 3회 상향)'],
      ['백로그', '총 ~$20B · 제품 ~$6B (2025년 말)'],
      ['주요 고객', 'Oracle(최대 2.8 GW) · AEP(최대 1 GW) · NTT DATA(900 MW) · Equinix(100 MW+) · CoreWeave'],
      ['자금', 'Brookfield 최대 $5B 배치 파트너십'],
    ],
  },
  {
    key: 'fcel',
    name: 'FuelCell Energy',
    ticker: 'NASDAQ: FCEL',
    rows: [
      ['기술', '용융탄산염(MCFC) 12.5 MW 블록 · 트라이젠(전력·수소·물) · SOFC/SOEC 개발'],
      ['본사 / 공장', 'Danbury, CT / Torrington, CT · Calgary, AB'],
      ['생산능력', 'Torrington 연 500 MW로 증설 (2028년 6월 목표, $200–275M)'],
      ['최근 분기', 'Q3 FY2026 매출 $33.0M (−29%) · 순손실 $45.3M'],
      ['FY2025', '매출 $158.2M (+41%) · 조정 EBITDA −$74.4M'],
      ['백로그 / 현금', '약정·수주 $3.6B · 현금성 자산 $737.3M (FY26 3분기)'],
      ['데이터센터', 'Fit Energy 최대 380 MW · 텍사스 75 MW 용량 예약 · 애팔래치아 360 MW 파트너십'],
      ['파이프라인', '약 10 GW (FY2026)'],
    ],
  },
];

function renderCompanies() {
  document.getElementById('companies')!.innerHTML = COMPANIES.map(
    (c) => `<article class="company card spot reveal company--${c.key}">
      <header><h3 class="c-${c.key}">${c.name}</h3><span class="badge badge--${c.key}">${c.ticker}</span></header>
      <dl>${c.rows.map(([k, v]) => `<dt>${k}</dt><dd>${escapeHtml(v)}</dd>`).join('')}</dl>
    </article>`,
  ).join('');
}

function renderKpis() {
  const host = document.getElementById('kpis')!;
  const list = kpis();
  host.innerHTML = list
    .map(
      (k, i) => `<div class="card spot kpi reveal">
        <small>${escapeHtml(k.label)}${k.est ? ' <span class="badge badge--est">추정</span>' : ''}</small>
        <b class="${k.cls ?? ''}">${k.prefix ?? ''}<span data-kpi="${i}">0</span>${k.suffix}</b>
        <span>${escapeHtml(k.note)}</span></div>`,
    )
    .join('');
  const els = host.querySelectorAll<HTMLElement>('[data-kpi]');
  const finalText = (k: Kpi) => fmtNum(k.value, k.digits ?? 0);
  if (prefersReducedMotion()) {
    els.forEach((el, i) => (el.textContent = finalText(list[i])));
    return;
  }
  ScrollTrigger.create({
    trigger: host,
    start: 'top 85%',
    once: true,
    onEnter: () =>
      els.forEach((el, i) => {
        const k = list[i];
        const o = { v: 0 };
        gsap.to(o, {
          v: k.value,
          duration: 1.6,
          ease: 'expo.out',
          delay: i * 0.06,
          onUpdate: () => (el.textContent = fmtNum(o.v, k.digits ?? 0)),
          onComplete: () => (el.textContent = finalText(k)),
        });
      }),
  });
}

const CHARTS: Record<string, () => EChartsOption> = {
  'be-q': () => {
    const p = series('be-revenue-quarterly').points;
    return {
      grid: { left: 44, right: 12, top: 24, bottom: 28 },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `$${v}M` },
      xAxis: { type: 'category', data: p.map((d) => d.x) },
      yAxis: { type: 'value' },
      series: [
        {
          type: 'bar',
          data: p.map((d) => d.y),
          barWidth: '55%',
          itemStyle: { color: gradient('#34f5c5', 'rgba(52,245,197,0.06)'), borderRadius: [6, 6, 0, 0] },
          label: { show: true, position: 'top', color: '#e8eaee', fontSize: 11, fontFamily: 'JetBrains Mono' },
        },
      ],
    };
  },
  rev: () => {
    const be = series('be-revenue-annual').points;
    const fcMap = new Map(series('fc-revenue-annual').points.map((p) => ['20' + p.x.slice(2), p.y]));
    const years = be.map((p) => p.x.replace('G', ''));
    const fc = years.map((y) => ({ y: fcMap.get(y) ?? null }));
    return {
      grid: { left: 50, right: 12, top: 36, bottom: 28 },
      legend: { top: 0, data: ['Bloom (CY)', 'FuelCell (FY)'] },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `$${v}M` },
      xAxis: { type: 'category', data: be.map((d) => (d.x.endsWith('G') ? `${d.x.slice(0, 4)}(G)` : d.x)) },
      yAxis: { type: 'log', min: 30 },
      series: [
        {
          name: 'Bloom (CY)',
          type: 'line',
          data: be.map((d, i) => (i === be.length - 1 ? { value: d.y, itemStyle: { borderType: 'dashed', color: '#000', borderColor: '#34f5c5', borderWidth: 2 } } : d.y)),
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3 },
          areaStyle: { color: gradient('rgba(52,245,197,0.25)', 'rgba(52,245,197,0)') },
          label: { show: true, position: 'top', color: '#e8eaee', fontSize: 10, fontFamily: 'JetBrains Mono', formatter: (p: { value: number }) => (p.value >= 1000 ? `${(p.value / 1000).toFixed(1)}B` : `${p.value}`) },
        },
        {
          name: 'FuelCell (FY)',
          type: 'line',
          connectNulls: false,
          data: fc.map((d) => d.y),
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3 },
          areaStyle: { color: gradient('rgba(255,159,67,0.25)', 'rgba(255,159,67,0)') },
        },
      ],
    };
  },
  markets: () => {
    const list = markets.filter((m) => m.cbre).sort((a, b) => a.cbre!.h1_2026 - b.cbre!.h1_2026);
    return {
      grid: { left: 130, right: 56, top: 30, bottom: 24 },
      legend: { top: 0, data: ['H2 2025', 'H1 2026'] },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: unknown) => `${fmtNum(Number(v), 1)} MW` },
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: list.map((m) => m.name) },
      series: [
        { name: 'H2 2025', type: 'bar', data: list.map((m) => m.cbre!.h2_2025), itemStyle: { color: 'rgba(140,190,255,0.35)', borderRadius: [0, 4, 4, 0] }, barGap: '10%' },
        {
          name: 'H1 2026',
          type: 'bar',
          data: list.map((m) => m.cbre!.h1_2026),
          itemStyle: { color: '#8cbeff', borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: '#e8eaee', fontSize: 10, fontFamily: 'JetBrains Mono', formatter: (p: { value: number }) => fmtNum(Math.round(p.value)) },
        },
      ],
    };
  },
  energy: () => {
    const hh = series('henry-hub').points;
    const ip = series('industrial-price').points;
    return {
      grid: { left: 44, right: 50, top: 36, bottom: 28 },
      legend: { top: 0, data: ['Henry Hub $/MMBtu', '산업용 ¢/kWh'] },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: hh.map((d) => d.x) },
      yAxis: [{ type: 'value' }, { type: 'value', min: 5, splitLine: { show: false } }],
      series: [
        {
          name: 'Henry Hub $/MMBtu',
          type: 'bar',
          data: hh.map((d) => d.y),
          barWidth: '45%',
          itemStyle: { color: gradient('#ff9f43', 'rgba(255,159,67,0.08)'), borderRadius: [6, 6, 0, 0] },
        },
        {
          name: '산업용 ¢/kWh',
          type: 'line',
          yAxisIndex: 1,
          data: ip.map((d) => d.y),
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3, color: '#8cbeff' },
          itemStyle: { color: '#8cbeff' },
        },
      ],
    };
  },
  tech: () => ({
    legend: { bottom: 0, itemWidth: 12, itemHeight: 8, itemGap: 10, textStyle: { fontSize: 11 } },
    tooltip: {},
    radar: {
      radius: '56%',
      center: ['50%', '42%'],
      indicator: [
        { name: '효율', max: 5 },
        { name: '배치 속도', max: 5 },
        { name: '현장 배출', max: 5 },
        { name: '모듈성', max: 5 },
        { name: '연료 유연성', max: 5 },
      ],
      axisName: { color: '#9aa1ad' },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
      splitArea: { areaStyle: { color: ['rgba(255,255,255,0.01)', 'rgba(255,255,255,0.03)'] } },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
    },
    series: [
      {
        type: 'radar',
        symbolSize: 4,
        data: tech.map((t, i) => ({
          name: t.name,
          value: [t.scores.efficiency, t.scores.speed, t.scores.localEmissions, t.scores.modularity, t.scores.fuelFlex],
          lineStyle: { width: i < 2 ? 2.5 : 1.2 },
          areaStyle: { opacity: i < 2 ? 0.18 : 0.03 },
        })),
      },
    ],
    color: ['#34f5c5', '#ff9f43', '#c792ea', '#ffd166', '#8cbeff'],
  }),
};

function renderTechTable() {
  const host = document.getElementById('tech-table')!;
  host.innerHTML = `<table><thead><tr><th>기술</th><th>효율</th><th>배치</th><th>연료</th></tr></thead><tbody>${tech
    .map(
      (t) =>
        `<tr><td><b>${escapeHtml(t.name)}</b><br><small style="color:var(--text-faint)">${escapeHtml(t.note)}</small></td><td>${escapeHtml(t.efficiency)}</td><td>${escapeHtml(t.deploy)}</td><td>${escapeHtml(t.fuel)}</td></tr>`,
    )
    .join('')}</tbody></table>`;
}

export function initIndicators() {
  renderKpis();
  renderCompanies();
  renderTechTable();
  document.querySelectorAll<HTMLElement>('#indicators [data-chart]').forEach((el) => {
    const build = CHARTS[el.dataset.chart!];
    // Init each chart when it scrolls into view so the entry animation is visible.
    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () => makeChart(el).setOption({ ...animation(), ...build() }),
    });
  });
}
