interface Props {
  values: number[];
  width?: number;
  height?: number;
}

/** Minimal line chart. Drawn by hand because a chart library is too heavy for one 60-point line. */
export function Sparkline({ values, width = 240, height = 48 }: Props) {
  if (values.length < 2) return <svg width={width} height={height} aria-hidden="true" />;

  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1; // flat line when every value is equal
  const stepX = width / (values.length - 1);
  const points = values
    .map((value, index) => `${(index * stepX).toFixed(1)},${(height - ((value - min) / range) * (height - 4) - 2).toFixed(1)}`)
    .join(" ");

  return (
    <svg width={width} height={height} role="img" aria-label="Trend">
      <polyline points={points} fill="none" stroke="var(--mantine-color-epitechBlue-5)" strokeWidth="1.5" />
    </svg>
  );
}
