export interface Point { x: number; y: number }
export interface MapLayout { points: Point[]; segments: string[]; gaps: Point[]; height: number; startRight: boolean; exitX: number }

/**
 * Places stops along a road that snakes through rows, alternating direction. X is a percentage and
 * Y is in pixels, so the road stretches with the page while tokens and text keep their size.
 * segments[i] leads to stop i. The last segment leaves the world, at the same X where the next one starts.
 */
export function mapLayout(count: number, perRow: number, entryX?: number): MapLayout {
  const head = 200, rowHeight = 190, edge = perRow > 3 ? 11 : 17;
  const rows = Math.ceil(count / perRow), startRight = (entryX ?? 0) > 50;
  const points: Point[] = [], gaps: Point[] = [], rowOf: number[] = [];
  let left = count, right = startRight;
  for (let r = 0; r < rows; r++) {
    const n = Math.ceil(left / (rows - r));
    left -= n;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1), along = edge + t * (100 - 2 * edge);
      points.push({ x: right ? 100 - along : along, y: head + r * rowHeight + (i % 2 ? 26 : 0) });
      rowOf.push(r);
      if (i > 0) gaps.push({ x: (points.at(-1)!.x + points.at(-2)!.x) / 2, y: head + r * rowHeight + 62 });
    }
    right = points.at(-1)!.x > 50;
  }
  const height = head + rows * rowHeight - 20, last = points.at(-1)!, start = points[0], from = entryX ?? start.x;
  const segments = points.map((p, i) => {
    if (!i && entryX === undefined) return `M${p.x} ${p.y}h0`;
    if (!i) return `M${from} 0C${from} ${p.y / 2} ${p.x} ${p.y / 2} ${p.x} ${p.y}`;
    const q = points[i - 1];
    if (rowOf[i] === rowOf[i - 1]) { const mid = (p.x + q.x) / 2; return `M${q.x} ${q.y}C${mid} ${q.y} ${mid} ${p.y} ${p.x} ${p.y}`; }
    const out = q.x > 50 ? 101 : -1;
    return `M${q.x} ${q.y}C${out} ${q.y} ${out} ${p.y} ${p.x} ${p.y}`;
  });
  segments.push(`M${last.x} ${last.y}L${last.x} ${height}`);
  return { points, segments, gaps, height, startRight, exitX: last.x };
}
