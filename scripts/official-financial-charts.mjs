const formatter = new Intl.NumberFormat("en-US");
const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dayFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const colors = ["var(--color-accent-ink)", "var(--color-success)"];

function escape(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function parseChart(script) {
  const [, type, id] =
    /new Chartist\.(PieChart|LineChart)\(\s*['"]#([\w-]+)['"]/.exec(script) ?? [];
  const labels = /\blabels:\s*\[([^\]]+)\]/.exec(script)?.[1];
  const values = /\bseries:\s*\[\s*\[?\s*([-0-9.,\s]+)\]/.exec(script)?.[1];
  let series;
  if (labels && values) {
    const names = JSON.parse(`[${labels.replace(/,\s*$/, "")}]`);
    const numbers = JSON.parse(`[${values.replace(/,\s*$/, "")}]`);
    if (names.length === numbers.length)
      series = [{ name: "Value", points: names.map((label, x) => ({ label, x, y: numbers[x] })) }];
  } else {
    series = [...script.matchAll(/(?:name:\s*"([^"]+)",\s*)?data:\s*\[([^\]]+)\]/g)].map(
      ([, name, data]) => ({
        name: name ?? "Value",
        points: [...data.matchAll(/new Date\("([^"]+)"\),\s*y:\s*(-?[\d.]+)/g)].map(
          ([, date, value]) => {
            const x = Date.parse(date);
            return { label: dayFormatter.format(x), x, y: Number(value) };
          },
        ),
      }),
    );
  }
  if (
    !id ||
    !series?.length ||
    !series.every(
      ({ points }) =>
        points.length &&
        points.every(
          ({ label, x, y }) =>
            typeof label === "string" && Number.isFinite(x) && Number.isFinite(y),
        ),
    )
  )
    throw new Error(`Could not parse upstream financial chart ${id ?? "(unknown)"}`);
  const format =
    type === "PieChart" || script.includes("currency: 'USD'") ? usdFormatter : formatter;
  return { id, type, series, format };
}

function dataTable(points, name, format, bars = false) {
  const total = points.reduce((sum, { y }) => sum + y, 0);
  const rows = points.map(({ label, y }) => {
    const bar =
      bars && total > 0
        ? `<td aria-hidden="true" class="official-chart-bar"><span style="width: ${(y / total) * 100}%"></span></td>`
        : "";
    return `<tr><th scope="row">${escape(label)}</th><td>${format.format(y)}</td>${bar}</tr>`;
  });
  return `<div class="official-table"><table aria-label="${escape(name).replaceAll('"', "&quot;")}"><tbody>${rows.join("")}</tbody></table></div>`;
}

function lineChart(series, format) {
  const points = series.flatMap((entry) => entry.points);
  const first = Math.min(...points.map(({ x }) => x));
  const last = Math.max(...points.map(({ x }) => x));
  const high = Math.max(1, ...points.map(({ y }) => y));
  const low = Math.min(0, ...points.map(({ y }) => y));
  const width = 640;
  const height = 180;
  const lines = series.map(({ points }, index) => {
    const coordinates = points.map(({ x, y }) => {
      const plotX = ((x - first) / (last - first || 1)) * width;
      const plotY = ((high - y) / (high - low)) * height;
      return `${plotX.toFixed(2)},${plotY.toFixed(2)}`;
    });
    return `<polyline points="${coordinates.join(" ")}" fill="none" stroke="${colors[index % colors.length]}" stroke-width="2" vector-effect="non-scaling-stroke" />`;
  });
  const legend =
    series.length > 1
      ? `<ul class="official-chart-legend">${series.map(({ name }, index) => `<li><span aria-hidden="true" style="background: ${colors[index % colors.length]}"></span>${escape(name)}</li>`).join("")}</ul>`
      : "";
  const tables = series.map(
    ({ points, name }) =>
      `${series.length > 1 ? `<h3>${escape(name)}</h3>` : ""}${dataTable(points, name, format)}`,
  );
  return `<figure class="official-chart">
    <div aria-hidden="true">
      <div class="official-chart-scale"><span>${format.format(high)}</span></div>
      <svg viewBox="-2 -2 ${width + 4} ${height + 4}" preserveAspectRatio="none">${lines.join("")}</svg>
      <div class="official-chart-scale"><span>${escape(points.find(({ x }) => x === first).label)}</span><span>${format.format(low)}</span><span>${escape(points.find(({ x }) => x === last).label)}</span></div>
    </div>
    ${legend}
    <details><summary>Chart data</summary>${tables.join("")}</details>
  </figure>`;
}

export function archiveFinancialCharts(scripts) {
  return scripts.map((script) => {
    const { id, type, series, format } = parseChart(script);
    const html =
      type === "PieChart"
        ? dataTable(series[0].points, "Chart data", format, true)
        : lineChart(series, format);
    return { id, html };
  });
}
