// Likii North: pure story logic. No DOM access. The tests import this file.
//
// The story is led by altitude and the time of day. Each segment of the Ghost post body covers a
// span of time between two waypoints of the recorded tracks (see likii-data.js). Scrolling through
// a segment moves the reading clock from its first waypoint to its second. The altimeter and the
// sky read the clock.

// One entry for each segment of the Ghost post body, in order. An h2 or a divider card starts a segment.
// from/to: waypoint ids in meta.waypoints. mode: what the reader shows (bike, camp or foot).
// layout: composition that story.js applies.
export const SEGMENTS = [
  { name: 'opening', id: 'ch-00', numeral: null, from: 'top', to: 'top', mode: 'foot', layout: 'lede' },
  { name: 'friday', id: 'ch-01', numeral: '01', from: 'start', to: 'gate', mode: 'bike', layout: 'text' },
  { name: 'gate-night', id: 'ch-02', numeral: '02', from: 'gate', to: 'gateLeave', mode: 'camp', layout: 'night' },
  { name: 'pushing', id: 'ch-03', numeral: '03', from: 'gateLeave', to: 'oldMoses', mode: 'bike', layout: 'text' },
  { name: 'moorland', id: 'ch-04', numeral: '04', from: 'hikeStart', to: 'lobelia', mode: 'foot', layout: 'text' },
  { name: 'the-top', id: 'ch-05', numeral: '05', from: 'lobelia', to: 'topLeave', mode: 'foot', layout: 'top' },
  { name: 'down', id: 'ch-06', numeral: '06', from: 'topLeave', to: 'hikeEnd', mode: 'foot', layout: 'text' },
  { name: 'before-you-go', id: 'before-you-go', numeral: null, from: null, layout: 'cards' },
  { name: 'colophon', id: 'colophon', numeral: null, from: null, layout: 'colophon' },
];

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, f) => a + (b - a) * f;

// Add the clock range of each segment from the waypoints. Segments without waypoints get no range.
export function resolveSegments(segments, meta) {
  return segments.map((s) => {
    if (!s.from) return { ...s, t0: null, t1: null };
    const a = meta.waypoints[s.from];
    const b = meta.waypoints[s.to];
    if (!a || !b) throw new Error(`Segment ${s.name} names an unknown waypoint`);
    return { ...s, t0: a.min, t1: b.min };
  });
}

// The profile row at a clock time, interpolated. Rows are [km, ele, min, leg] with min increasing.
export function stateAt(profile, min) {
  if (min <= profile[0][2]) return toState(profile[0]);
  const last = profile[profile.length - 1];
  if (min >= last[2]) return toState(last);
  let lo = 0;
  let hi = profile.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (profile[mid][2] <= min) lo = mid; else hi = mid;
  }
  const a = profile[lo];
  const b = profile[hi];
  const f = (min - a[2]) / Math.max(1e-6, b[2] - a[2]);
  return { km: lerp(a[0], b[0], f), ele: lerp(a[1], b[1], f), min, leg: a[3] };
}
const toState = (row) => ({ km: row[0], ele: row[1], min: row[2], leg: row[3] });

// The time of each photograph and clip in the Ghost post body, from the camera clocks. The DJI clock
// had reset, so its clip times are estimated from the GPS track (see the source notes). The captions
// give times as a person would say them; these exact times pin the reading clock. Keys are media file
// names without the extension.
export const MEDIA_TIMES = {
  'turnoff-sign': 'Fri 15:27',
  'gate-arrival': 'Fri 17:50',
  'park-roads-sign': 'Fri 17:51',
  'gate-lawn': 'Fri 17:53',
  'gate-dusk': 'Fri 18:32',
  'tent-dusk': 'Fri 18:35',
  'gate-nightfall-1843': 'Fri 18:45',
  'gate-dawn-0642': 'Sat 06:40',
  'loading-bike-0643': 'Sat 06:45',
  'sirimon-gorge': 'Sat 06:53',
  'forest-road-0730': 'Sat 07:30',
  'forest-bike': 'Sat 07:54',
  'pushing-plains-0821': 'Sat 08:21',
  'waterbuck-0934': 'Sat 09:34',
  'old-moses-sign': 'Sat 09:50',
  'setting-off-1004': 'Sat 10:04',
  'view-back': 'Sat 10:16',
  'tussock-plains': 'Sat 10:52',
  'junction': 'Sat 11:04',
  'moorland-ridge': 'Sat 12:04',
  'peaks-trail': 'Sat 12:04',
  'lobelia': 'Sat 12:26',
  'rocky-moorland': 'Sat 12:38',
  'valley-wall': 'Sat 13:04',
  'viewpoint-portrait': 'Sat 13:08',
  'everlastings': 'Sat 14:15',
};
const DAY_OFFSET = { Fri: 0, Sat: 1440 };

