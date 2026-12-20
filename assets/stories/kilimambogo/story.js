// Field Story: Kilimambogo.
// Draws the page as a sketchbook. Each chapter of the Ghost post body becomes a scene with a
// sketched sign. A line sketch of the trail stays at the left of the screen, with a number for
// each sign. A walker moves down the line as the reader scrolls.
// Use root-relative URLs for every file. The static exporter only finds root-relative references.
import {
  SEGMENTS, resolveSegments, stripStops, stripAt, readState, rng, wobblyPath, stickFigure,
} from '/assets/stories/kilimambogo/story-core.js';
import { meta, profile } from '/assets/stories/kilimambogo/kilimambogo-data.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const SVG = 'http://www.w3.org/2000/svg';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const svgEl = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

function init(main) {
  const body = main.querySelector('.sg-kili__body');
  const walked = body ? buildScenes(main, body, resolveSegments(SEGMENTS, meta)) : [];
  drawGround(main.querySelector('[data-sketch="ground"]'));
  const strip = drawStrip(main.querySelector('.sg-kili__strip'));
  bindVideos(main);
  main.classList.add('is-ready');
  if (!strip || !walked.length) return;

  let frame = 0;
  function measure() {
    frame = 0;
    const boxes = walked.map((scene) => {
      const r = scene.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, data: scene.sgSegment };
    });
    const state = readState(boxes, innerHeight * 0.5);
    main.classList.toggle('is-walking', state.km !== undefined);
    if (state.km !== undefined) strip.walkTo(state.km);
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  measure();
}

// The trail strip: a line down the left of the screen, a number for each sign, and the walker.
function drawStrip(strip) {
  if (!strip) return null;
  const stops = stripStops(meta);
  const line = svgEl('svg', { class: 'sg-kili__strip-line', viewBox: '0 0 10 100', preserveAspectRatio: 'none' });
  line.append(svgEl('path', { d: wobblyPath([[5, 0], [5, 100]], { seed: 9, ampX: 1.3, ampY: 0, step: 5 }), 'vector-effect': 'non-scaling-stroke' }));
  strip.append(line);
  const signs = stops.map((stop) => {
    const sign = el('span', 'sg-kili__strip-sign', String(stop.n));
    sign.style.top = `${(stop.at * 100).toFixed(2)}%`;
    strip.append(sign);
    return { km: stop.km, sign };
  });
  const figure = stickFigure(0, 0, { size: 0.6, lean: 0.5 });
  const walker = svgEl('svg', { class: 'sg-kili__strip-walker', viewBox: '-12 -42 24 44' });
  walker.append(svgEl('path', { d: figure.body }), svgEl('circle', figure.head));
  strip.append(walker);
  return {
    walkTo(km) {
      walker.style.top = `${(stripAt(km, stops, meta.totalKm) * 100).toFixed(2)}%`;
      for (const { km: at, sign } of signs) sign.classList.toggle('is-passed', km >= at - 0.02);
    },
  };
}

// ---------------------------------------------------------------------------
// Scenes

const onlyChild = (node, tag) => node && node.tagName === 'P' && node.children.length === 1
  && node.children[0].tagName === tag && node.textContent.trim() === node.children[0].textContent.trim();

// An h2 or a divider card starts a segment. Each segment becomes a scene.
function buildScenes(main, body, segments) {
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
    console.warn(`Kilimambogo story: expected ${segments.length} segments in the post body, found ${groups.length}. The walker does not move.`);
  }

  const walked = [];
  groups.forEach((nodes, i) => {
    const cfg = matches ? segments[i] : { layout: 'climb', km0: null };
    const scene = el('section', `sg-kili__scene sg-kili__scene--${cfg.layout}`);
    const page = el('div', 'sg-kili__page');
    nodes[0].before(scene);
    page.append(...nodes);
    scene.append(page);
    const h2 = page.querySelector(':scope > h2');
    if (h2 && cfg.id) h2.id = cfg.id; else if (cfg.id) scene.id = cfg.id;

    if (cfg.layout === 'notices') {
      const route = main.querySelector('.sg-kili__route');
      if (route) scene.before(route);
      arrangeNotices(page);
      arrangeTicket(page);
    } else if (h2) {
      // The opening has no sign: the title sign is right above it.
      if (cfg.layout !== 'lede') plantSign(page, h2);
      arrangeGrids(page);
    }
    if (cfg.km0 !== null && cfg.km0 !== undefined) {
      scene.sgSegment = cfg;
      walked.push(scene);
    }
    if (cfg.layout === 'rain') drawRain(scene);
  });
  return walked;
}

