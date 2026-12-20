// Field Story: Kilimambogo. Pure logic for story.js, with no DOM access, so that Node can test it.

// One segment for each h2 or divider card in the Ghost post body, in order.
// from/to: waypoint ids in meta.waypoints. While the reader is in a segment with a range, the walker
// on the trail strip moves along that stretch of the track.
// layout: the scene that story.js builds.
export const SEGMENTS = [
  { name: 'opening', id: 'ch-00', from: null, layout: 'lede' },
  { name: 'gate', id: 'ch-01', from: 'start', to: 'mavia', layout: 'climb' },
  { name: 'mavia-maiyu', id: 'ch-02', from: 'mavia', to: 'obs', layout: 'climb' },
  { name: 'observation-point', id: 'ch-03', from: 'obs', to: 'sign45', layout: 'climb' },
  { name: 'road', id: 'ch-04', from: 'sign45', to: 'lookout', layout: 'climb' },
  { name: 'grave', id: 'ch-05', from: 'lookout', to: 'sign9', layout: 'climb' },
  { name: 'peak', id: 'ch-06', from: 'sign9', to: 'topLeave', layout: 'climb' },
  { name: 'rain', id: 'ch-07', from: 'topLeave', to: 'kitambasye', layout: 'rain' },
  { name: 'kitambasye', id: 'ch-08', from: 'kitambasye', to: 'end', layout: 'climb' },
  { name: 'before-you-go', id: 'before-you-go', from: null, layout: 'notices' },
  { name: 'colophon', id: 'colophon', from: null, layout: 'colophon' },
];

// The signs in the order of the walk, as waypoint ids. The numbers on the trail strip, on the route
// sketch and in the list of signs follow this order.
export const SIGNS = ['start', 'mavia', 'hyrax', 'obs', 'sign45', 'sign35', 'sign26', 'grave', 'sign9', 'sign10', 'top', 'kitambasye', 'sign5', 'sign8'];

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Adds km0 and km1 (distance along the track) to each segment that has a range.
export function resolveSegments(segments, meta) {
  const km = (id) => {
    const w = meta.waypoints[id];
    if (!w) throw new Error(`unknown waypoint: ${id}`);
    return w.km;
  };
  return segments.map((s) => (s.from ? { ...s, km0: km(s.from), km1: km(s.to) } : { ...s, km0: null, km1: null }));
}

// Elevation at a distance along the track. profile rows: [km, elevation, ...], in km order.
export function eleAt(profile, km) {
  if (km <= profile[0][0]) return profile[0][1];
  const last = profile[profile.length - 1];
  if (km >= last[0]) return last[1];
  let lo = 0;
  let hi = profile.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (profile[mid][0] <= km) lo = mid; else hi = mid;
  }
  const [k0, e0] = profile[lo];
  const [k1, e1] = profile[hi];
  return k1 === k0 ? e0 : e0 + ((e1 - e0) * (km - k0)) / (k1 - k0);
}

// The stops on the trail strip: one for each sign, at equal steps down the line. The strip shows the
// order of the signs, not the distance between them. at: the place on the line, from 0 (the gate at
// the start) to 1 (the gate at the end).
export function stripStops(meta) {
  return SIGNS.map((id, i) => ({ n: i + 1, km: meta.waypoints[id].km, at: i / SIGNS.length }));
}

// The place of the walker on the trail strip for a distance along the track. Between two signs the
// walker moves at an even rate. After the last sign the walker goes on to the end of the line.
export function stripAt(km, stops, totalKm) {
  if (km <= stops[0].km) return stops[0].at;
  if (km >= totalKm) return 1;
  let i = stops.length - 1;
  while (stops[i].km > km) i--;
  const next = stops[i + 1] || { km: totalKm, at: 1 };
  return stops[i].at + ((next.at - stops[i].at) * (km - stops[i].km)) / (next.km - stops[i].km);
}

// How far the reader is along the track. boxes: the scenes that have a stretch of the track, in page
// order, each {top, bottom, data: {km0, km1}}. line: the reading line, in the same units.
// Inside a scene the distance moves with the reading line. Between scenes it stays at the end of the
// scene above. Returns {km}, {before: true} above the first scene, or {after: true} below the last.
export function readState(boxes, line) {
  if (!boxes.length || line < boxes[0].top) return { before: true };
  let km = null;
  for (const box of boxes) {
    if (line < box.top) break;
    const { km0, km1 } = box.data;
    km = line >= box.bottom ? km1 : km0 + ((km1 - km0) * (line - box.top)) / (box.bottom - box.top);
  }
  if (line > boxes[boxes.length - 1].bottom) return { after: true };
  return { km };
}

export const formatAltitude = (ele) => Math.round(ele).toLocaleString('en-GB') + ' m';

// A small seeded random number generator, so that each sketch is the same on every visit.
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

const round = (v) => Math.round(v * 100) / 100;

// A line drawn by hand through the points: each stretch is cut into short pieces, each piece moves a
// little off the line, and a curve joins them. The first and last points do not move, so that two
// lines that share an end point still meet. Returns SVG path data.
export function wobblyPath(points, { seed = 1, amp = 1.5, step = 24, ampX = amp, ampY = amp } = {}) {
  const rand = rng(seed);
  const pts = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const pieces = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let j = 1; j <= pieces; j++) {
      const f = j / pieces;
      const last = i === points.length - 1 && j === pieces;
      pts.push([
        x0 + (x1 - x0) * f + (last ? 0 : (rand() - 0.5) * 2 * ampX),
        y0 + (y1 - y0) * f + (last ? 0 : (rand() - 0.5) * 2 * ampY),
      ]);
    }
  }
  if (pts.length < 3) return `M${round(pts[0][0])} ${round(pts[0][1])}L${round(pts[1][0])} ${round(pts[1][1])}`;
  let d = `M${round(pts[0][0])} ${round(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += `Q${round(pts[i][0])} ${round(pts[i][1])} ${round(mx)} ${round(my)}`;
  }
  const end = pts[pts.length - 1];
  return `${d}L${round(end[0])} ${round(end[1])}`;
}

// A stick figure that stands at (x, feet). lean: -1 to 1, the way the figure walks.
// Returns SVG path data for the body, and the head as a circle.
export function stickFigure(x, feet, { size = 1, lean = 0.4 } = {}) {
  const u = size;
  const hip = [x, feet - 26 * u];
  const neck = [x + 3 * lean * u, feet - 52 * u];
  const body = [
    `M${round(neck[0])} ${round(neck[1])}L${round(hip[0])} ${round(hip[1])}`,
    `M${round(hip[0])} ${round(hip[1])}L${round(x - 8 * u)} ${round(feet)}`,
    `M${round(hip[0])} ${round(hip[1])}L${round(x + 9 * u * (lean >= 0 ? 1 : 0.8))} ${round(feet)}`,
    `M${round(neck[0])} ${round(neck[1] + 7 * u)}L${round(x - 10 * u)} ${round(feet - 32 * u)}`,
    `M${round(neck[0])} ${round(neck[1] + 7 * u)}L${round(x + 12 * u)} ${round(feet - 36 * u)}`,
  ].join('');
  return { body, head: { cx: round(neck[0] + 2 * lean * u), cy: round(neck[1] - 9 * u), r: round(9 * u) } };
}
