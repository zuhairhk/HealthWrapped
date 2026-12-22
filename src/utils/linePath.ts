export interface XY { x: number; y: number }

const f = (n: number) => n.toFixed(2);

// Splits at missing values, so the line breaks instead of dropping to zero
export function splitRuns(points: (XY | null)[]): XY[][] {
  const runs: XY[][] = [];
  let run: XY[] = [];
  points.forEach(p => {
    if (p) { run.push(p); return; }
    if (run.length > 0) runs.push(run);
    run = [];
  });
  if (run.length > 0) runs.push(run);
  return runs;
}

// Monotone cubic curve (Fritsch-Carlson): smooth, but never overshoots the
// data, so a curve can't show a value higher than any real one.
export function smoothPath(pts: XY[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${f(pts[0].x)},${f(pts[0].y)}`;
  const n = pts.length;
  const slopes = Array.from({ length: n - 1 }, (_, i) =>
    (pts[i + 1].y - pts[i].y) / (pts[i + 1].x - pts[i].x || 1));
  const tangents = pts.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === n - 1) return slopes[n - 2];
    return slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  });
  slopes.forEach((slope, i) => {
    if (slope === 0) { tangents[i] = 0; tangents[i + 1] = 0; return; }
    const a = tangents[i] / slope;
    const b = tangents[i + 1] / slope;
    const h = Math.hypot(a, b);
    if (h > 3) {
      tangents[i] = (3 / h) * a * slope;
      tangents[i + 1] = (3 / h) * b * slope;
    }
  });
  let d = `M${f(pts[0].x)},${f(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (pts[i + 1].x - pts[i].x) / 3;
    d += ` C${f(pts[i].x + dx)},${f(pts[i].y + tangents[i] * dx)} ${f(pts[i + 1].x - dx)},${f(pts[i + 1].y - tangents[i + 1] * dx)} ${f(pts[i + 1].x)},${f(pts[i + 1].y)}`;
  }
  return d;
}
