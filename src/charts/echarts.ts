import * as echarts from 'echarts/core';
import { BarChart, LineChart, RadarChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  RadarComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { prefersReducedMotion } from '../lib/format';

echarts.use([
  BarChart,
  LineChart,
  RadarChart,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  RadarComponent,
  TitleComponent,
  TooltipComponent,
  CanvasRenderer,
]);

const AXIS = 'rgba(255,255,255,0.10)';
const LABEL = '#9aa1ad';

echarts.registerTheme('atlas', {
  backgroundColor: 'transparent',
  textStyle: { fontFamily: 'Inter, Pretendard, system-ui, sans-serif', color: LABEL },
  color: ['#34f5c5', '#ff9f43', '#8cbeff', '#ffd166', '#c792ea'],
  categoryAxis: {
    axisLine: { lineStyle: { color: AXIS } },
    axisTick: { show: false },
    axisLabel: { color: LABEL },
    splitLine: { show: false },
  },
  valueAxis: {
    axisLine: { show: false },
    axisLabel: { color: LABEL },
    splitLine: { lineStyle: { color: AXIS, type: 'dashed' } },
  },
  legend: { textStyle: { color: LABEL } },
  tooltip: {
    backgroundColor: 'rgba(10,12,16,0.94)',
    borderColor: 'rgba(255,255,255,0.16)',
    textStyle: { color: '#e8eaee', fontSize: 12 },
  },
});

export type EChartsOption = echarts.EChartsCoreOption;

export function makeChart(el: HTMLElement) {
  const chart = echarts.init(el, 'atlas', { renderer: 'canvas' });
  new ResizeObserver(() => chart.resize()).observe(el);
  return chart;
}

export const animation = () => ({
  animation: !prefersReducedMotion(),
  animationDuration: 900,
  animationEasing: 'cubicOut' as const,
  animationDurationUpdate: 700,
});

export const gradient = (top: string, bottom: string) =>
  new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: top },
    { offset: 1, color: bottom },
  ]);

export { echarts };
