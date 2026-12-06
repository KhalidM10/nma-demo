// Interface layer: logo loader, menu overlay, reveals, progress, partner showcase, map lazy-load.
import { LOGO_DATA } from './logo-data.js';


export function initUI({ reduced, onPartnerHover, onReduceToggle }) {
  const root = document.documentElement;

  // ---------- loader: the logo draws itself, then the page is revealed
  const loader = document.getElementById('loader');
  const logoBox = loader.querySelector('[data-loader-logo]');
  logoBox.innerHTML = `<svg viewBox="${LOGO_DATA.viewBox}" role="img" aria-label="NMA Solutions Limited">
    <path class="lp-body" fill-rule="evenodd" d="${LOGO_DATA.symbolPath}"/>
    <path class="lp-accent" d="${LOGO_DATA.accentPath}"/>
    <path class="lp-word" fill-rule="evenodd" d="${LOGO_DATA.wordPath}"/></svg>`;
  const bodyPath = logoBox.querySelector('.lp-body');
  try { bodyPath.style.setProperty('--len', Math.ceil(bodyPath.getTotalLength())); } catch { bodyPath.style.setProperty('--len', 6000); }
  root.classList.add('loading');
  const t0 = performance.now();
  const MIN = reduced() ? 0 : 2600; // let the mark finish drawing
  requestAnimationFrame(() => loader.classList.add('go'));

  let loaded = false;
  const setProgress = () => {}; // kept for main.js; the loader shows only the logo
  const hideLoader = () => {
    if (loaded) return;
    const wait = Math.max(0, MIN - (performance.now() - t0));
    setTimeout(() => {
      if (loaded) return; loaded = true;
      loader.classList.add('done'); root.classList.remove('loading');
      document.querySelectorAll('[data-hero]').forEach((n, i) => setTimeout(() => n.classList.add('in'), reduced() ? 0 : 350 + i * 160));
      setTimeout(() => loader.remove(), 1400);
    }, wait);
  };
  setTimeout(hideLoader, 7000); // never hold content back for long

  // ---------- menu overlay
  const menuBtn = document.querySelector('.menu-btn');
  const menu = document.getElementById('menu');
  const label = menuBtn.querySelector('.menu-btn__label');
  let menuOpen = false, hideT;
  const focusables = () => [...menu.querySelectorAll('a, button')];
  function setMenu(open) {
    if (open === menuOpen) return; menuOpen = open;
    clearTimeout(hideT);
    menuBtn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close' : 'Menu';
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('menu-open')));
      setTimeout(() => focusables()[0]?.focus({ preventScroll: true }), 300);
    } else {
      root.classList.remove('menu-open');
      hideT = setTimeout(() => { menu.hidden = true; }, reduced() ? 0 : 900);
    }
  }
  menuBtn.addEventListener('click', () => setMenu(!menuOpen));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => {
    if (!menuOpen) return;
    if (e.key === 'Escape') { setMenu(false); menuBtn.focus(); }
    if (e.key === 'Tab') { // trap focus between the menu button and the menu
      const f = [menuBtn, ...focusables()], i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });

  const header = document.querySelector('.site-header');
  addEventListener('scroll', () => header.classList.toggle('scrolled', scrollY > 60), { passive: true });

  // ---------- reveals
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(n => io.observe(n));

  // ---------- progress indicator + current menu item
  const progBar = document.querySelector('.progress b');
  const menuLinks = [...menu.querySelectorAll('.menu__nav a')];
  let lastActive = -1;
  function setChapter(c) {
    progBar.style.transform = `scaleY(${(c / 5).toFixed(4)})`;
    const a = Math.round(c);
    if (a === lastActive) return; lastActive = a;
    menuLinks.forEach((l, i) => l.toggleAttribute('aria-current', i === a));
  }

  // ---------- partner showcase: pinned stage, one partner per stretch of scroll, synced to the 3D hall
  const show = document.querySelector('[data-showcase]');
  if (show) {
    const slides = [...show.querySelectorAll('.pslide')], tabs = [...show.querySelectorAll('[data-goto]')];
    const n = slides.length; let cur = -1, inView = false;
    const geom = () => { const r = show.getBoundingClientRect(); return { top: r.top + scrollY, span: r.height - innerHeight }; };
    function setSlide(i) {
      if (i === cur) return;
      slides.forEach((sl, k) => { sl.classList.toggle('on', k === i); sl.classList.toggle('out', k !== i && k === cur); sl.inert = k !== i; });
      tabs.forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      cur = i;
    }
    function onShowScroll() {
      const { top, span } = geom();
      const p = Math.min(1, Math.max(0, (scrollY - top) / span));
      const x = p * n, i = Math.min(n - 1, Math.floor(x));
      setSlide(i);
      slides[i].style.setProperty('--lp', (x - i).toFixed(3));
      tabs.forEach((t, k) => t.style.setProperty('--fill', Math.min(1, Math.max(0, x - k)).toFixed(3)));
      const r = show.getBoundingClientRect(), vis = r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5;
      if (vis) onPartnerHover(i); else if (inView) onPartnerHover(-1);
      inView = vis;
    }
    tabs.forEach((t, k) => t.addEventListener('click', () => {
      const { top, span } = geom();
      scrollTo({ top: top + span * ((k + 0.5) / n), behavior: reduced() ? 'auto' : 'smooth' });
    }));
    setSlide(0); onShowScroll();
    addEventListener('scroll', onShowScroll, { passive: true });
    addEventListener('resize', onShowScroll);
  }

  // ---------- map: loads only when the location section approaches
  const mapEl = document.getElementById('map');
  if (mapEl) {
    const mio = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      mio.disconnect();
      import('./map.js').then(m => m.initMap(mapEl, { reduced })).catch(err => {
        console.warn('Map unavailable', err);
        mapEl.innerHTML = '<p class="map__fallback mono">Map unavailable. Use the directions link.</p>';
      });
    }, { rootMargin: '800px 0px' });
    mio.observe(mapEl);
  }

  // ---------- reduce-motion toggle and review mode
  const mt = document.querySelector('[data-motion-toggle]');
  const syncMt = () => { mt.setAttribute('aria-pressed', String(reduced())); mt.textContent = reduced() ? 'Restore motion' : 'Reduce motion'; };
  mt.addEventListener('click', () => { onReduceToggle(!reduced()); syncMt(); });
  syncMt();
  if (new URLSearchParams(location.search).has('review')) document.body.classList.add('review-mode');
  const y = document.querySelector('[data-year]'); if (y) y.textContent = new Date().getFullYear();

  return { hideLoader, setChapter, setProgress };
}
