import { initUI } from './ui.js';
import { initDemos } from './demos.js';

const root = document.documentElement;
root.classList.add('js');
let reducedPref = matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('nma-reduce-motion') === '1';
if (reducedPref) root.classList.add('reduce-motion');
const reduced = () => reducedPref;

let scene = null;
const pending = { chapter: 0, sec: null, arch: null };

const ui = initUI({
  reduced,
  onPartnerHover: i => scene && scene.highlightPartner(i),
  onReduceToggle: v => {
    reducedPref = v; root.classList.toggle('reduce-motion', v);
    localStorage.setItem('nma-reduce-motion', v ? '1' : '0');
    scene && scene.setReduced(v);
  },
});

initDemos({
  reduced,
  onSecurity: f => { pending.sec = f; scene && scene.setSecurity(f); },
  onArch: s => { pending.arch = s; scene && scene.setArch(s); },
});

// ---------- scroll → chapter (continuous float 0..5)
// Each [data-transit] block is the stretch of scroll where the camera travels between chapters.
let transits = [];
function measure() {
  transits = [...document.querySelectorAll('[data-transit]')].map(n => {
    const r = n.getBoundingClientRect();
    return { i: +n.dataset.transit, top: r.top + scrollY, h: r.height };
  }).sort((a, b) => a.i - b.i);
}
function chapterFromScroll() {
  const y = scrollY + innerHeight * 0.5;
  let c = 0;
  for (const t of transits) {
    if (y >= t.top + t.h) c = t.i + 1;
    else { if (y > t.top) c = t.i + (y - t.top) / t.h; break; }
  }
  return Math.min(5, c);
}
function onScroll() {
  const c = chapterFromScroll(); pending.chapter = c;
  ui.setChapter(c); scene && scene.setChapter(c);
}
measure(); onScroll();
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { measure(); onScroll(); });
addEventListener('load', () => { measure(); onScroll(); });
new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);

addEventListener('pointermove', e => {
  scene && scene.setPointer((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
}, { passive: true });

// ---------- WebGL universe (progressive: the page works without it)
function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch { return false; }
}
document.fonts && document.fonts.ready.then(() => { ui.setProgress(0.35); measure(); onScroll(); });
if (webglOK()) {
  import('./scene.js').then(({ createScene }) => {
    ui.setProgress(0.6);
    scene = createScene(document.getElementById('webgl'), { reduced: reducedPref });
    scene.setChapter(pending.chapter);
    if (pending.sec) scene.setSecurity(pending.sec);
    if (pending.arch) scene.setArch(pending.arch);
    scene.start(() => ui.hideLoader());
    // the location map and footer cover the canvas: stop rendering while they fill the screen
    const loc = document.querySelector('.location');
    if (loc) new IntersectionObserver(([e]) => scene.setPaused(e.boundingClientRect.top <= 0 && e.isIntersecting || e.boundingClientRect.bottom < 0), { threshold: [0, 0.01, 1] }).observe(loc);
  }).catch(err => {
    console.warn('3D scene unavailable, continuing without it.', err);
    document.body.classList.add('no-webgl'); ui.hideLoader();
  });
} else {
  document.body.classList.add('no-webgl'); ui.hideLoader();
}
