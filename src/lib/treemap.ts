/**
 * Squarified treemap layout (Bruls, Huizing & van Wijk). Lays out values, largest first,
 * into a rectangle so each tile's area is proportional to its value and tiles stay close to
 * square (easy to compare and to click).
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Tile<T> extends Rect {
  item: T;
}

/** Worst aspect ratio of a row of areas laid along a side of length `side`. */
function worst(areas: number[], side: number): number {
  const sum = areas.reduce((a, b) => a + b, 0);
  const max = Math.max(...areas);
  const min = Math.min(...areas);
  const s2 = side * side;
  return Math.max((s2 * max) / (sum * sum), (sum * sum) / (s2 * min));
}

export function squarify<T>(items: T[], value: (item: T) => number, bounds: Rect): Tile<T>[] {
  const entries = items
    .map((item) => ({ item, v: Math.max(0, value(item)) }))
    .filter((e) => e.v > 0)
    .sort((a, b) => b.v - a.v);
  const total = entries.reduce((s, e) => s + e.v, 0);
  if (total === 0 || bounds.w <= 0 || bounds.h <= 0) return [];

  const scale = (bounds.w * bounds.h) / total;
  const queue = entries.map((e) => ({ item: e.item, area: e.v * scale }));
  const tiles: Tile<T>[] = [];
  let rect = { ...bounds };

  while (queue.length > 0) {
    const side = Math.min(rect.w, rect.h);
    const row = [queue.shift()!];
    while (queue.length > 0) {
      const areas = row.map((r) => r.area);
      const next = queue[0]!;
      if (worst([...areas, next.area], side) > worst(areas, side)) break;
      row.push(queue.shift()!);
    }

    const rowArea = row.reduce((s, r) => s + r.area, 0);
    if (rect.w >= rect.h) {
      // Lay the row as a column on the left.
      const colW = rowArea / rect.h;
      let y = rect.y;
      for (const r of row) {
        const h = r.area / colW;
        tiles.push({ item: r.item, x: rect.x, y, w: colW, h });
        y += h;
      }
      rect = { x: rect.x + colW, y: rect.y, w: rect.w - colW, h: rect.h };
    } else {
      // Lay the row along the top.
      const rowH = rowArea / rect.w;
      let x = rect.x;
      for (const r of row) {
        const w = r.area / rowH;
        tiles.push({ item: r.item, x, y: rect.y, w, h: rowH });
        x += w;
      }
      rect = { x: rect.x, y: rect.y + rowH, w: rect.w, h: rect.h - rowH };
    }
  }
  return tiles;
}
