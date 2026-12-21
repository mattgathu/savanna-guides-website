// Field Story: the 2026 hiking season. Progressive enhancement: the article reads in full without this file.
import {TRIPS, MAX_ALTITUDE, DAYS_IN_YEAR, FRAME_STYLES, dayOfYear, pencilLine, rng, runningTotals, sketchFrame} from '/assets/stories/hiking-season-2026/story-core.js';
import {DOODLES} from '/assets/stories/hiking-season-2026/doodles.js';
import {season} from '/assets/stories/hiking-season-2026/season-data.js';

const SVG = 'http://www.w3.org/2000/svg';
const root = document.querySelector('.sg-season');
const body = root && root.querySelector('.sg-season__body');

function el(name, attrs = {}, parent) {
  const node = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.append(node);
  return node;
}

// The year again, small: every hiking day as a faint stroke, and the days of this trip in full pencil.
function miniSkyline(tripId, seed) {
  const W = 365;
  const H = 64;
  const base = 58;
  const rand = rng(seed);
  const svg = el('svg', {class: 'sg-season__mini', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', translate: 'no'});
  el('path', {class: 'sg-season__mini-ground', d: pencilLine(0, base, W, base, rand, {amp: 0.5, step: 24})}, svg);
  let rest = '';
  let own = '';
  for (const day of season.days) {
    const x = ((dayOfYear(day.date) - 0.5) / DAYS_IN_YEAR) * W;
    const y = base - (day.max / MAX_ALTITUDE) * (base - 4);
    if (day.trip === tripId) {
      own += pencilLine(x - 0.9, base, x - 0.9, y, rand, {amp: 0.3, step: 14}) + pencilLine(x + 0.9, base, x + 0.9, y + rand() * 2, rand, {amp: 0.3, step: 14});
    } else {
      rest += `M${x.toFixed(1)} ${base}V${y.toFixed(1)}`;
    }
  }
  el('path', {class: 'sg-season__mini-rest', d: rest}, svg);
  el('path', {class: 'sg-season__mini-own', d: own}, svg);
  return svg;
}

const isMeta = (node) => node && node.tagName === 'P' && node.children.length === 1 && node.firstElementChild.tagName === 'EM'
  && node.textContent.trim() === node.firstElementChild.textContent.trim();

function buildTrips() {
  const heads = [...body.querySelectorAll(':scope > h3')];
  heads.forEach((h3, i) => {
    const id = TRIPS[i];
    if (!id) return;
    const section = document.createElement('section');
    section.className = 'sg-season__trip';
    section.dataset.trip = id;
    h3.before(section);
    let node = h3;
    while (node && !(node !== h3 && /^H[23]$/.test(node.tagName))) {
      const next = node.nextElementSibling;
      section.append(node);
      node = next;
    }
    const head = document.createElement('div');
    head.className = 'sg-season__trip-head';
    section.prepend(head);
    head.append(h3);
    const metas = [...section.children].filter(isMeta);
    if (metas[0]) {
      metas[0].classList.add('sg-season__facts');
      head.append(metas[0]);
    }
    head.append(miniSkyline(id, 100 + i));
  });
}

// Wide image cards next to each other form a row of photographs.
function buildRows() {
  const cards = [...body.querySelectorAll('.kg-image-card.kg-width-wide')];
  for (const card of cards) {
    if (card.parentElement.classList.contains('sg-season__row')) continue;
    const next = card.nextElementSibling;
    if (next && next.matches('.kg-image-card.kg-width-wide')) {
      const row = document.createElement('div');
      row.className = 'sg-season__row';
      card.before(row);
      row.append(card, next);
    }
  }
}

// Marks the upright pictures, from the size that Ghost writes on each image.
function markUpright() {
  for (const img of body.querySelectorAll('.kg-image-card img, .sg-clip video')) {
    if (Number(img.getAttribute('height')) > Number(img.getAttribute('width'))) img.closest('figure').classList.add('is-upright');
  }
}

// Draws a frame by hand round each small photograph. The first photograph of a trip has a green border. The four kinds of frame take turns.
function buildFrames() {
  [...body.querySelectorAll('.kg-image-card.kg-width-wide img, .sg-clip.kg-width-wide video')].forEach((img, i) => {
    const w = Number(img.getAttribute('width'));
    const h = Number(img.getAttribute('height'));
    if (!w || !h) return;
    const frame = sketchFrame(w, h, FRAME_STYLES[i % FRAME_STYLES.length], rng(900 + i));
    const holder = document.createElement('span');
    holder.className = 'sg-season__frame';
    img.before(holder);
    holder.append(img);
    const svg = el('svg', {viewBox: `0 0 1000 ${frame.height}`, preserveAspectRatio: 'none', 'aria-hidden': 'true', translate: 'no'}, holder);
    el('path', {d: frame.d}, svg);
  });
}

// Puts a line drawing in the left margin of a trip, beside its first paragraph.
function buildDoodles() {
  for (const section of body.querySelectorAll('.sg-season__trip')) {
    const art = DOODLES[section.dataset.trip];
    const first = section.querySelector(':scope > p:not(.sg-season__facts)');
    if (!art || !first) continue;
    const holder = document.createElement('div');
    holder.className = 'sg-season__doodle';
    holder.setAttribute('aria-hidden', 'true');
    const id = `sg-wobble-${section.dataset.trip}`;
    holder.innerHTML = `<svg viewBox="0 0 200 170" translate="no"><filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${section.dataset.trip.length}"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter><g filter="url(#${id})">${art}</g></svg>`;
    first.before(holder);
  }
}

// The Ghost body holds a plain link to each trail page. With the script, each link becomes a ticket from the
// templates in the shell. Without the script, the plain links stay.
function buildTickets() {
  for (const para of body.querySelectorAll('.sg-season__trip > p')) {
    const links = [...para.querySelectorAll('a[href*="/links/trails/"]')];
    if (!links.length || !para.textContent.trim().startsWith('In the Savanna Guides app')) continue;
    const row = document.createElement('div');
    row.className = 'sg-season__tickets';
    for (const link of links) {
      const slug = link.getAttribute('href').replace(/\/+$/, '').split('/').pop();
      const template = root.querySelector(`.sg-season__ticket-template[data-trail="${CSS.escape(slug)}"]`);
      if (!template) continue;
      const ticket = template.content.firstElementChild.cloneNode(true);
      ticket.href = link.href;
      row.append(ticket);
    }
    if (row.children.length === links.length) para.replaceWith(row);
  }
}

// A film card is a link to YouTube with a still. A click loads the player in place.
function buildFilms() {
  for (const film of body.querySelectorAll('.sg-film[data-youtube]')) {
    const link = film.querySelector('a');
    if (!link) continue;
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(film.dataset.youtube)}?autoplay=1&rel=0`;
      frame.title = film.dataset.title || 'Film';
      frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.loading = 'lazy';
      link.replaceWith(frame);
      frame.focus();
    });
  }
}

// Short silent clips play while they are on screen. With reduced motion they do not play by themselves: the
// reader gets the controls of the browser.
function buildClips() {
  const videos = [...body.querySelectorAll('video[data-loop-video]')];
  if (!videos.length) return;
  for (const v of videos) {
    v.muted = true;
    v.defaultMuted = true;
    v.loop = true;
    v.playsInline = true;
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const play = (v) => {
    if (v.preload === 'none') v.preload = 'auto';
    const p = v.play();
    if (p) p.catch(() => {});
  };
  videos.forEach((v) => v.removeAttribute('controls'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) play(e.target); else e.target.pause();
    }), {rootMargin: '200px 0px'});
    videos.forEach((v) => io.observe(v));
  }
  // Some browsers block autoplay until the first touch.
  const nudge = () => {
    removeEventListener('pointerdown', nudge);
    for (const v of videos) {
      const r = v.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) play(v);
    }
  };
  addEventListener('pointerdown', nudge, {passive: true});
}

// The distance counter stays in the corner of the screen. Its number is the distance hiked up to the place
// that the reader has reached: it grows through each trip, to the running distance of that trip. When the
// distance row of the table of figures comes on screen, the counter moves into that row and a pencil ring
// stays round the figure.
function buildCounter() {
  const counter = root.querySelector('.sg-season__counter');
  const trips = [...body.querySelectorAll('.sg-season__trip')];
  if (!counter || !trips.length) return;
  const number = counter.querySelector('.sg-season__counter-number');
  const totals = runningTotals(season.trips);
  const rand = rng(77);
  // The outline of the counter: two loose rectangles, as a box drawn twice.
  counter.querySelector('path').setAttribute('d',
    pencilLine(6, 8, 154, 5, rand, {amp: 1.6, step: 40}) + pencilLine(154, 5, 156, 103, rand, {amp: 1.6, step: 40})
    + pencilLine(156, 103, 5, 105, rand, {amp: 1.6, step: 40}) + pencilLine(5, 105, 6, 8, rand, {amp: 1.6, step: 40})
    + pencilLine(3, 11, 157, 9, rand, {amp: 1.2, step: 50}) + pencilLine(9, 102, 9, 4, rand, {amp: 1.2, step: 50}));
  const target = body.querySelector('.sg-season__stats-total');
  let ring = null;
  if (target) {
    ring = el('svg', {class: 'sg-season__stats-ring', viewBox: '0 0 120 50', preserveAspectRatio: 'none', 'aria-hidden': 'true', translate: 'no'});
    el('path', {d: 'M14 27C10 10 44 3 70 5C98 7 116 14 112 28C108 43 74 47 48 45C24 43 8 38 12 22C15 12 30 7 46 6', pathLength: '1'}, ring);
    target.append(ring);
  }
  // The number is a row of digit wheels, as on a distance meter. Each wheel is a strip of 0 to 9 and one more 0, so
  // that a wheel can roll from 9 on to 0.
  number.textContent = '';
  const wheels = [100, 10, 1].map((place) => {
    const wheel = document.createElement('span');
    wheel.className = 'sg-season__counter-wheel';
    const strip = document.createElement('span');
    strip.className = 'sg-season__counter-strip';
    strip.textContent = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0';
    wheel.append(strip);
    number.append(wheel);
    return {place, wheel, strip};
  });
  const draw = (value) => {
    wheels.forEach(({place, wheel, strip}) => {
      // A wheel turns with the wheel on its right only while that wheel goes from 9 to 0.
      const turn = Math.floor(value / place) % 10 + Math.max(0, (value % place) - (place - 1));
      strip.style.transform = `translateY(${-turn / 11 * 100}%)`;
      wheel.classList.toggle('is-blank', place > 1 && value < place - 0.999);
    });
  };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = 0;
  let goal = 0;
  let from = 0;
  let began = 0;
  let rolling = false;
  const roll = (now) => {
    // The roll lasts longer for a long trip, within limits.
    const length = Math.min(1400, Math.max(700, Math.abs(goal - from) * 45));
    const t = Math.min(1, (now - began) / length);
    shown = from + (goal - from) * (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    draw(shown);
    rolling = t < 1;
    if (rolling) requestAnimationFrame(roll);
  };
  const count = (km) => {
    if (km === goal) return;
    goal = km;
    number.dataset.value = String(km);
    if (still) {
      shown = km;
      draw(km);
      return;
    }
    from = shown;
    began = performance.now();
    if (!rolling) {
      rolling = true;
      requestAnimationFrame(roll);
    }
  };
  number.dataset.value = '0';
  draw(0);
  counter.hidden = false;
  let docked = false;
  let queued = false;

  const update = () => {
    queued = false;
    const line = window.innerHeight * 0.62;
    // A trip joins the total when its heading comes up to the line. The number then rolls on by the distance of that trip.
    let km = 0;
    trips.forEach((trip, i) => {
      if (trip.getBoundingClientRect().top < line) km = totals[i].total;
    });
    count(km);
    const started = trips[0].getBoundingClientRect().top < line;
    const spot = target && target.getBoundingClientRect();
    const dock = Boolean(spot && spot.top < window.innerHeight * 0.8);
    counter.classList.toggle('is-shown', started && !dock);
    if (dock !== docked) {
      docked = dock;
      if (dock) {
        // Move towards the distance row while the counter fades.
        const own = counter.getBoundingClientRect();
        counter.style.setProperty('--dx', `${spot.left + spot.width / 2 - (own.left + own.width / 2)}px`);
        counter.style.setProperty('--dy', `${spot.top + spot.height / 2 - (own.top + own.height / 2)}px`);
      }
      counter.classList.toggle('is-docked', dock);
      target.classList.toggle('is-landed', dock);
    }
  };
  const request = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', request, {passive: true});
  window.addEventListener('resize', request);
  update();
}

if (body) {
  buildTrips();
  markUpright();
  buildRows();
  buildFrames();
  buildDoodles();
  buildTickets();
  buildFilms();
  buildClips();
  buildCounter();
  root.classList.add('is-ready');
}
