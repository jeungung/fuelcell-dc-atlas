import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { factories, series, sites, sourceById } from '../data';
import { animation, gradient, makeChart, type EChartsOption } from '../charts/echarts';

const short = (name: string) => {
  const n = name.replace(/\s*\(.+?\)/, '').replace(/\s*—.*/, '');
  return n.length > 20 ? n.slice(0, 19) + '…' : n;
};
const pts = (id: string) => series(id).points;
const cite = (...ids: string[]) =>
  '출처: ' + ids.map((id) => sourceById.get(series(id).sources[0])?.publisher ?? '').join(' · ');

const STEPS: { option: () => EChartsOption; caption: string }[] = [
  {
    caption: cite('dc-electricity') + ' — 2028년은 저/고 시나리오',
    option: () => {
      const p = pts('dc-electricity');
      return {
        grid: { left: 50, right: 20, top: 40, bottom: 40 },
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: p.map((d) => d.x) },
        yAxis: { type: 'value', name: 'TWh' },
        series: [
          {
            type: 'bar',
            data: p.map((d, i) => ({
              value: d.y,
              itemStyle: {
                color: i >= 3 ? gradient('rgba(140,190,255,0.55)', 'rgba(140,190,255,0.05)') : gradient('#8cbeff', 'rgba(140,190,255,0.15)'),
                borderRadius: [6, 6, 0, 0],
                borderColor: i >= 3 ? '#8cbeff' : 'transparent',
                borderType: 'dashed',
              },
            })),
            barWidth: '46%',
            label: { show: true, position: 'top', color: '#e8eaee', fontFamily: 'JetBrains Mono' },
          },
        ],
      };
    },
  },
  {
    caption: cite('queue-total') + ' — Queued Up 각 연도 에디션(2022·2023 에디션 포함)',
    option: () => {
      const q = pts('queue-total');
      const d = pts('queue-duration');
      return {
        grid: [
          { left: 50, right: '52%', top: 50, bottom: 40 },
          { left: '58%', right: 20, top: 50, bottom: 40 },
        ],
        title: [
          { text: '대기 용량 (GW)', left: 50, top: 8, textStyle: { color: '#9aa1ad', fontSize: 12, fontWeight: 500 } },
          { text: '신청→운전 중위 (개월, 준공연도)', left: '58%', top: 8, textStyle: { color: '#9aa1ad', fontSize: 12, fontWeight: 500 } },
        ],
        tooltip: { trigger: 'axis' },
        xAxis: [
          { type: 'category', gridIndex: 0, data: q.map((x) => x.x) },
          { type: 'category', gridIndex: 1, data: d.map((x) => x.x) },
        ],
        yAxis: [
          { type: 'value', gridIndex: 0 },
          { type: 'value', gridIndex: 1 },
        ],
        series: [
          {
            type: 'bar',
            xAxisIndex: 0,
            yAxisIndex: 0,
            data: q.map((x) => x.y),
            itemStyle: { color: gradient('#ff5d73', 'rgba(255,93,115,0.1)'), borderRadius: [6, 6, 0, 0] },
            label: { show: true, position: 'top', color: '#e8eaee', fontFamily: 'JetBrains Mono' },
          },
          {
            type: 'line',
            xAxisIndex: 1,
            yAxisIndex: 1,
            data: d.map((x) => x.y),
            smooth: true,
            symbolSize: 10,
            lineStyle: { width: 3, color: '#ffd166' },
            itemStyle: { color: '#ffd166' },
            areaStyle: { color: gradient('rgba(255,209,102,0.35)', 'rgba(255,209,102,0)') },
            label: { show: true, position: 'top', color: '#e8eaee', fontFamily: 'JetBrains Mono', formatter: '{c}개월' },
          },
        ],
      };
    },
  },
  {
    caption: '출처: Bloom Energy 분기 실적 8-K (SEC EDGAR) — 2026년 3분기 $1,235.8M',
    option: () => {
      const p = pts('be-revenue-quarterly');
      return {
        grid: { left: 50, right: 20, top: 40, bottom: 40 },
        tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => `$${v}M` },
        xAxis: { type: 'category', data: p.map((d) => d.x) },
        yAxis: { type: 'value', name: '$M' },
        series: [
          {
            type: 'bar',
            data: p.map((d) => d.y),
            barWidth: '58%',
            itemStyle: { color: gradient('#34f5c5', 'rgba(52,245,197,0.08)'), borderRadius: [6, 6, 0, 0] },
            label: { show: true, position: 'top', color: '#e8eaee', fontSize: 10, fontFamily: 'JetBrains Mono', formatter: (q: { value: number }) => Math.round(q.value).toString() },
          },
        ],
      };
    },
  },
  {
    caption: 'FuelCell 프로젝트·계약 용량(MW, 로그) — 진한 막대 = 데이터센터. 출처: FuelCell 8-K·보도자료',
    option: () => {
      const fc = sites.filter((s) => s.company === 'fcel');
      const torr = factories.find((f) => f.id === 'fc-torrington');
      return {
        grid: { left: 10, right: 50, top: 40, bottom: 30, containLabel: true },
        title: {
          text: `Torrington → ${torr?.targetMwYr ?? '?'} MW/yr (${torr?.targetDate ?? ''})`,
          right: 10,
          top: 6,
          textStyle: { color: '#ff9f43', fontSize: 12, fontWeight: 500 },
        },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: unknown) => `${v} MW` },
        xAxis: { type: 'log', name: 'MW', min: 1 },
        yAxis: { type: 'category', data: fc.map((s) => short(s.name)), inverse: true },
        series: [
          {
            type: 'bar',
            data: fc.map((s) => ({
              value: s.mw ?? 0,
              itemStyle: {
                color: s.segment === 'datacenter' ? '#ff9f43' : 'rgba(255,159,67,0.35)',
                borderRadius: [0, 6, 6, 0],
              },
            })),
            label: { show: true, position: 'right', color: '#e8eaee', fontFamily: 'JetBrains Mono', formatter: '{c}' },
          },
        ],
      };
    },
  },
  {
    caption: cite('henry-hub', 'industrial-price') + ' — 전기요금은 EIA Electric Power Annual Table 2.4',
    option: () => {
      const hh = pts('henry-hub');
      const ip = pts('industrial-price');
      return {
        grid: { left: 50, right: 56, top: 50, bottom: 40 },
        legend: { top: 6, data: ['Henry Hub ($/MMBtu)', '산업용 전기 (¢/kWh)'] },
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: hh.map((d) => d.x) },
        yAxis: [
          { type: 'value', name: '$/MMBtu' },
          { type: 'value', name: '¢/kWh', min: 5, splitLine: { show: false } },
        ],
        series: [
          {
            name: 'Henry Hub ($/MMBtu)',
            type: 'line',
            data: hh.map((d) => d.y),
            smooth: true,
            symbolSize: 8,
            lineStyle: { width: 3, color: '#ff9f43' },
            itemStyle: { color: '#ff9f43' },
            areaStyle: { color: gradient('rgba(255,159,67,0.3)', 'rgba(255,159,67,0)') },
          },
          {
            name: '산업용 전기 (¢/kWh)',
            type: 'line',
            yAxisIndex: 1,
            data: ip.map((d) => d.y),
            smooth: true,
            symbolSize: 8,
            lineStyle: { width: 3, color: '#8cbeff' },
            itemStyle: { color: '#8cbeff' },
          },
        ],
      };
    },
  },
];

export function initStory() {
  const el = document.getElementById('story-chart')!;
  const caption = document.getElementById('story-caption')!;
  const chart = makeChart(el);
  let current = -1;

  const show = (i: number) => {
    if (i === current) return;
    current = i;
    chart.setOption({ ...animation(), ...STEPS[i].option() }, { notMerge: true });
    caption.textContent = STEPS[i].caption;
    document.querySelectorAll('.step').forEach((s, k) => s.classList.toggle('is-active', k === i));
  };

  document.querySelectorAll<HTMLElement>('.step').forEach((step) => {
    const i = Number(step.dataset.step);
    ScrollTrigger.create({
      trigger: step,
      start: 'top 60%',
      end: 'bottom 40%',
      onToggle: (self) => self.isActive && show(i),
    });
  });
  show(0);
}