// The minute of a photograph or clip, from its URL, or null for media without a time. Minutes count
// from midnight at the start of Friday, as in the track data. Resized copies keep the file name.
export function mediaMinute(src) {
  const name = String(src || '').split(/[?#]/)[0].split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  const match = /^(Fri|Sat) (\d{2}):(\d{2})$/.exec(MEDIA_TIMES[name] || '');
  if (!match) return null;
  return DAY_OFFSET[match[1]] + Number(match[2]) * 60 + Number(match[3]);
}

// The reading clock in a section box. The section top is at t0 and its bottom at t1. Anchors
// ({ y, min }, from the media times of figures) pin the clock to the stated time where each figure crosses
// the reading line. An anchor that is out of order, or level with the one before it, is skipped.
export function minuteAt(line, box) {
  const { t0, t1 } = box.data;
  const points = [{ y: box.top, min: t0 }];
  const anchors = [...(box.anchors || [])].sort((a, b) => a.y - b.y);
  for (const a of anchors) {
    const last = points[points.length - 1];
    if (a.y > last.y + 1 && a.y < box.bottom - 1 && a.min >= last.min && a.min <= t1) points.push(a);
  }
  points.push({ y: box.bottom, min: t1 });
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (line <= b.y) return a.min + clamp((line - a.y) / Math.max(1, b.y - a.y), 0, 1) * (b.min - a.min);
  }
  return t1;
}

// Find the reading state from section boxes. Each box is { top, bottom, data, anchors? } where data
// is a resolved segment. Returns { min, mode, seg } for the section under the reading line,
// { before: true } above the first section, or null between sections (the state stays).
export function readState(boxes, line) {
  for (const box of boxes) {
    if (box.top <= line && box.bottom > line) {
      const d = box.data;
      return { min: minuteAt(line, box), mode: d.mode, seg: d.name };
    }
  }
  if (boxes.length && boxes[0].top > line) return { before: true };
  return null;
}

// ---------------------------------------------------------------------------
// Sky. Colours by minute of the day for a clear day on the equator in late November.
// Sunrise is about 06:15 and sunset about 18:20 in Nanyuki at that time of year.
// top/bottom: the sky gradient. dark: 0 by day, 1 at night (the page switches to night colours above 0.5).
export const SKY = [
  { at: 0, top: '#0b1430', bottom: '#1c2a4f', dark: 1 },
  { at: 330, top: '#0b1430', bottom: '#1c2a4f', dark: 1 },
  { at: 375, top: '#5b6fa3', bottom: '#f0b48a', dark: 0.45 },
  { at: 420, top: '#5d9bd8', bottom: '#d7e6f1', dark: 0 },
  { at: 600, top: '#1f5fb4', bottom: '#a8cbea', dark: 0 },
  { at: 900, top: '#3b7fcb', bottom: '#cfe1ee', dark: 0 },
  { at: 1050, top: '#6f97c9', bottom: '#efc795', dark: 0 },
  { at: 1100, top: '#4c4f88', bottom: '#d98a8f', dark: 0.35 },
  { at: 1135, top: '#0b1430', bottom: '#1c2a4f', dark: 1 },
  { at: 1440, top: '#0b1430', bottom: '#1c2a4f', dark: 1 },
];

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mixHex = (a, b, f) => rgbToHex(hexToRgb(a).map((v, i) => lerp(v, hexToRgb(b)[i], f)));

export function skyAt(min) {
  const t = ((min % 1440) + 1440) % 1440;
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1].at <= t) i++;
  const a = SKY[i];
  const b = SKY[i + 1];
  const f = clamp((t - a.at) / (b.at - a.at), 0, 1);
  return { top: mixHex(a.top, b.top, f), bottom: mixHex(a.bottom, b.bottom, f), dark: +lerp(a.dark, b.dark, f).toFixed(3) };
}

// Sun position in the altimeter's sky window: x from east (0) to west (1), height from 0 (horizon)
// to 1 (overhead). up is false between sunset and sunrise.
export const SUNRISE = 375;
export const SUNSET = 1100;
export function sunAt(min) {
  const t = ((min % 1440) + 1440) % 1440;
  const x = (t - SUNRISE) / (SUNSET - SUNRISE);
  if (x < 0 || x > 1) return { up: false, x: clamp(x, 0, 1), height: 0 };
  return { up: true, x: +x.toFixed(4), height: +Math.sin(Math.PI * x).toFixed(4) };
}

// ---------------------------------------------------------------------------
// Altimeter

// Approximate vegetation bands, from what the author saw on 27 and 28 November 2026:
// forest at the gate and on the road above it, heath from about 3,000 m, tussock moorland from
// about 3,500 m. The keys match data-label-zone-* attributes in the shell.
export const ZONES = [
  { key: 'lower', from: 0, to: 2600 },
  { key: 'forest', from: 2600, to: 3000 },
  { key: 'heath', from: 3000, to: 3500 },
  { key: 'moorland', from: 3500, to: Infinity },
];
export const zoneAt = (ele) => ZONES.find((z) => ele >= z.from && ele < z.to).key;

// The altimeter chart: x is distance, y is elevation between GAUGE.lo and GAUGE.hi.
// The chart SVG uses a 1000 x 1000 viewBox stretched to its box.
export const GAUGE = { lo: 1900, hi: 4200, W: 1000, H: 1000 };
export const gaugeX = (km, totalKm) => clamp(km / totalKm, 0, 1) * GAUGE.W;
export const gaugeY = (ele) => (1 - clamp((ele - GAUGE.lo) / (GAUGE.hi - GAUGE.lo), 0, 1)) * GAUGE.H;

export const formatAltitude = (ele) => Math.round(ele).toLocaleString('en-GB') + ' m';

// "Fri 17:41". days: names for day 0, day 1 (translated labels from the shell).
export function formatClock(min, days) {
  const whole = Math.round(min);
  const day = Math.floor(whole / 1440);
  const t = whole - day * 1440;
  const h = String(Math.floor(t / 60)).padStart(2, '0');
  const m = String(t % 60).padStart(2, '0');
  return `${days[day] || ''} ${h}:${m}`.trim();
}
