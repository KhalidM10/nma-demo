// Three illustrative demonstrations. None of them represent live NMA systems.
const SVGNS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent && parent.appendChild(n); return n; };

function whenVisible(node, cb) {
  const io = new IntersectionObserver(([e]) => cb(e.isIntersecting), { rootMargin: '100px' });
  io.observe(node);
}

/* ---------------- 01 network rerouting ---------------- */
function networkDemo(root, { reduced }) {
  const svg = root.querySelector('svg.net');
  const status = root.querySelector('.net-status');
  const NODES = [
    { id: 'A', x: 60, y: 190, label: 'Head office', fixed: true },
    { id: 'B', x: 200, y: 80, label: 'Node 01' }, { id: 'C', x: 200, y: 300, label: 'Node 02' },
    { id: 'D', x: 340, y: 50, label: 'Node 03' }, { id: 'E', x: 340, y: 190, label: 'Node 04' }, { id: 'F', x: 340, y: 330, label: 'Node 05' },
    { id: 'G', x: 480, y: 100, label: 'Node 06' }, { id: 'H', x: 480, y: 280, label: 'Node 07' },
    { id: 'I', x: 620, y: 190, label: 'Branch office', fixed: true },
  ];
  const EDGES = [['A', 'B'], ['A', 'C'], ['A', 'E'], ['B', 'D'], ['B', 'E'], ['C', 'E'], ['C', 'F'], ['D', 'G'], ['E', 'G'], ['E', 'H'], ['F', 'H'], ['G', 'I'], ['H', 'I'], ['G', 'H']];
  const byId = Object.fromEntries(NODES.map(n => [n.id, n]));
  const off = new Set();
  const gEdges = el('g', {}, svg), gPackets = el('g', {}, svg), gNodes = el('g', {}, svg);
  const edgeEls = EDGES.map(([a, b]) => el('line', { class: 'edge', x1: byId[a].x, y1: byId[a].y, x2: byId[b].x, y2: byId[b].y }, gEdges));
  NODES.forEach(n => {
    const g = el('g', { class: 'node' + (n.fixed ? ' fixed' : ''), transform: `translate(${n.x} ${n.y})` }, gNodes);
    el('circle', { class: 'halo', r: 22 }, g);
    el('circle', { class: 'core', r: n.fixed ? 11 : 13 }, g);
    if (!n.fixed) { el('path', { class: 'x', d: 'M-5 -5L5 5M5 -5L-5 5' }, g); }
    const t = el('text', { y: n.y > 300 ? -22 : 32, 'text-anchor': 'middle' }, g); t.textContent = n.label;
    if (!n.fixed) {
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
      const toggle = () => { off.has(n.id) ? (off.delete(n.id), flash(g)) : off.add(n.id); route(n); };
      g.addEventListener('click', toggle);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    }
    n.g = g;
  });
  const flash = g => { g.classList.remove('restored'); void g.getBBox(); g.classList.add('restored'); setTimeout(() => g.classList.remove('restored'), 1200); };
  const dist = (a, b) => Math.hypot(byId[a].x - byId[b].x, byId[a].y - byId[b].y);

  function shortest() {
    const D = {}, P = {}, Q = new Set(NODES.filter(n => !off.has(n.id)).map(n => n.id));
    Q.forEach(id => D[id] = Infinity); D.A = 0;
    while (Q.size) {
      let u = null; Q.forEach(id => { if (u === null || D[id] < D[u]) u = id; });
      if (D[u] === Infinity) break; Q.delete(u); if (u === 'I') break;
      EDGES.forEach(([a, b]) => { const v = a === u ? b : b === u ? a : null; if (v && Q.has(v)) { const alt = D[u] + dist(u, v); if (alt < D[v]) { D[v] = alt; P[v] = u; } } });
    }
    if (D.I === undefined || D.I === Infinity) return null;
    const path = ['I']; while (path[0] !== 'A') path.unshift(P[path[0]]); return path;
  }
  let path = [], pts = [], len = 0, prevPath = null;
  const names = p => p.slice(1, -1).map(id => byId[id].label).join(' → ');
  function route(changed) {
    path = shortest() || [];
    const onRoute = new Set(path);
    const routeEdges = new Set(); for (let i = 0; i < path.length - 1; i++) routeEdges.add([path[i], path[i + 1]].sort().join());
    EDGES.forEach(([a, b], i) => {
      const e = edgeEls[i];
      e.classList.toggle('route', routeEdges.has([a, b].sort().join()));
      e.classList.toggle('down', off.has(a) || off.has(b));
    });
    NODES.forEach(n => { n.g.classList.toggle('off', off.has(n.id)); n.g.classList.toggle('on-route', onRoute.has(n.id)); if (!n.fixed) { n.g.setAttribute('aria-pressed', String(!off.has(n.id))); n.g.setAttribute('aria-label', `${n.label}, ${off.has(n.id) ? 'offline' : 'online'}${onRoute.has(n.id) ? ', carrying traffic' : ''}. Select to ${off.has(n.id) ? 'restore' : 'take offline'}.`); } });
    pts = path.map(id => byId[id]); len = 0; for (let i = 0; i < pts.length - 1; i++) len += dist(path[i], path[i + 1]);
    if (!changed) status.innerHTML = `Traffic is travelling via <b>${names(path)}</b>. Every intermediate node can be taken offline.`;
    else if (!path.length) status.innerHTML = `<span class="warn">No route left between the two offices.</span> This is why real networks are planned with redundant paths: one more link would keep the offices connected.`;
    else if (off.has(changed.id)) status.innerHTML = `${changed.label} is offline. ${prevPath && prevPath.includes(changed.id) ? 'The connection <b>rerouted automatically</b>' : 'It was not on the active route, so traffic carries on'} via <b>${names(path)}</b>.`;
    else status.innerHTML = `${changed.label} is back online. ${path.includes(changed.id) ? 'Traffic has returned to the shortest route' : 'The active route stays the same'}: <b>${names(path)}</b>.`;
    prevPath = path.slice();
  }
  root.querySelector('[data-net-reset]').addEventListener('click', () => { const was = [...off]; off.clear(); was.forEach(id => flash(byId[id].g)); route(was.length ? byId[was[0]] : null); });
  const packets = [0, 1, 2, 3].map(() => el('circle', { class: 'packet', r: 4 }, gPackets));
  let t0 = performance.now(), visible = false;
  function at(d) {
    for (let i = 0; i < pts.length - 1; i++) { const s = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); if (d <= s) { const k = d / s; return [pts[i].x + (pts[i + 1].x - pts[i].x) * k, pts[i].y + (pts[i + 1].y - pts[i].y) * k]; } d -= s; }
    return [pts.at(-1).x, pts.at(-1).y];
  }
  function tick(now) {
    if (visible) {
      const sp = reduced() ? 60 : 160;
      packets.forEach((p, i) => {
        if (!path.length) { p.setAttribute('opacity', 0); return; }
        const d = (((now - t0) / 1000) * sp + (i * len) / packets.length) % len;
        const [x, y] = at(d); p.setAttribute('cx', x); p.setAttribute('cy', y); p.setAttribute('opacity', 1);
      });
    }
    requestAnimationFrame(tick);
  }
  whenVisible(root, v => visible = v);
  route(null); requestAnimationFrame(tick);
}

