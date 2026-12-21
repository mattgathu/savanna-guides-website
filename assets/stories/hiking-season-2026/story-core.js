// Field Story: the 2026 hiking season. Pure logic for story.js and for the skyline build script, with no
// DOM access, so that Node can test it.

// One entry for each h3 in the Ghost post body, in order. id: a trip id in season-data.js.
export const TRIPS = [
  'mount-kenya-january', 'ngare-ndare', 'mukogodo', 'karura', 'lake-michaelson', 'point-lenana', 'elephant-hill',
  'gatamaiyu', 'kipipiri', 'suswa', 'satima', 'nzaui', 'likii-north', 'kilimambogo',
];

export const DAYS_IN_YEAR = 365;
export const MAX_ALTITUDE = 5200;

// Day of the year for a date string (YYYY-MM-DD): 1 for 1 January.
export function dayOfYear(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
}

// The first day of each month, as a day of the year.
export function monthStarts(year) {
  return Array.from({length: 12}, (_, m) => dayOfYear(`${year}-${String(m + 1).padStart(2, '0')}-01`));
}

// The distance walked up to and including each trip, from the rounded distance of each trip. The reader can
// add the figures in the article and get the same totals.
export function runningTotals(trips) {
  let total = 0;
  return trips.map((t) => ({id: t.id, km: t.km, total: (total += t.km)}));
}

// A small seeded random number generator, so that each drawing is the same on every visit.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (v) => Math.round(v * 100) / 100;

// A pencil line from (x0, y0) to (x1, y1): short pieces, each a little off the line. Returns SVG path data.
export function pencilLine(x0, y0, x1, y1, rand, {amp = 1, step = 16} = {}) {
  const pieces = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
  let d = `M${r2(x0)} ${r2(y0)}`;
  for (let i = 1; i <= pieces; i++) {
    const f = i / pieces;
    const off = i === pieces ? 0 : 1;
    d += `L${r2(x0 + (x1 - x0) * f + (rand() - 0.5) * 2 * amp * off)} ${r2(y0 + (y1 - y0) * f + (rand() - 0.5) * 2 * amp * off)}`;
  }
  return d;
}

// The place of each hiking day on a drawing of the year. width, base and top are in drawing units: base is
// the ground line (0 m) and top is MAX_ALTITUDE.
export function skylineColumns(days, {width, base, top}) {
  return days.map((day) => ({
    date: day.date,
    trip: day.trip,
    max: day.max,
    x: r2(((dayOfYear(day.date) - 0.5) / DAYS_IN_YEAR) * width),
    y: r2(base - (day.max / MAX_ALTITUDE) * (base - top)),
  }));
}

// One hiking day as a column of pencil strokes: a few upright lines that do not quite agree, and a short
// stroke across the top. Returns SVG path data.
export function pencilColumn(col, base, rand, {halfWidth = 2.2, strokes = 4} = {}) {
  let d = '';
  for (let i = 0; i < strokes; i++) {
    const dx = strokes === 1 ? 0 : -halfWidth + (2 * halfWidth * i) / (strokes - 1);
    const lift = rand() * 5;
    d += pencilLine(col.x + dx + (rand() - 0.5), base + rand() * 2, col.x + dx + (rand() - 0.5), col.y + lift, rand, {amp: 0.7, step: 22});
  }
  d += pencilLine(col.x - halfWidth - 1.5, col.y + 1, col.x + halfWidth + 1.5, col.y - 0.5, rand, {amp: 0.4, step: 4});
  return d;
}

export const formatKm = (km) => `${km} km`;

// A hand-drawn frame for a photograph. The drawing is 1000 units wide. The photograph is `pad` units inside
// each edge. Returns the height of the drawing and the SVG path data. style: one of FRAME_STYLES.
export const FRAME_STYLES = ['double', 'corners', 'scallop', 'wood'];
export const FRAME_PAD = 45;

