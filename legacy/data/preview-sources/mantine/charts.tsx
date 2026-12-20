import { useState, type ReactNode } from "react";
import { Group, SegmentedControl, Stack, Text } from "@mantine/core";
import {
  AreaChart, BarChart, BarsList, BubbleChart, BulletChart, CandlestickChart, CompositeChart,
  DonutChart, FunnelChart, GaugeChart, Heatmap, LineChart, MatrixChart, PieChart, RadarChart,
  RadialBarChart, SankeyChart, ScatterChart, Sparkline, SunburstChart, Treemap, WaffleChart,
} from "@mantine/charts";
import { mount } from "./frame";
import "@mantine/charts/styles.css";

const weeks = ["W1", "W2", "W3", "W4", "W5"];
const season = { Mar: [24, 39, 34, 55, 49], Apr: [35, 30, 58, 47, 65] };
type Period = keyof typeof season;
const palette = ["indigo.6", "teal.5", "grape.5"];
const series = [{name: "Orders", color: palette[0]}, {name: "Returns", color: palette[1]}];
const cartesian = {h: 132, dataKey: "Week", tickLine: "none" as const, yAxisProps: {width: 26}};
const titles: Record<string, string> = {
  "area-chart": "Orders · weekly volume", "bar-chart": "Orders · weekly volume", "bars-list": "Busiest collections",
  "bubble-chart": "Sessions · visitors and time", "bullet-chart": "Dispatch target", "candlestick-chart": "Weekly opening and closing",
  "composite-chart": "Orders and returns", "donut-chart": "Channel mix", "funnel-chart": "Checkout funnel",
  "gauge-chart": "Capacity used", heatmap: "Activity · daily volume", "line-chart": "Orders and returns",
  "matrix-chart": "Team review volume", "pie-chart": "Channel mix", "radar-chart": "Service scorecard",
  "radial-bar-chart": "Collection progress", "sankey-chart": "Referral to checkout", "scatter-chart": "Sessions · visitors and time",
  sparkline: "Orders in five weeks", "sunburst-chart": "Channel mix · hierarchy", treemap: "Collections · orders",
  "waffle-chart": "Channel mix · out of 25",
};

