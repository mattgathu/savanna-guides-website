// Field Story: Likii North.
// Arranges the Ghost post body into chapters and drives the altimeter, the sky and the clips.
// Use root-relative URLs for every file. The static exporter only finds root-relative references.
import {
  SEGMENTS, ZONES, GAUGE, resolveSegments, stateAt, readState, mediaMinute, skyAt, sunAt, zoneAt, gaugeX, gaugeY,
  formatAltitude, formatClock,
} from '/assets/stories/likii-north/story-core.js';
import { meta, profile } from '/assets/stories/likii-north/likii-data.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Text that this script adds to the page. init() reads the translated values
// from the data-label-* attributes on the story root.
const LABELS = {
  fri: 'Fri',
  sat: 'Sat',
  'mode-bike': 'By bike',
  'mode-camp': 'At camp',
  'mode-foot': 'On foot',
  'zone-lower': 'Lower slopes',
  'zone-forest': 'Forest',
  'zone-heath': 'Heath',
  'zone-moorland': 'Moorland',
};

function init(main) {
  for (const key of Object.keys(LABELS)) {
    const value = main.getAttribute(`data-label-${key}`);
    if (value) LABELS[key] = value;
  }
  const segments = resolveSegments(SEGMENTS, meta);
  const body = main.querySelector('.sg-likii__body');
  const sections = body ? buildSegments(body, segments) : [];
  const altimeter = createAltimeter(main);
  bindVideos(main);
  main.classList.add('is-ready');

  let state = null;
  let frame = 0;

  function measure() {
    frame = 0;
    const line = innerHeight * 0.55;
    const boxes = sections.map((el) => {
      const r = el.getBoundingClientRect();
      const anchors = el.sgAnchors.map((a) => {
        const f = a.el.getBoundingClientRect();
        return { y: f.top + f.height / 2, min: a.min };
      });
      return { top: r.top, bottom: r.bottom, data: el.sgSegment, anchors };
    });
    const next = readState(boxes, line);
    if (!next) {
      // Between chapters the reading stays. Past the last chapter the altimeter hides.
      const last = sections[sections.length - 1];
      if (last && last.getBoundingClientRect().bottom <= line) main.classList.remove('is-live');
      return;
    }
    if (next.before) {
      main.classList.remove('is-live');
      return;
    }
    main.classList.add('is-live');
    if (state && Math.abs(next.min - state.min) < 0.5 && next.mode === state.mode) return;
    state = next;
    altimeter.render(stateAt(profile, next.min), next.mode);
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', schedule);
  measure();
}

// ---------------------------------------------------------------------------
// Body arrangement

function buildSegments(body, segments) {
  const groups = [];
  let current = null;
  for (const node of [...body.childNodes]) {
    const isStart = node.nodeType === 1 && (node.tagName === 'H2' || node.tagName === 'HR');
    if (isStart) {
      current = [];
      groups.push(current);
    }
    if (current) current.push(node);
  }

  const matches = groups.length === segments.length;
  if (!matches) {
    console.warn(`Likii story: expected ${segments.length} segments in the post body, found ${groups.length}. The altimeter is off.`);
  }

  const sections = [];
  groups.forEach((nodes, i) => {
    const cfg = matches ? segments[i] : { layout: 'text', t0: null };
    const section = document.createElement('section');
    section.className = `sg-likii__section sg-likii__section--${cfg.layout}`;
    nodes[0].before(section);
    section.append(...nodes);

    if (cfg.t0 !== null && cfg.t0 !== undefined) {
      section.sgSegment = cfg;
      // A figure whose photograph or clip has a recorded time pins the reading clock to that time.
      section.sgAnchors = [...section.querySelectorAll('figure')]
        .map((figure) => {
          const media = figure.querySelector('img, video');
          return { el: figure, min: media ? mediaMinute(media.getAttribute('src')) : null };
        })
        .filter((a) => a.min !== null);
      sections.push(section);
    }

    arrangeHeading(section, cfg);
    arrangeGrids(section);
    if (cfg.layout === 'cards') {
      arrangeCards(section);
      arrangeTicket(section);
    }
  });

  body.querySelectorAll('a[href$=".gpx"]').forEach((a) => a.setAttribute('download', ''));
  return sections;
}

const onlyChild = (el, tag) => el && el.tagName === 'P' && el.children.length === 1
  && el.children[0].tagName === tag && el.textContent.trim() === el.children[0].textContent.trim();

function arrangeHeading(section, cfg) {
  const h2 = section.querySelector(':scope > h2');
  if (!h2) {
    if (cfg.id) section.id = cfg.id;
    return;
  }
  if (cfg.id) h2.id = cfg.id;

  // A kicker is the first h3 right after the heading (practical section).
  const afterHeading = h2.nextElementSibling;
  if (afterHeading && afterHeading.tagName === 'H3' && cfg.layout === 'cards') {
    const kicker = document.createElement('p');
    kicker.className = 'sg-likii__kicker sg-likii__kicker--block';
    kicker.textContent = afterHeading.textContent;
    h2.before(kicker);
    afterHeading.remove();
  }

  const metaLine = onlyChild(h2.nextElementSibling, 'EM') ? h2.nextElementSibling : null;
  if (!metaLine && !cfg.numeral) return;
  const head = document.createElement('div');
  head.className = 'sg-likii__chapter-head';
  if (cfg.numeral) {
    const numeral = document.createElement('span');
    numeral.className = 'sg-likii__numeral';
    numeral.textContent = cfg.numeral;
    head.append(numeral);
  }
  h2.before(head);
  head.append(h2);
  if (metaLine) {
    metaLine.classList.add('sg-likii__meta');
    head.append(metaLine);
  }
}

// Wide image cards and wide clips next to each other become one grid.
// Adjacent wide cards form a grid. A change of orientation starts a new grid, so that a portrait
// pair and a landscape pair next to each other stay two pairs.
function arrangeGrids(section) {
  const isWide = (el) => el && el.matches && el.matches('figure.kg-image-card.kg-width-wide, figure.sg-clip.kg-width-wide');
  const isPortrait = (f) => {
    const media = f.querySelector('img, video');
    const w = Number(media && media.getAttribute('width'));
    const h = Number(media && media.getAttribute('height'));
    return Boolean(w && h && h > w);
  };
  for (const el of [...section.children]) {
    if (el.parentElement !== section || !isWide(el) || isWide(el.previousElementSibling)) continue;
    const runs = [[el]];
    let next = el.nextElementSibling;
    while (isWide(next)) {
      const run = runs[runs.length - 1];
      if (isPortrait(next) === isPortrait(run[0])) run.push(next); else runs.push([next]);
      next = next.nextElementSibling;
    }
    for (const run of runs) {
      if (run.length < 2) continue;
      const grid = document.createElement('div');
      grid.className = 'sg-likii__grid';
      if (isPortrait(run[0])) grid.classList.add('is-portrait');
      run[0].before(grid);
      grid.append(...run);
    }
  }
}

// Each h3 group becomes a practical card.
function arrangeCards(section) {
  const first = section.querySelector(':scope > h3');
  if (!first) return;
  const cards = document.createElement('div');
  cards.className = 'sg-likii__cards';
  first.before(cards);
  let card = null;
  let el = first;
  while (el) {
    const next = el.nextElementSibling;
    if (el.tagName === 'H3') {
      card = document.createElement('div');
      card.className = 'sg-likii__card';
      cards.append(card);
      el.classList.add('sg-likii__card-kicker');
    } else if (onlyChild(el, 'STRONG') && !card.querySelector('.sg-likii__card-title')) {
      el.classList.add('sg-likii__card-title');
    } else if (onlyChild(el, 'EM')) {
      el.classList.add('sg-likii__tags');
      el.replaceChildren(...el.textContent.split('·').map((t) => {
        const tag = document.createElement('span');
        tag.className = 'sg-likii__tag';
        tag.textContent = t.trim();
        return tag;
      }));
    } else if (el.tagName === 'P' && el.querySelector('a[href*="/links/"]')) {
      el.classList.add('sg-likii__card-link');
    }
    card.append(el);
    el = next;
  }
}

// The Ghost body holds plain links to the trail and park pages in a practical card.
// With JavaScript, the links become a trail ticket and a park card below the cards. Without JavaScript, the plain links stay.
function arrangeTicket(section) {
  const tickets = [
    appLinkCard(section, '/links/trails/', '.sg-likii__ticket-template'),
    appLinkCard(section, '/links/parks/', '.sg-likii__park-template'),
  ].filter(Boolean);
  if (!tickets.length) return;

  const row = document.createElement('div');
  row.className = 'sg-likii__tickets';
  row.append(...tickets);
  const cards = section.querySelector('.sg-likii__cards');
  (cards || section).after(row);
}

// Clone the template for an app link and remove the plain link paragraph.
// Remove the card too if the link was its only content after the title.
function appLinkCard(section, path, templateSelector) {
  const link = section.querySelector(`.sg-likii__card-link a[href*="${path}"]`);
  const template = document.querySelector(templateSelector);
  if (!link || !template) return null;

  const ticket = template.content.firstElementChild.cloneNode(true);
  ticket.href = link.href;

  const paragraph = link.closest('.sg-likii__card-link');
  const card = paragraph.closest('.sg-likii__card');
  paragraph.remove();
  if (card && !card.querySelector('p:not(.sg-likii__card-title)')) card.remove();
  return ticket;
}

// ---------------------------------------------------------------------------
// Altimeter and sky

function svg(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.append(el);
  return el;
}

function createAltimeter(main) {
  const panel = main.querySelector('.sg-likii__alt');
  const chart = main.querySelector('[data-alt="chart"]');
  const ele = main.querySelector('[data-alt="ele"]');
  const clock = main.querySelector('[data-alt="clock"]');
  const zone = main.querySelector('[data-alt="zone"]');
  const dot = main.querySelector('[data-alt="dot"]');
  const sun = main.querySelector('[data-alt="sun"]');
  if (!panel) return { render() {} };

  const { W, H } = GAUGE;
  const X = (row) => gaugeX(row[0], meta.totalKm);
  const line = profile.map((r, i) => (i ? 'L' : 'M') + X(r).toFixed(1) + ' ' + gaugeY(r[1]).toFixed(1)).join('');
  const area = line + `L${W} ${H}L0 ${H}Z`;
  let clip = null;
  if (chart) {
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const defs = svg('defs', {}, root);
    const clipPath = svg('clipPath', { id: 'sg-likii-alt-clip' }, defs);
    clip = svg('rect', { x: 0, y: 0, width: 0, height: H }, clipPath);
    for (const z of ZONES) {
      const y0 = gaugeY(Math.min(z.to, GAUGE.hi));
      const y1 = gaugeY(Math.max(z.from, GAUGE.lo));
      svg('rect', { class: `sg-likii__band is-${z.key}`, x: 0, y: y0, width: W, height: y1 - y0 }, root);
    }
    const bikeEnd = gaugeX(meta.legs[0].km1, meta.totalKm);
    svg('path', { class: 'sg-likii__area', d: area }, root);
    svg('path', { class: 'sg-likii__area is-done', d: area, 'clip-path': 'url(#sg-likii-alt-clip)' }, root);
    svg('path', { class: 'sg-likii__line', d: line, 'vector-effect': 'non-scaling-stroke' }, root);
    svg('line', { class: 'sg-likii__leg-mark', x1: bikeEnd, x2: bikeEnd, y1: 0, y2: H, 'vector-effect': 'non-scaling-stroke' }, root);
    chart.prepend(root);
  }

  let lastDark = null;
  return {
    render(s, mode) {
      const sky = skyAt(s.min);
      main.style.setProperty('--sky-top', sky.top);
      main.style.setProperty('--sky-bottom', sky.bottom);
      main.style.setProperty('--sky-dark', sky.dark);
      const night = sky.dark > 0.5;
      if (night !== lastDark) {
        lastDark = night;
        main.classList.toggle('is-night', night);
      }
      const sunPos = sunAt(s.min);
      if (sun) {
        sun.style.left = (8 + sunPos.x * 84).toFixed(1) + '%';
        sun.style.bottom = (sunPos.height * 62 - 8).toFixed(1) + '%';
        sun.style.opacity = sunPos.up ? 1 : 0;
      }
      panel.dataset.mode = mode;
      if (ele) ele.textContent = formatAltitude(s.ele);
      if (clock) clock.textContent = `${formatClock(s.min, [LABELS.fri, LABELS.sat])} · ${LABELS[`mode-${mode}`]}`;
      if (zone) zone.textContent = LABELS[`zone-${zoneAt(s.ele)}`];
      const x = X([s.km]);
      if (clip) clip.setAttribute('width', x.toFixed(1));
      if (dot) {
        dot.style.left = ((x / W) * 100).toFixed(2) + '%';
        dot.style.top = ((gaugeY(s.ele) / H) * 100).toFixed(2) + '%';
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Clips. Short silent loops play while they are on screen. With reduced motion they do not
// play by themselves: the reader gets the native controls instead.

function bindVideos(main) {
  const videos = [...main.querySelectorAll('video[data-loop-video]')];
  if (!videos.length) return;
  for (const v of videos) {
    v.muted = true;
    v.defaultMuted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
  }
  if (reducedMotion.matches) {
    videos.forEach((v) => v.setAttribute('controls', ''));
    return;
  }
  const play = (v) => {
    if (v.preload === 'none') v.preload = 'auto';
    const p = v.play();
    if (p) p.catch(() => {});
  };
  videos.forEach((v) => v.removeAttribute('controls'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) play(e.target); else e.target.pause();
    }), { rootMargin: '200px 0px' });
    videos.forEach((v) => io.observe(v));
  }
  // Some browsers block autoplay until the first gesture.
  const nudge = () => {
    removeEventListener('pointerdown', nudge);
    for (const v of videos) {
      const r = v.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) play(v);
    }
  };
  addEventListener('pointerdown', nudge, { passive: true });
}

// Start after every module-level constant exists.
const storyRoot = document.querySelector('.sg-likii');
if (storyRoot) init(storyRoot);