function looseRect(x0, y0, x1, y1, rand, amp) {
  const j = () => (rand() - 0.5) * 2 * amp;
  const c = [[x0 + j(), y0 + j()], [x1 + j(), y0 + j()], [x1 + j(), y1 + j()], [x0 + j(), y1 + j()]];
  let d = '';
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = c[i];
    const [bx, by] = c[(i + 1) % 4];
    // Each side starts a little before its corner, as a line drawn by hand does.
    const k = 5 / Math.hypot(bx - ax, by - ay);
    d += pencilLine(ax - (bx - ax) * k, ay - (by - ay) * k, bx + (bx - ax) * k * rand(), by + (by - ay) * k * rand(), rand, {amp, step: 110});
  }
  return d;
}

export function sketchFrame(width, height, style, rand) {
  const W = 1000;
  const pad = FRAME_PAD;
  const H = r2(((W - 2 * pad) * height) / width + 2 * pad);
  const edge = 7;
  // The line round the photograph itself.
  let d = looseRect(pad, pad, W - pad, H - pad, rand, 2.5);
  if (style === 'scallop') {
    const side = (ax, ay, bx, by, nx, ny) => {
      const n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / 48));
      let s = '';
      for (let i = 1; i <= n; i++) {
        const mx = ax + ((bx - ax) * (i - 0.5)) / n;
        const my = ay + ((by - ay) * (i - 0.5)) / n;
        const bulge = 9 + rand() * 7;
        s += `Q${r2(mx + nx * bulge)} ${r2(my + ny * bulge)} ${r2(ax + ((bx - ax) * i) / n)} ${r2(ay + ((by - ay) * i) / n)}`;
      }
      return s;
    };
    const a = 16;
    d += `M${a} ${a}${side(a, a, W - a, a, 0, -1)}${side(W - a, a, W - a, H - a, 1, 0)}${side(W - a, H - a, a, H - a, 0, 1)}${side(a, H - a, a, a, -1, 0)}Z`;
    return {height: H, d};
  }
  d += looseRect(edge, edge, W - edge, H - edge, rand, 3);
  if (style === 'corners') {
    const t = pad + 52;
    for (const [cx, cy, sx, sy] of [[edge, edge, 1, 1], [W - edge, edge, -1, 1], [W - edge, H - edge, -1, -1], [edge, H - edge, 1, -1]]) {
      d += pencilLine(cx + sx * t, cy, cx, cy + sy * t, rand, {amp: 2, step: 60});
    }
  }
  if (style === 'wood') {
    const mid = pad / 2 + 2;
    const grain = (ax, ay, bx, by) => {
      const len = Math.hypot(bx - ax, by - ay);
      let s = '';
      for (let at = 60 + rand() * 40; at < len - 60; at += 70 + rand() * 90) {
        const l = 30 + rand() * 60;
        const f0 = at / len;
        const f1 = Math.min(len - 50, at + l) / len;
        const off = (rand() - 0.5) * 12;
        const ox = by === ay ? 0 : off;
        const oy = by === ay ? off : 0;
        s += `M${r2(ax + (bx - ax) * f0 + ox)} ${r2(ay + (by - ay) * f0 + oy)}L${r2(ax + (bx - ax) * f1 + ox)} ${r2(ay + (by - ay) * f1 + oy)}`;
      }
      return s;
    };
    d += grain(pad, mid, W - pad, mid) + grain(pad, H - mid, W - pad, H - mid) + grain(mid, pad, mid, H - pad) + grain(W - mid, pad, W - mid, H - pad);
    for (const cx of [mid, W - mid]) d += `M${r2(cx + 11)} ${r2(H - mid)}a11 11 0 1 0 -22 0a11 11 0 1 0 22 0M${r2(cx + 3)} ${r2(H - mid)}a3 3 0 1 0 -6 0a3 3 0 1 0 6 0`;
  }
  return {height: H, d};
}