/* ---------------- 02 layered security ----------------
   The simulation itself runs in the 3D shield behind the text (scene.js); this drives the layers
   and reports the illustrative exposure. */
function securityDemo(root, { onChange }) {
  const status = root.querySelector('.sec-status');
  const btns = [...root.querySelectorAll('.layer')];
  const BLOCK = [0.5, 0.45, 0.4, 0.5];
  const on = [true, true, true, true];
  btns.forEach((b, i) => b.addEventListener('click', () => { on[i] = !on[i]; b.setAttribute('aria-pressed', String(on[i])); report(); onChange && onChange(on.slice()); }));
  function report() {
    const n = on.filter(Boolean).length;
    const reach = on.reduce((p, v, i) => p * (v ? 1 - BLOCK[i] : 1), 1);
    status.innerHTML = n === 0
      ? `<span class="warn">Every layer is off.</span> Each simulated attempt reaches the core.`
      : `<b>${n} of 4</b> layers on. In this simulation about <b>${Math.round(reach * 100)}%</b> of attempts reach the core${n < 4 ? '. Each layer you add cuts that further.' : ', against 100% with no layers.'}`;
  }
  report();
}

/* ---------------- 03 application architecture ---------------- */
function archDemo(root, { reduced, onChange }) {
  const mods = [...root.querySelectorAll('.mod')], links = [...root.querySelectorAll('.pipe')];
  const explain = root.querySelector('.arch__explain'), log = root.querySelector('.arch__log');
  const send = root.querySelector('[data-arch-send]'), all = root.querySelector('[data-arch-all]');
  const NAME = ['Interface', 'Application', 'API', 'Database'];
  const INFO = [
    'What people see and touch: the web and mobile screens where customers or staff make requests.',
    'The business logic. It decides what should happen with each request: check it, calculate it and apply your rules.',
    'The agreed way for systems to talk. It lets the application exchange data safely with databases, payment providers and partner platforms.',
    'Where information lives: stored, structured and ready to retrieve whenever the business needs it.',
  ];
  const STEPS = [
    [0, 'Interface: a customer submits an order'], [1, 'Application: the order is checked against business rules'],
    [2, 'API: a secure request goes to the data layer'], [3, 'Database: the order is stored and confirmed'],
    [2, 'API: the confirmation travels back'], [1, 'Application: the response is prepared'], [0, 'Interface: the customer sees a confirmation'],
  ];
  const active = [false, false, false, false];
  let busy = false;
  const emit = request => onChange && onChange({ active: active.slice(), request });
  function sync() {
    mods.forEach((m, i) => m.setAttribute('aria-pressed', String(active[i])));
    links.forEach((l, i) => l.classList.toggle('live', active[i] && active[i + 1]));
    const ready = active.every(Boolean); send.disabled = !ready || busy;
    all.disabled = ready;
    emit(null);
  }
  mods.forEach((m, i) => m.addEventListener('click', () => {
    if (busy) return;
    active[i] = !active[i];
    const next = active.findIndex(a => !a);
    explain.innerHTML = `<b>${NAME[i]}</b> ${active[i] ? 'on' : 'off'}. ${INFO[i]}` + (next === -1 ? ' <br><br>All four layers are connected. Send a request to follow it through the system.' : '');
    sync();
  }));
  all.addEventListener('click', () => { active.fill(true); explain.innerHTML = '<b>All layers on.</b> The interface, application, API and database are connected. Send a request to follow it through the system.'; sync(); });
  send.addEventListener('click', async () => {
    busy = true; sync(); log.innerHTML = '';
    const wait = ms => new Promise(r => setTimeout(r, reduced() ? ms * 0.5 : ms));
    for (let s = 0; s < STEPS.length; s++) {
      const [mi, text] = STEPS[s];
      mods.forEach(m => m.classList.remove('hit')); links.forEach(l => l.classList.remove('fwd', 'back'));
      mods[mi].classList.add('hit');
      if (s > 0) { const prev = STEPS[s - 1][0]; const li = Math.min(prev, mi); links[li].classList.add(mi > prev ? 'fwd' : 'back'); }
      log.querySelectorAll('li').forEach(li => li.classList.remove('now'));
      const li = document.createElement('li'); li.className = 'now'; li.textContent = `${String(s + 1).padStart(2, '0')} ${text}`; log.appendChild(li);
      explain.innerHTML = `<b>${NAME[mi]}</b> ${INFO[mi]}`;
      emit(s / (STEPS.length - 1));
      await wait(900);
    }
    mods.forEach(m => m.classList.remove('hit')); links.forEach(l => l.classList.remove('fwd', 'back'));
    explain.innerHTML = '<b>Round trip complete.</b> One request crossed all four layers and came back. Most business software follows this same pattern, at very different scales.';
    busy = false; sync();
  });
  sync();
}

export function initDemos({ reduced, onSecurity, onArch }) {
  const n = document.getElementById('network-demo'); if (n) networkDemo(n, { reduced });
  const s = document.getElementById('security-demo'); if (s) securityDemo(s, { onChange: onSecurity });
  const a = document.getElementById('arch-demo'); if (a) archDemo(a, { reduced, onChange: onArch });
}