// The head of a scene: the heading on a sketched board with two posts. The italic line after the
// heading is the small line of the board. An image card of regular width right after that line is
// the photograph of the real sign: it stands beside the sketch.
function plantSign(page, h2) {
  const head = el('header', 'sg-kili__sign');
  const sketch = el('div', 'sg-kili__sign-sketch');
  const board = el('div', 'sg-kili__board');
  const metaLine = onlyChild(h2.nextElementSibling, 'EM') ? h2.nextElementSibling : null;
  const afterHead = (metaLine || h2).nextElementSibling;
  const photo = afterHead && afterHead.matches('figure.kg-image-card:not(.kg-width-wide):not(.kg-width-full)') ? afterHead : null;
  h2.before(head);
  board.append(h2);
  if (metaLine) {
    metaLine.classList.add('sg-kili__meta');
    board.append(metaLine);
  }
  const posts = el('div', 'sg-kili__posts');
  posts.setAttribute('aria-hidden', 'true');
  posts.append(el('span'), el('span'));
  sketch.append(board, posts);
  head.append(sketch);
  if (photo) {
    photo.classList.add('sg-kili__sign-photo');
    head.append(photo);
  }
}

// Rain: short pencil strokes across the scene.
function drawRain(scene) {
  const rand = rng(1912);
  const svg = svgEl('svg', { class: 'sg-kili__rain', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  let d = '';
  for (let i = 0; i < 220; i++) {
    const x = rand() * 104;
    const y = rand() * 100;
    d += `M${x.toFixed(2)} ${y.toFixed(2)}l-0.9 ${(0.5 + rand() * 0.5).toFixed(2)}`;
  }
  svg.append(svgEl('path', { d, 'vector-effect': 'non-scaling-stroke' }));
  scene.prepend(svg);
}

// The drawing under the title sign: the two posts of the sign, the ground, three walkers,
// and the mountain with its masts.
function drawGround(svg) {
  if (!svg) return;
  const ground = (x) => 128 - 96 * Math.max(0, Math.min(1, (x - 640) / 250)) ** 1.6 + (x > 890 ? (x - 890) * 0.5 : 0);
  const pts = [];
  for (let x = 0; x <= 1000; x += 40) pts.push([x, ground(x)]);
  const ink = (d, extra = {}) => svgEl('path', { d, 'vector-effect': 'non-scaling-stroke', ...extra });
  svg.append(ink(wobblyPath(pts, { seed: 5, amp: 1.6, step: 30 })));
  // The posts of the title sign.
  for (const [i, x] of [370, 630].entries()) {
    svg.append(ink(wobblyPath([[x - 14, 0], [x - 15, 128], [x + 15, 128], [x + 14, 0]], { seed: 20 + i, amp: 1.2, step: 40 }), { class: 'is-post' }));
  }
  // Grass.
  const rand = rng(77);
  let grass = '';
  for (let i = 0; i < 26; i++) {
    const x = 20 + rand() * 600;
    if (Math.abs(x - 370) < 30 || Math.abs(x - 630) < 30) continue;
    const y = ground(x);
    grass += `M${x.toFixed(1)} ${y.toFixed(1)}l${(-3 + rand() * 2).toFixed(1)} -9M${(x + 4).toFixed(1)} ${y.toFixed(1)}l${(1 + rand() * 3).toFixed(1)} -11`;
  }
  svg.append(ink(grass, { class: 'is-light' }));
  // Three walkers on their way to the sign.
  for (const [i, x] of [120, 185, 245].entries()) {
    const figure = stickFigure(x, ground(x) - 1, { size: 1.05 - i * 0.04, lean: 0.5 });
    svg.append(ink(figure.body), svgEl('circle', { ...figure.head, 'vector-effect': 'non-scaling-stroke' }));
  }
  // The masts at the top.
  for (const x of [872, 890, 904]) {
    const y = ground(x);
    svg.append(ink(`M${x} ${y}l0 -${x === 890 ? 26 : 18}M${x - 4} ${y - 12}l8 0`, { class: 'is-light' }));
  }
}

// Wide image cards and wide clips next to each other become one grid. A change of orientation
// starts a new grid, so that a portrait pair and a landscape pair next to each other stay two pairs.
function arrangeGrids(page) {
  const isWide = (node) => node && node.matches && node.matches('figure.kg-image-card.kg-width-wide, figure.sg-clip.kg-width-wide');
  const isPortrait = (f) => {
    const media = f.querySelector('img, video');
    const w = Number(media && media.getAttribute('width'));
    const h = Number(media && media.getAttribute('height'));
    return Boolean(w && h && h > w);
  };
  for (const node of [...page.children]) {
    if (node.parentElement !== page || !isWide(node) || isWide(node.previousElementSibling)) continue;
    const runs = [[node]];
    let next = node.nextElementSibling;
    while (isWide(next)) {
      const run = runs[runs.length - 1];
      if (isPortrait(next) === isPortrait(run[0])) run.push(next); else runs.push([next]);
      next = next.nextElementSibling;
    }
    for (const run of runs) {
      if (run.length < 2) continue;
      const grid = el('div', 'sg-kili__grid');
      run[0].before(grid);
      grid.append(...run);
    }
  }
}

// Each h3 group becomes a notice: a small sketched sign with the h3 text, and the text beside it.
function arrangeNotices(page) {
  const h2 = page.querySelector(':scope > h2');
  if (h2) plantSign(page, h2);
  const first = page.querySelector(':scope > h3');
  if (!first) return;
  const list = el('div', 'sg-kili__notices');
  first.before(list);
  let text = null;
  let node = first;
  while (node) {
    const next = node.nextElementSibling;
    if (node.tagName === 'H3') {
      const notice = el('div', 'sg-kili__notice');
      text = el('div', 'sg-kili__notice-text');
      list.append(notice);
      notice.append(node, text);
    } else {
      if (onlyChild(node, 'STRONG') && !text.querySelector('.sg-kili__notice-title')) {
        node.classList.add('sg-kili__notice-title');
      } else if (onlyChild(node, 'EM')) {
        node.classList.add('sg-kili__tags');
        node.replaceChildren(...node.textContent.split('·').map((t) => el('span', 'sg-kili__tag', t.trim())));
      } else if (node.tagName === 'P' && node.querySelector('a[href*="/links/"]')) {
        node.classList.add('sg-kili__app-link');
      }
      text.append(node);
    }
    node = next;
  }
}

// The Ghost body holds a plain link to the trail page in a notice. With JavaScript, the link
// becomes a trail ticket below the notices. Without JavaScript, the plain link stays.
function arrangeTicket(page) {
  const link = page.querySelector('.sg-kili__app-link a[href*="/links/trails/"]');
  const template = document.querySelector('.sg-kili__ticket-template');
  const list = page.querySelector('.sg-kili__notices');
  if (!link || !template || !list) return;
  const ticket = template.content.firstElementChild.cloneNode(true);
  ticket.href = link.href;
  link.closest('.sg-kili__app-link').remove();
  const row = el('div', 'sg-kili__tickets');
  row.append(ticket);
  list.after(row);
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
const storyRoot = document.querySelector('.sg-kili');
if (storyRoot) init(storyRoot);
