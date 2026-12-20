/**
 * Monotone Cubic Hermite Spline (Fritsch-Carlson) utilities for smooth,
 * zero-overshoot SVG chart paths. Guarantees curves never dip below zero
 * or overshoot local extrema on bursty telemetry series.
 */

export interface Point {
  x: number;
  y: number;
}

export function buildBezierPath(points: Point[]): string {
  const n = points.length;
  if (n < 2) return "";
  if (n === 2) {
    const p0 = points[0]!;
    const p1 = points[1]!;
    return `M ${p0.x.toFixed(2)},${p0.y.toFixed(2)} L ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
  }

  // 1. Compute segment widths and secant slopes
  const dx: number[] = new Array(n - 1);
  const dy: number[] = new Array(n - 1);
  const m: number[] = new Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    dx[i] = p1.x - p0.x;
    dy[i] = p1.y - p0.y;
    m[i] = dx[i]! !== 0 ? dy[i]! / dx[i]! : 0;
  }

  // 2. Initial tangent estimates at each point
  const t: number[] = new Array(n).fill(0);
  t[0] = m[0]!;
  t[n - 1] = m[n - 2]!;
  for (let i = 1; i < n - 1; i++) {
    const mPrev = m[i - 1]!;
    const mNext = m[i]!;
    // Flat or local extremum -> zero tangent prevents overshoot
    if (mPrev * mNext <= 0) {
      t[i] = 0;
    } else {
      t[i] = (mPrev + mNext) / 2;
    }
  }

  // 3. Fritsch-Carlson monotonicity limiter
  for (let i = 0; i < n - 1; i++) {
    const slope = m[i]!;
    if (slope === 0) {
      t[i] = 0;
      t[i + 1] = 0;
    } else {
      const a = t[i]! / slope;
      const b = t[i + 1]! / slope;
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        t[i] = tau * a * slope;
        t[i + 1] = tau * b * slope;
      }
    }
  }

  // 4. Emit cubic Bezier segments with control points clamped to segment Y bounds
  let d = `M ${points[0]!.x.toFixed(2)},${points[0]!.y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const segDx = dx[i]!;
    const minY = Math.min(p0.y, p1.y);
    const maxY = Math.max(p0.y, p1.y);

    const cp1x = p0.x + segDx / 3;
    const cp1y = Math.min(maxY, Math.max(minY, p0.y + (t[i]! * segDx) / 3));
    const cp2x = p1.x - segDx / 3;
    const cp2y = Math.min(maxY, Math.max(minY, p1.y - (t[i + 1]! * segDx) / 3));

    d += ` C ${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
  }

  return d;
}

export function buildBezierAreaPath(points: Point[], height: number): string {
  if (points.length < 2) return "";
  const bezier = buildBezierPath(points);
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return "";
  return `${bezier} L ${last.x.toFixed(2)},${height} L ${first.x.toFixed(2)},${height} Z`;
}