function ChartsFixture({id}: {id: string}) {
  const [period, setPeriod] = useState<Period>("Mar");
  const counts = season[period];
  const data = counts.map((Orders, i) => ({Week: weeks[i], Orders, Returns: Math.round(Orders * .24) + i}));
  const shares = [{name: "Direct", value: counts[4], color: palette[0]}, {name: "Referral", value: counts[2], color: palette[1]}, {name: "Social", value: counts[0], color: palette[2]}];
  const tree = [{name: "Online", color: palette[0], children: shares.slice(0, 2)}, shares[2]];
  const points = counts.map((Minutes, i) => ({Visitors: 8 + i * 6, Minutes, Orders: 16 + i * 8}));
  let chart: ReactNode;
  switch (id) {
    case 'area-chart': chart = <AreaChart {...cartesian} data={data} series={series.slice(0, 1)} fillOpacity={.32} />; break;
    case 'bar-chart': chart = <BarChart {...cartesian} data={data} series={series} barProps={{radius: 3}} />; break;
    case 'bars-list': chart = <BarsList data={shares} barsLabel="Channel" valueLabel="Orders" barHeight={22} />; break;
    case 'bubble-chart': chart = <BubbleChart h={132} data={points} dataKey={{x: "Visitors", y: "Minutes", z: "Orders"}} range={[70, 250]} color={palette[0]} />; break;
    case 'bullet-chart': chart = <BulletChart w="100%" value={counts[4]} target={62} barColor={palette[0]} withTooltip
      ranges={[{value: 30, color: "indigo.1"}, {value: 60, color: "indigo.2"}, {value: 85, color: "indigo.3"}]} />; break;
    case 'candlestick-chart': chart = <CandlestickChart {...cartesian} data={data.map(({Week, Orders}, i) => ({
      Week, open: Orders - 4 + i * 2, close: Orders, high: Orders + 10, low: Orders - 8,
    }))} maxCandleWidth={18} />; break;
    case 'composite-chart': chart = <CompositeChart {...cartesian} data={data} series={[
      {...series[0], type: "bar"}, {...series[1], type: "line"},
    ]} />; break;
    case 'donut-chart': chart = <DonutChart data={shares} size={116} thickness={17} withTooltip
      chartLabel={String(shares.reduce((sum, point) => sum + point.value, 0))} />; break;
    case 'funnel-chart': chart = <FunnelChart data={[
      {name: "Visited", value: counts[4] + 57, color: palette[0]}, {name: "Bag", value: counts[4] + 19, color: palette[1]}, {name: "Paid", value: counts[2], color: palette[2]},
    ]} size={123} withTooltip withLabels />; break;
    case 'gauge-chart': chart = <GaugeChart value={counts[4]} max={85} target={62} size={140} thickness={10}
      sections={[{value: 35, color: "teal.4"}, {value: 65, color: palette[0]}, {value: 85, color: "orange.5"}]} aria-label={`Capacity used: ${counts[4]} out of 85`} />; break;
    case 'heatmap': {
      const month = period === "Mar" ? "03" : "04";
      const day = (d: number) => `2027-${month}-${String(d).padStart(2, "0")}`;
      const daily = Object.fromEntries(Array.from({length: 28}, (_, i) => [day(i + 1), (counts[i % 5] + i * 7) % 23]));
      chart = <Heatmap data={daily} startDate={day(1)} endDate={day(28)} rectSize={12} gap={3}
        withWeekdayLabels withLegend withTooltip legendLabels={["Low", "High"]}
        getTooltipLabel={({value}) => `${value ?? 0} sessions`} />; break;
    }
    case 'line-chart': chart = <LineChart {...cartesian} data={data} series={series} withDots />; break;
    case 'matrix-chart': chart = <MatrixChart data={["Design", "Ops", "Support"].flatMap((team, i) => counts.slice(0, 4).map((n, j) => ({x: weeks[j], y: team, value: (n + i * 3) % 23})))}
      cellSize={23} yLabelsWidth={52} withTooltip withLegend getTooltipLabel={({x, y, value}) => `${y}, ${x}: ${value} reviews`} />; break;
    case 'pie-chart': chart = <PieChart data={shares} size={116} withTooltip />; break;
    case 'radar-chart': chart = <RadarChart w="100%" h={132} data={counts.map((Score, i) => ({Area: ["Speed", "Clarity", "Ease", "Price", "Reach"][i], Score}))}
      dataKey="Area" series={[{name: "Score", color: palette[0]}]} withTooltip />; break;
    case 'radial-bar-chart': chart = <RadialBarChart w="100%" h={132} data={shares.map(point => ({...point, fill: `var(--mantine-color-${point.color.replace(".", "-")})`}))} dataKey="value" withTooltip
      radialBarProps={{background: true}} />; break;
    case 'sankey-chart': chart = <SankeyChart w="100%" height={125} nodePadding={10} nodeWidth={12} data={{
      nodes: [...shares.slice(0, 2).map(({name, color}) => ({name, color})), {name: "Order", color: palette[2]}, {name: "Browse", color: "gray.5"}],
      links: [{source: 0, target: 2, value: counts[4]}, {source: 0, target: 3, value: counts[0]},
        {source: 1, target: 2, value: counts[2]}, {source: 1, target: 3, value: 15}],
    }} />; break;
    case 'scatter-chart': chart = <ScatterChart h={132} data={[{name: "Studio visits", color: palette[0], data: points}]}
      dataKey={{x: "Visitors", y: "Minutes"}} yAxisProps={{width: 26}} />; break;
    case 'sparkline': chart = <Stack gap={4}><Text fw={650} size="xl">{counts.reduce((sum, n) => sum + n, 0)} orders</Text>
      <Sparkline h={80} data={counts} color={palette[0]} withGradient /></Stack>; break;
    case 'sunburst-chart': chart = <SunburstChart data={tree} size={126} innerRadius={21} withTooltip />; break;
    case 'treemap': chart = <Treemap w="100%" height={125} data={shares} withTooltip />; break;
    case 'waffle-chart': chart = <WaffleChart data={shares.map(({name, color}, i) => ({name, color, value: i === 0 ? (period === "Mar" ? 11 : 15) : i === 1 ? (period === "Mar" ? 9 : 7) : (period === "Mar" ? 5 : 3)}))}
      total={25} rows={5} columns={5} size={105} withTooltip />; break;
    default: return null;
  }

  return <Stack gap={8}>
    <Group justify="space-between" gap={4} wrap="nowrap">
      <Text size="xs" fw={650} truncate title={titles[id]}>{titles[id]}</Text>
      <SegmentedControl data={["Mar", "Apr"]} size="xs" value={period}
        onChange={(value) => setPeriod(value === "Apr" ? "Apr" : "Mar")} aria-label="Month to display" />
    </Group>
    <div className="mantine-chart-view" aria-label={`${titles[id]} · ${period}`}>{chart}</div>
  </Stack>;
}

export const start = (id: string) => mount(id, ChartsFixture, "charts");
