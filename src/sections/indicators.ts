import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { factories, markets, series, sites, tech } from '../data';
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
  const be = series('be-revenue-annual').points.at(-1)!;
  const fc = series('fc-revenue-annual').points.at(-1)!;
  const dcPipeline = sites.filter((s) => s.segment === 'datacenter').reduce((s, x) => s + (x.mw ?? 0), 0);
  const cap = factories.find((f) => f.id === 'be-newark')?.capacityMwYr ?? 0;
  return [
    { label: '미국 DC 전력 소비 (2023)', value: 176, suffix: ' TWh', note: '전체 전력의 4.4% · LBNL', cls: 'c-dc' },
    { label: '2028 전망 상한', value: 580, suffix: ' TWh', note: '저 시나리오 325 TWh · LBNL', cls: 'c-dc' },
    { label: '계통연계 대기 (2023 말)', value: 2600, suffix: ' GW', note: '발전+저장 · LBNL Queued Up' },
    { label: `Bloom 매출 (${be.x})`, value: be.y / 1000, digits: 2, prefix: '$', suffix: 'B', note: '10-K', cls: 'c-bloom' },
    { label: 'Bloom 생산능력 목표', value: cap / 1000, digits: 0, suffix: ' GW/yr', note: '2026년 말 목표', cls: 'c-bloom', est: true },
    { label: `FuelCell 매출 (${fc.x})`, value: fc.y, prefix: '$', suffix: 'M', note: '10월 결산 · 10-K', cls: 'c-fcel' },
    { label: '데이터센터 연료전지 (본 DB)', value: dcPipeline, suffix: ' MW', note: '공개 용량 합계, 발표 포함', est: true },
  ];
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
    const fc = series('fc-revenue-annual').points;
    return {
      grid: { left: 50, right: 12, top: 36, bottom: 28 },
      legend: { top: 0, data: ['Bloom (CY)', 'FuelCell (FY)'] },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `$${v}M` },
      xAxis: { type: 'category', data: be.map((d) => d.x) },
      yAxis: { type: 'log', min: 30 },
      series: [
        {
          name: 'Bloom (CY)',
          type: 'line',
          data: be.map((d) => d.y),
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3 },
          areaStyle: { color: gradient('rgba(52,245,197,0.25)', 'rgba(52,245,197,0)') },
        },
        {
          name: 'FuelCell (FY)',
          type: 'line',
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
    const top = [...markets].sort((a, b) => b.mw['2030'] - a.mw['2030']).slice(0, 10).reverse();
    return {
      grid: { left: 130, right: 20, top: 30, bottom: 24 },
      legend: { top: 0, data: ['2025', '2030'] },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: unknown) => `${fmtNum(Number(v))} MW` },
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: top.map((m) => m.name) },
      series: [
        { name: '2025', type: 'bar', data: top.map((m) => m.mw['2025']), itemStyle: { color: '#8cbeff', borderRadius: [0, 4, 4, 0] }, barGap: '10%' },
        { name: '2030', type: 'bar', data: top.map((m) => m.mw['2030']), itemStyle: { color: 'rgba(140,190,255,0.3)', borderColor: '#8cbeff', borderType: 'dashed', borderRadius: [0, 4, 4, 0] } },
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
