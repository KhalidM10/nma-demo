(() => {
'use strict';
/* ───────── helpers ───────── */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const win = (x, a, b) => clamp((x - a) / (b - a)), ss = (a, b, x) => { x = win(x, a, b); return x * x * (3 - 2 * x); };
const out = t => 1 - (1 - t) ** 3, lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
let vw = innerWidth, vh = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2.5);
const C = { ink: [36, 22, 13] };
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const fit = cv => { const w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * dpr), H = Math.round(h * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; };
const rect = e => e.getBoundingClientRect(), fmt = n => n.toLocaleString('en');

/* glyph-by-glyph text sampling: finds where every letter really sits, whatever the wrap or tracking */
function glyphs(el, q, step, pad = 0) {
  const R0 = rect(el), cs = getComputedStyle(el), c = document.createElement('canvas'), ls = parseFloat(cs.letterSpacing) || 0; c.width = Math.ceil((R0.width + pad * 2) * q); c.height = Math.ceil((R0.height + 24) * q);
  const x = c.getContext('2d', { willReadFrequently: true }); x.scale(q, q); x.font = `${cs.fontWeight} ${cs.fontSize} "Hepta Slab",Rockwell,Georgia,serif`;
  const m = x.measureText('Mg'), fs = parseFloat(cs.fontSize), asc = m.fontBoundingBoxAscent || fs * .9, dsc = m.fontBoundingBoxDescent || fs * .22, tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), g = document.createRange();
  for (let n; n = tw.nextNode();) for (let i = 0; i < n.data.length; i++) { const ch = n.data[i]; if (!ch.trim()) continue; g.setStart(n, i); g.setEnd(n, i + 1); const b = g.getBoundingClientRect(); if (!b.width) continue; const mw = x.measureText(ch).width || 1; x.save(); x.translate(b.left - R0.left, b.top - R0.top + (b.height - asc - dsc) / 2 + asc); x.scale((b.width - ls) / mw, 1); x.fillText(ch, 0, 0); x.restore(); }
  const d = x.getImageData(0, 0, c.width, c.height).data, a = [];
  for (let y = 0; y < c.height; y += step) for (let X = 0; X < c.width; X += step) if (d[((y | 0) * c.width + (X | 0)) * 4 + 3] > 110) a.push(X / q + (Math.random() - .5) * .7, y / q + (Math.random() - .5) * .7, Math.random(), Math.random());
  return [a, R0.width, R0.height];
}

/* ───────── the burning edge: its own small shader ───────── */
const Burn = (() => {
  const cv = $('#burn'), gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return { cv, draw() {} };
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 q;varying vec2 u;void main(){u=q*.5+.5;gl_Position=vec4(q,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform vec2 S;uniform float T,P;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(.8,.6,-.6,.8)*p*2.03+1.7;a*=.5;}return s;}
void main(){vec2 x=u*S;float e=S.y*(.24+.30*P)+(fbm(vec2(x.x*.0085,3.+P*.6))-.5)*105.+(fbm(vec2(x.x*.045,x.y*.02+P*2.))-.5)*34.+(n(x*.22)-.5)*6.;
 float d=e-x.y,w=fbm(x*.028+4.);
 vec3 pa=vec3(.918,.847,.690);vec3 c=mix(vec3(.055,.025,.045),vec3(.33,.13,.09),smoothstep(1.,14.+14.*w,d));c=mix(c,vec3(.64,.45,.25),smoothstep(8.+10.*w,34.+26.*w,d));c=mix(c,pa,smoothstep(26.+30.*w,92.+50.*w,d));
 float a=smoothstep(-.9,.9,d);
 float hot=smoothstep(.36,.66,fbm(vec2(x.x*.016-T*.22,T*.42+x.y*.01)));
 float ln=exp(-d*d/5.)*(.35+1.1*hot),gl=exp(-abs(d+2.)/13.)*hot*.55,fa=exp(-max(-d,0.)/46.)*hot*.20*step(d,0.);
 float cr=smoothstep(.60,.72,fbm(x*.11+vec2(T*.12,0.)))*exp(-max(d,0.)/11.)*step(0.,d)*hot;
 vec3 em=vec3(1.,.74,.34)*ln+vec3(1.,.34,.07)*(gl+fa+cr*.8);
 float sp=0.;for(int i=0;i<3;i++){float f=float(i);vec2 q=vec2(x.x+sin(x.y*.035+T*1.1+f*2.)*9.-T*10.,x.y-T*(34.+16.*f))/vec2(58.+14.*f,74.);vec2 id=floor(q),g=fract(q)-.5;float rr=h2(id+f*7.);vec2 o=(vec2(h2(id+3.1),h2(id+5.7))-.5)*.7;float ds=length((g-o)*vec2(58.,74.));sp+=step(.62,rr)*smoothstep(1.9,.2,ds)*(.6+.4*sin(T*9.+rr*40.));}
 sp*=exp(min(d,0.)/95.)*step(d,4.);em+=vec3(1.,.55,.18)*sp;
 gl_FragColor=vec4(c*a+em,clamp(a+dot(em,vec3(.15)),0.,1.));}`));
  gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p)); gl.useProgram(p); const U = k => gl.getUniformLocation(p, k), uS = U('S'), uT = U('T'), uP = U('P');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return { cv, draw(T, P) { const k = Math.min(dpr, 1.6), w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * k), H = Math.round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); } gl.uniform2f(uS, w, h); gl.uniform1f(uT, T); gl.uniform1f(uP, P); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
})();

/* ───────── sand settling into the paragraph, line by line ───────── */
const Say = (() => {
  const el = $('#say'); el.innerHTML = el.textContent.split(' ').map(w => `<w>${w}</w>`).join(' '); const ws = $$('w', el), cv = document.createElement('canvas'); let P = null, W = 1, H = 1, wp = [], last = -1;
  function build() { const o = ws.map(w => w.style.opacity); ws.forEach(w => w.style.opacity = 1); const R = rect(el), [a, w, h] = glyphs(el, 1.5, vw > 900 ? 2.2 : 1.7); P = a; W = w; H = h; wp = ws.map(e => { const b = rect(e); return [(b.left + b.width * .5 - R.left) / W, (b.top + b.height * .5 - R.top) / H]; }); ws.forEach((w, i) => w.style.opacity = o[i]); if (!cv.isConnected) { cv.setAttribute('aria-hidden', 'true'); el.append(cv); } cv.style.width = W + 120 + 'px'; cv.style.height = H + 60 + 'px'; last = -1; }
  const at = (f, nx, ny, z) => win(f * 1.62 - ny * 1.05 - nx * .22 - z * .10, 0, .25);
  return { el, build, draw(T) {
    if (!P) return; const r = rect(el); if (r.top > vh || r.bottom < -40) return; const f = RM ? 1 : win(vh * .93 - r.top, 0, r.height * .85 + vh * .30); if (Math.abs(f - last) < .0004 && (f >= 1 || f <= 0)) return; last = f;
    ws.forEach((w, i) => w.style.opacity = mix(.13, 1, ss(.75, 1, at(f, wp[i][0], wp[i][1], 1))).toFixed(2));
    const k = Math.min(dpr, 2), cw = Math.round((W + 120) * k), ch = Math.round((H + 60) * k); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W + 120, H + 60); x.fillStyle = '#5a3616';
    for (let i = 0; i < P.length; i += 4) { const p = at(f, P[i] / W, P[i + 1] / H, P[i + 2]); if (p <= .02 || p >= 1) continue; const e = out(p), q = 1 - e, z = P[i + 3]; x.globalAlpha = Math.min(1, p * 3) * (p > .85 ? (1 - p) / .15 : 1); x.fillRect(60 + P[i] - q * (50 + 190 * z) + Math.sin(z * 50 + T * 2) * q * 10, 30 + P[i + 1] + (P[i + 2] - .5) * q * 64, 1.25, 1.25); } x.globalAlpha = 1;
  } };
})();

/* ───────── ink renderer: 3D faces, far to near ───────── */
function Ink(ctx, cam) {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const P = p => { const x = p[0] * cy + p[2] * sy, z = -p[0] * sy + p[2] * cy, d = z * cp - p[1] * sp, k = 1 / (1 + d * (cam.persp || 0)); return [cam.cx + x * cam.s * k, cam.cyy - (p[1] * cp + z * sp) * cam.s * k, d]; };
  let L = []; const face = (v, o) => { const q = v.map(P); let d = 0; for (const a of q) d += a[2]; L.push({ q, d: d / q.length + (o.bias || 0), o }); };
  const flush = () => { L.sort((a, b) => b.d - a.d); for (const { q, o } of L) { ctx.globalAlpha = o.a ?? 1; ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (o.f) { ctx.closePath(); ctx.fillStyle = o.f; ctx.fill(); } if (o.s) { ctx.setLineDash(o.dash || []); ctx.lineWidth = o.w || 1; ctx.strokeStyle = o.s; ctx.stroke(); } } ctx.globalAlpha = 1; ctx.setLineDash([]); L = []; };
  const solid = (V, F, tone, o = {}) => { const c = V.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]).map(x => x / V.length); for (const f of F) { const a = V[f[0]], b = V[f[1]], d = V[f[2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const m = Math.hypot(...n) || 1; n = n.map(x => x / m); if (n[0] * (a[0] - c[0]) + n[1] * (a[1] - c[1]) + n[2] * (a[2] - c[2]) < 0) n = n.map(x => -x); const nz = -n[0] * sy + n[2] * cy; if (nz * cp - n[1] * sp > -.001) continue; face(f.map(i => V[i]), { f: rgb(tone(clamp(.46 + n[1] * .5 - n[0] * .30 + n[2] * .12))), s: o.s, w: o.w || 1, a: o.a, bias: o.bias }); } };
  const BF = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const box = (x, y, z, w, h, d, tone, o) => solid([[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2], [x - w / 2, y + h, z - d / 2], [x + w / 2, y + h, z - d / 2], [x + w / 2, y + h, z + d / 2], [x - w / 2, y + h, z + d / 2]], BF, tone, o);
  const drum = (x, z, y0, y1, r0, r1, n, tone, o) => { const V = []; for (const [y, r] of [[y0, r0], [y1, r1]]) for (let i = 0; i < n; i++) { const a = i / n * TAU; V.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]); } const F = [[...Array(n).keys()].map(i => i + n)]; for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, (i + 1) % n + n, i + n]); solid(V, F, tone, o); };
  return { P, face, flush, solid, box, drum };
}
const tones = (dark, light) => l => [mix(dark[0], light[0], l), mix(dark[1], light[1], l), mix(dark[2], light[2], l)];

/* ───────── NMA's logo, redrawn as geometry ───────── */
const LOGO = {
  s1: [[77,339],[239,216],[374,321],[374,258],[520,141],[627,213],[627,310],[525,391],[525,250],[321,416],[201,321],[201,513],[77,610]],
  s2: [[487,325],[487,422],[274,597],[149,597]],
  s3: [[708,289],[818,597],[713,597],[694,550],[520,550],[480,597],[338,597]], s3h: [[642,409],[680,501],[562,501]],
  g: [[627,213],[744,122],[826,122],[801,187],[627,310]],
  N: [[863,156],[957,156],[1107,338],[1107,156],[1202,156],[1202,467],[1102,467],[953,289],[953,467],[863,467]],
  M: [[1252,156],[1340,156],[1454,310],[1568,156],[1660,156],[1660,467],[1568,467],[1568,296],[1454,452],[1340,296],[1340,467],[1252,467]],
  A: [[1833,156],[1919,156],[2087,467],[1979,467],[1952,416],[1805,416],[1781,467],[1678,467]], Ah: [[1876,254],[1922,351],[1834,351]]
};
const pd = (...ks) => ks.map(k => 'M' + LOGO[k].map(p => p.join(' ')).join('L') + 'Z').join(''), MARK = pd('s1', 's2', 's3', 's3h'), WORD = pd('N', 'M', 'A', 'Ah'), GREEN = pd('g');
$$('[data-logo]').forEach(s => { s.setAttribute('viewBox', s.dataset.logo === 'mark' ? '70 115 765 500' : '70 115 2025 500'); s.innerHTML = `<path d="${MARK}${s.dataset.logo === 'mark' ? '' : WORD}" fill="currentColor" fill-rule="evenodd"/><path d="${GREEN}" class="gr"/>${s.dataset.logo === 'mark' ? '' : `<path d="${s.dataset.sub || ''}" fill="currentColor"/>`}`; });
const G = window.GLYPHS || {}, gp = {}; for (const k in G) gp[k] = new Path2D(G[k][2]);
$$('svg[data-g]').forEach(s => { const g = G[s.dataset.g]; if (!g) return; s.setAttribute('viewBox', `0 0 ${g[0]} ${g[1]}`); s.innerHTML = `<path d="${g[2]}"/>`; });

/* ───────── papyrus fibre and a star field, each drawn once ───────── */
function textures() {
  const S = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S * 2; const x = c.getContext('2d'); x.scale(2, 2); return [c, x]; }, put = (c, v) => c.toBlob(b => b && document.documentElement.style.setProperty(v, `url(${URL.createObjectURL(b)})`)); let [c, x] = mk(), r = rng(19);
  const strand = (hz) => { const p = r() * S, l = 60 + r() * 300, a = r() * S, w = .5 + r() * 1.6, dk = r() < .55; x.strokeStyle = dk ? `rgba(120,78,34,${.03 + r() * .085})` : `rgba(255,246,214,${.06 + r() * .16})`; x.lineWidth = w; for (const o of [-S, 0, S]) { x.beginPath(); if (hz) { x.moveTo(a + o, p); x.quadraticCurveTo(a + l / 2 + o, p + (r() - .5) * 3, a + l + o, p); } else { x.moveTo(p, a + o); x.quadraticCurveTo(p + (r() - .5) * 3, a + l / 2 + o, p, a + l + o); } x.stroke(); } };
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(150,104,48,${.02 + r() * .035})`; x.fillRect(Math.floor(i * S / 40), 0, 2 + r() * 9, S); } for (let i = 0; i < 620; i++) strand(i % 3 > 0); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(96,58,22,${r() * .22})`; x.fillRect(r() * S, r() * S, 1 + r() * 3, .8); } put(c, '--fib');
  [c, x] = mk(); for (let i = 0; i < 150; i++) { const a = r(); x.fillStyle = `rgba(255,236,200,${.12 + a * a * .75})`; const q = .5 + a * a * 1.1; x.beginPath(); x.arc(r() * S, r() * S, q, 0, TAU); x.fill(); } put(c, '--stars');
}

/* ───────── the torchlit wall: WebGL ───────── */
const Wall = (() => {
  const cv = $('#wall'), h1 = $('#h1'), gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) { h1.style.opacity = 1; return { draw() {}, size() {}, text() {}, carve() {} }; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f, at) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); at.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const wall = prog('attribute vec2 q;varying vec2 u;void main(){u=q*.5+.5;gl_Position=vec4(q,0.,1.);}', `precision highp float;varying vec2 u;uniform vec2 S,L;uniform vec3 D;uniform vec4 BX;uniform float T,SC,BIG,HOT;uniform sampler2D hm,pm,bh,bp;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(.8,.6,-.6,.8)*p*2.03+1.7;a*=.5;}return s;}
void main(){vec2 P=vec2(u.x,1.-u.y)*S,W=P+vec2(0.,SC),w=W/512.;float e=1.1/1024.;
 float h=texture2D(hm,w).r;vec2 g=vec2(texture2D(hm,w+vec2(e,0.)).r-texture2D(hm,w-vec2(e,0.)).r,texture2D(hm,w+vec2(0.,e)).r-texture2D(hm,w-vec2(0.,e)).r);
 vec4 pt=texture2D(pm,w);float metal=0.,glow=0.;
 if(BIG>.5){vec2 q=(P-BX.xy)/BX.zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec2 b=vec2(1.4/1024.,1.4/512.);float k=texture2D(bh,q).r;vec2 gb=vec2(texture2D(bh,q+vec2(b.x,0.)).r-texture2D(bh,q-vec2(b.x,0.)).r,texture2D(bh,q+vec2(0.,b.y)).r-texture2D(bh,q-vec2(0.,b.y)).r);vec4 bt=texture2D(bp,q);float pl=smoothstep(.0,.10,q.x)*smoothstep(1.,.90,q.x)*smoothstep(0.,.14,q.y)*smoothstep(1.,.86,q.y);g=mix(g,gb*1.5,pl);h=mix(h,k,pl);pt=mix(vec4(0.),bt,bt.a);metal=bt.a;glow=bt.a*step(bt.r,.4);}}
 vec2 Wr=mat2(.8,.6,-.6,.8)*W;float ns=fbm(W*.018),gn=.5*n(Wr*.42)+.3*n(W*.83+3.)+.2*n(Wr*1.7);vec3 al=mix(vec3(.47,.33,.215),vec3(.74,.565,.375),ns)*(.84+.22*gn)*mix(.5,1.,h);
 float wear=smoothstep(.30,.62,fbm(W*.05+9.));al=mix(al,pt.rgb,pt.a*mix(.62+.36*wear,.94,metal));
 vec3 N=normalize(vec3(-g*2.7-(.6*vec2(n(Wr*.14),n(W*.14+7.))+.4*vec2(n(W*.33),n(Wr*.33+5.))-.5)*.36*(1.-.55*metal),1.));
 vec2 dl=L-P;float d=length(dl);vec3 l=normalize(vec3(dl,74.*max(1.,S.x/900.)));
 float fl=.90+.16*(n(vec2(T*7.,1.))-.5)+.05*sin(T*17.);
 float at=fl*2.25/(1.+d*d/(21000.*max(1.,S.x*S.x/420000.))),df=max(dot(N,l),0.),sp=pow(max(dot(N,normalize(l+vec3(0.,0.,1.))),0.),mix(30.,14.,metal));
 float dm=mix(D.z,1.,smoothstep(D.x,D.y,P.y));
 vec3 c=al*(vec3(.085,.066,.056)+vec3(1.,.665,.365)*at*df*dm)+vec3(1.,.76,.45)*sp*at*dm*mix(.07,.55,metal);
 c+=vec3(.026,.016,.010)+metal*pt.rgb*.11+glow*pt.rgb*(.10+.35*at*dm);
 c+=vec3(1.,.50,.18)*exp(-d*d/2600.)*.20*HOT;
 vec2 f=vec2(P.x-L.x,L.y+8.-P.y);float y=f.y/84.;
 if(y>-.8&&y<1.1&&abs(f.x)<44.){float wb=(fbm(vec2(f.x*.045,f.y*.04-T*2.5))-.5)*30.*clamp(y,0.,1.),wd=19.*sqrt(clamp(y*3.4,0.,1.))*pow(clamp(1.-y,0.,1.),.75);
  float b=(1.-smoothstep(wd*.1,wd+.6,abs(f.x+wb)))*step(0.,y)*step(y,.97)*step(.3,wd);float in2=abs(f.x+wb)/max(wd,1.);vec3 fc=mix(vec3(1.,1.,.90),mix(vec3(1.,.78,.26),vec3(.93,.25,.04),smoothstep(.45,1.,max(y,in2))),smoothstep(.25,.75,max(y*.95,in2)));c*=1.-.55*exp(-pow(max(in2-1.,0.)*1.6,2.))*step(0.,y)*step(y,.9);c=mix(c,fc*1.12,smoothstep(.0,.35,b)*HOT);
  float st=step(abs(f.x+f.y*.10),3.4)*step(f.y,2.)*step(-50.,f.y),cup=step(abs(f.x),8.5+f.y*.3)*step(f.y,3.)*step(-8.,f.y);c=mix(c,vec3(.26,.14,.07)*(.8+.5*step(f.x,0.)),max(st,cup)*HOT);}
 c+=(h2(gl_FragCoord.xy*.37+fract(T))-.5)*.022;gl_FragColor=vec4(c,1.);}`, ['q']);
  const text = prog(`attribute vec4 a;uniform vec2 R,O,B,P,V;uniform float I,X,DPR,T;varying float o;varying float w;
void main(){vec2 tg=O+a.xy;float nx=a.x/B.x;float p=clamp(I*2.2-nx*.85-a.z*.35,0.,1.);float e=1.-pow(1.-p,3.);
 vec2 st=O+vec2(-50.-a.w*340.,B.y*.5+(a.z-.5)*B.y*1.6);vec2 q=mix(st,tg,e);q+=vec2(sin(a.w*40.+T*3.),cos(a.z*50.+T*2.))*e*(1.-e)*42.;
 float x=clamp(X*2.1-(1.-nx)*.7-a.z*.4,0.,1.);q+=x*x*vec2(190.+300.*a.w,-100.+150.*a.z);vec2 dp=q-P;float g=exp(-dot(dp,dp)/4200.);q+=V*g*(.3+a.z)*.6;
 o=min(1.,p*1.6)*(1.-x);w=e;gl_Position=vec4(q.x/R.x*2.-1.,1.-q.y/R.y*2.,0.,1.);gl_PointSize=DPR*(.95+.65*a.w);}`,
    'precision highp float;varying float o;varying float w;uniform float F;void main(){gl_FragColor=vec4(mix(vec3(.80,.60,.34),vec3(.965,.92,.815),w*w*w),o*F);}', ['a']);
  const emb = prog(`attribute vec2 a;uniform vec2 R,L;uniform float T,DPR;varying float o;void main(){float f=fract(a.x*9.7+T*(.28+.30*a.y));vec2 p=L+vec2((a.y-.5)*20.+sin(a.x*50.+T*2.4)*16.*f,-18.-f*(90.+90.*a.x));o=(1.-f)*(1.-f);gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);gl_PointSize=DPR*(.9+1.3*a.y);}`, 'precision highp float;varying float o;void main(){gl_FragColor=vec4(1.,.62,.22,o);}', ['a']);
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; }, quad = buf([-1, -1, 3, -1, -1, 3]), rs = rng(5), bE = buf(Array.from({ length: 72 }, () => rs())), NE = 36;
  const tex = (unit, src, rep) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); };
  const can = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let ready = false;
  /* carve: ancient signs from the font, modern ones drawn to sit beside them */
  function carve() {
    const c = can(1024, 1024), x = c.getContext('2d'), p = can(1024, 1024), y = p.getContext('2d'), r = rng(2024); x.scale(2, 2); y.scale(2, 2); x.fillStyle = '#e2e2e2'; x.fillRect(0, 0, 512, 512); x.lineJoin = y.lineJoin = x.lineCap = y.lineCap = 'round';
    const MOD = { laptop: 'M10 4H50V35H10ZM15 9H45V30H15ZM2 39H58L54 47H6Z', wifi: 'M4 18C20 2 40 2 56 18M13 28C24 17 36 17 47 28M22 38C27 33 33 33 38 38M27 46a3 3 0 1 0 6 0a3 3 0 1 0-6 0', lock: 'M12 24H48V50H12ZM19 24V15C19 1 41 1 41 15V24M30 33V42', mast: 'M30 14L18 50M30 14L42 50M25 30H35M21 41H39M27 14a3 3 0 1 0 6 0a3 3 0 1 0-6 0M20 5C15 10 15 19 20 24M40 5C45 10 45 19 40 24M13 1C5 8 5 20 13 28M47 1C55 8 55 20 47 28', server: 'M12 2H48V16H12ZM12 19H48V33H12ZM12 36H48V50H12ZM18 9H20M18 26H20M18 43H20M30 9H42M30 26H42M30 43H42', phone: 'M18 2H42V50H18ZM22 8H38V40H22ZM28 45H32', lift: 'M10 2H50V50H10ZM30 2V50M20 20L15 28H25ZM40 32L35 24H45Z', bolt: 'M34 2L14 30H28L24 50L46 20H32Z', key: 'M4 26a10 10 0 1 0 20 0a10 10 0 1 0-20 0M24 26H56V35M47 26V33', dish: 'M10 8C10 34 26 46 48 42ZM29 27L44 8M41 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M25 42L18 51H38L31 43', cam: 'M6 10L44 4L48 18L10 26ZM48 10H56V16H49M20 25L16 38H6M6 30V48' };
    const PAINT = ['#12a37c', '#d9a036', '#b5391c', '#12a37c', '#2a55ab'], mods = ['wifi', 'lock', 'mast', 'server', 'phone', 'lift', 'bolt', 'key', 'dish', 'cam'], anc = ['falcon', 'man', 'N', 'cat', 'boat', 'R', 'woman', 'cobra', 'M', 'scarab', 'H', 'bull', 'fish', 'lotus', 'K', 'run', 'star', 'A', 'L', 'ka', 'wick', 'feather', 'dog', 'kit', 'city', 'old', 'jackal', 'U', 'D', 'B']; let mi = 0, ai = 0, pi = 0;
    const CW = 512 / 6; x.strokeStyle = '#8a8a8a'; for (let i = 0; i < 6; i++) for (const o of [-2.2, 2.2]) { x.lineWidth = 1.7; x.beginPath(); x.moveTo(i * CW + o, 0); x.lineTo(i * CW + o, 512); x.stroke(); if (!i) { x.beginPath(); x.moveTo(512 + o, 0); x.lineTo(512 + o, 512); x.stroke(); } } x.strokeStyle = '#a9a9a9'; x.lineWidth = 1.1; for (let j = 0; j < 4; j++) { x.beginPath(); x.moveTo(0, j * 128 + 63); x.lineTo(512, j * 128 + 63); x.stroke(); }
    const modern = (k, cx, cy, s) => { const q = new Path2D(MOD[k]); for (const [t, w, col] of [[x, 7, '#b2b2b2'], [x, 4.6, '#6c6c6c'], [x, 2.8, '#3a3a3a']]) { t.save(); t.translate(cx - 30 * s, cy - 26 * s); t.scale(s, s); t.lineWidth = w; t.strokeStyle = col; t.stroke(q); t.restore(); } y.save(); y.translate(cx - 30 * s, cy - 26 * s); y.scale(s, s); y.lineWidth = 4; y.strokeStyle = PAINT[pi++ % 5]; y.stroke(q); y.restore(); return 52 * s; };
    const ancient = (k, cx, top) => { const g = G[k]; if (!g) return 0; const s = Math.min(60 / g[0], 62 / g[1], .24), w = g[0] * s, h = g[1] * s; x.save(); x.translate(cx - w / 2, top); x.scale(s, s); for (const [lw, col] of [[30, '#b8b8b8'], [13, '#707070']]) { x.lineWidth = lw; x.strokeStyle = col; x.stroke(gp[k]); } x.fillStyle = '#3c3c3c'; x.fill(gp[k]); x.restore(); if (r() < .30) { y.save(); y.translate(cx - w / 2, top); y.scale(s, s); y.globalAlpha = .65; y.lineWidth = 10; y.strokeStyle = y.fillStyle = ['#b5391c', '#c98f2e', '#2a55ab'][pi++ % 3]; y.stroke(gp[k]); y.restore(); } return h; };
    for (let c0 = 0; c0 < 6; c0++) { const cx = (c0 + .5) * CW; let yy = 14 + r() * 18, odd = c0 % 2; if (c0 === 3) { modern('laptop', cx, 44, 1.06); yy = 92; odd = 1; } while (yy < 512 - 64) { if (odd++ % 2 === 0) { const s = .88 + r() * .12; modern(mods[mi++ % mods.length], cx, yy + 26 * s, s); yy += 52 * s + 17; } else { let h = ancient(anc[ai++ % anc.length], cx, yy); if (h < 26) { const h2 = ancient(anc[ai++ % anc.length], cx, yy + h + 10); h += h2 + 10; } yy += h + 17; } } }
    tex(0, c, true); tex(1, p, true);
    /* the logo, cut deep and inlaid: gold for the stones, green for the arrow */
    const b = can(1024, 512), z = b.getContext('2d'), g2 = can(1024, 512), k = g2.getContext('2d'), s = 900 / 2025, ox = 62 - 70 * s, oy = 148 - 115 * s; z.fillStyle = '#e8e8e8'; z.fillRect(0, 0, 1024, 512); for (const t of [z, k]) { t.translate(ox, oy); t.scale(s, s); t.lineJoin = 'miter'; } const all = new Path2D(MARK + WORD), gr = new Path2D(GREEN);
    for (const [lw, col] of [[26, '#c9c9c9'], [16, '#969696'], [7, '#5e5e5e']]) { z.lineWidth = lw; z.strokeStyle = col; z.stroke(all); z.stroke(gr); } z.fillStyle = '#6a6a6a'; z.fill(all, 'evenodd'); z.fill(gr); const gd = k.createLinearGradient(0, 120, 0, 620); gd.addColorStop(0, '#f3c763'); gd.addColorStop(.5, '#c98a26'); gd.addColorStop(1, '#e9b54c'); k.fillStyle = gd; k.fill(all, 'evenodd'); k.fillStyle = '#12c48c'; k.fill(gr); tex(2, b, false); tex(3, g2, false); ready = true;
  }
  let W = 0, HH = 0, bT, nT = 0, box = [1, 1], t0 = 0; const k2 = Math.min(dpr, 2);
  function size() { W = cv.clientWidth; HH = cv.clientHeight; const k = W > 900 ? Math.min(dpr, 1.25) : k2, w = Math.round(W * k), h = Math.round(HH * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  function txt() { const [a, w, h] = glyphs(h1, 2, 2.1); box = [w, h]; if (bT) gl.deleteBuffer(bT); nT = a.length / 4; bT = buf(a); }
  const bind = (b, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0); };
  function draw(T, s) {
    if (!W) size(); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND);
    if (ready) { gl.useProgram(wall.p); const u = wall.u; gl.uniform1i(u.hm, 0); gl.uniform1i(u.pm, 1); gl.uniform1i(u.bh, 2); gl.uniform1i(u.bp, 3); gl.uniform2f(u.S, W, HH); gl.uniform2f(u.L, s.lx, s.ly); gl.uniform3f(u.D, s.d0, s.d1, s.dim); gl.uniform4f(u.BX, ...s.bx); gl.uniform1f(u.T, T); gl.uniform1f(u.SC, s.sc); gl.uniform1f(u.BIG, s.big ? 1 : 0); gl.uniform1f(u.HOT, 1); bind(quad, 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.useProgram(emb.p); gl.uniform2f(emb.u.R, W, HH); gl.uniform2f(emb.u.L, s.lx, s.ly); gl.uniform1f(emb.u.T, T); gl.uniform1f(emb.u.DPR, k2); bind(bE, 2); if (!RM) gl.drawArrays(gl.POINTS, 0, NE); }
    else { gl.clearColor(.114, .075, .051, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); }
    if (nT && s.top) { if (!t0) t0 = T; const I = RM ? 1 : clamp((T - t0 - .1) / 2.3), b = rect(h1), X = RM ? 0 : win(-(b.top - 74), 0, b.height + 46), F = Math.max(1 - ss(.86, 1, I), ss(0, .05, X)); h1.style.opacity = ss(.84, .97, I) * (1 - ss(0, .10, X));
      if (b.bottom > -300 && F > .01 && !RM) { gl.useProgram(text.p); const u = text.u; gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform2f(u.R, W, HH); gl.uniform2f(u.O, b.left, b.top); gl.uniform2f(u.B, box[0], box[1]); gl.uniform2f(u.P, s.px, s.py); gl.uniform2f(u.V, s.vx, s.vy); gl.uniform1f(u.I, I); gl.uniform1f(u.X, X); gl.uniform1f(u.T, T); gl.uniform1f(u.DPR, k2); gl.uniform1f(u.F, F); bind(bT, 4); gl.drawArrays(gl.POINTS, 0, nT); } }
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); h1.style.opacity = 1; });
  return { draw, size, text: txt, carve };
})();

/* ───────── cubit rod, marked in hours ───────── */
function rod() {
  const s = $('#rod'), d = new Date(), now = (d.getUTCHours() + 3 + d.getUTCMinutes() / 60) % 24, W = s.clientWidth, g = W > 900 ? 60 : 20, X = t => g + (W - 2 * g) * t / 24, hm = String(Math.floor(now)).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); let a = '', t = '';
  for (let h = 0; h <= 24; h += .5) { const big = h % 3 === 0, x = X(h).toFixed(1); a += `M${x} 1v${big ? 14 : h % 1 ? 5 : 9}`; if (big) t += `<text x="${x}" y="31" text-anchor="middle" fill="#2b180b">${String(h).padStart(2, '0')}</text>`; }
  const nx = X(now), lx = clamp(nx, g + 62, W - g - 62);
  s.innerHTML = `<defs><linearGradient id="rw" x2="0" y2="1"><stop offset="0" stop-color="#e2b978"/><stop offset=".72" stop-color="#c08f4c"/><stop offset=".73" stop-color="#8a5c2a"/><stop offset="1" stop-color="#6d4520"/></linearGradient></defs><rect x="0" y="0" width="${W}" height="46" fill="url(#rw)"/><path d="M0 .6H${W}" stroke="#f6dca6" stroke-width="1.2"/><path d="${a}" stroke="#2b180b" stroke-width="1.3"/>${t}<path d="M${nx} 0V52" stroke="#a8341a" stroke-width="3"/><circle cx="${nx}" cy="52" r="4.500" fill="#a8341a"/><text x="${lx}" y="73" text-anchor="middle" fill="#a8341a" style="font-weight:650;font-size:15px">${hm} in Nairobi</text>`;
}

/* ───────── NMA in hieroglyphs, and anyone else ───────── */
const SIGN = { C: 'K', E: 'I', V: 'F', W: 'U', X: 'KS' };
function ring(svg, str, o) {
  const cells = []; for (const ch of str.toUpperCase()) { if (/\s/.test(ch)) { cells.push(null); continue; } for (const k of (SIGN[ch] || ch)) if (G[k] && k.length === 1) cells.push([k, ch]); }
  const Wm = o.w, hMax = o.h, gap = o.gap, rows = [[]]; let x = 0; cells.forEach((c, i) => { if (!c) { x += gap * 1.1; return; } const g = G[c[0]], s = Math.min(hMax / g[1], hMax * 1.1 / g[0], hMax / 245), w = g[0] * s; if (x + w > Wm - 70 && rows[rows.length - 1].length) { rows.push([]); x = 0; } rows[rows.length - 1].push({ k: c[0], l: c[1], x, w, h: g[1] * s, s, i }); x += w + gap; });
  const lab = o.label ? 22 : 0, rh = hMax + lab + 10, H = rows.length * rh + 22, wd = Math.max(...rows.map(r => r.length ? r[r.length - 1].x + r[r.length - 1].w : 60)), R = Math.min(40, H / 2), CW = wd + 56; let out = '';
  rows.forEach((r, j) => r.forEach(q => { const y = 14 + j * rh + hMax - q.h; out += `<g transform="translate(${(30 + q.x).toFixed(1)} ${(y + (hMax > q.h ? -(hMax - q.h) * .22 : 0)).toFixed(1)}) scale(${q.s.toFixed(4)})"><path d="${G[q.k][2]}" fill="#24160d" ${o.fresh === q.i ? 'class="fresh"' : ''}/></g>`; if (lab) out += `<text x="${(30 + q.x + q.w / 2).toFixed(1)}" y="${14 + j * rh + hMax + 18}" text-anchor="middle">${q.l.replace(/[<>&]/g, '')}</text>`; }));
  svg.setAttribute('viewBox', `0 0 ${CW + 18} ${H + 6}`); if (o.label) { svg.style.maxWidth = CW + 18 + 'px'; }
  svg.innerHTML = `<rect x="3" y="3" width="${CW}" height="${H}" rx="${R}" fill="none" stroke="#24160d" stroke-width="3.4"/><rect x="8" y="8" width="${CW - 10}" height="${H - 10}" rx="${R - 5}" fill="none" stroke="#24160d" stroke-width="1.2" stroke-dasharray="5 4"/><path d="M${CW + 9} 6V${H}" stroke="#24160d" stroke-width="5"/><path d="M${CW + 2} ${H / 2 - 9}l9 4M${CW + 2} ${H / 2 + 1}l9 4M${CW + 2} ${H / 2 + 11}l9 4" stroke="#24160d" stroke-width="2"/>${out}`; return cells.filter(Boolean).length;
}

/* ───────── the monument: the logo in stone ───────── */
const Mon = (() => {
  const cv = $('#temple'), U = p => [(p[0] - 451) / 330, (597 - p[1]) / 330], Y0 = .44, D = .17, CH = .118, BW = .215;
  const clip = (P, ax, v, keep) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = keep * (a[ax] - v) >= -1e-9, ib = keep * (b[ax] - v) >= -1e-9; if (ia) o.push(a); if (ia !== ib) { const t = (v - a[ax]) / (b[ax] - a[ax]); o.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } } return o; }, area = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  /* cut into convex pieces so every brick is clean */
  const A1 = [[[77,339],[201,244.9],[201,513],[77,610]], [[201,244.9],[239,216],[374,321],[374,372.9],[321,416],[201,321]], [[374,258],[520,141],[525,144.4],[525,250],[374,372.9]], [[525,144.4],[627,213],[627,310],[525,391]]], A3 = [[[708,289],[642,409],[563.8,409]], [[563.8,409],[642,409],[480,597],[338,597]], [[708,289],[750.9,409],[642,409]], [[642,409],[750.9,409],[783.7,501],[680,501]], [[680,501],[783.7,501],[801.2,550],[694,550]], [[694,550],[801.2,550],[818,597],[713,597]], [[562,501],[680,501],[694,550],[520,550]]];
  const parts = [A1, [LOGO.s2], A3], bricks = [], r = rng(77);
  parts.forEach((polys, k) => { polys.forEach(pl => { const P0 = clip(pl.map(U), 1, 0, 1); for (let j = 0; j < 14; j++) { let row = clip(clip(P0, 1, j * CH, 1), 1, (j + 1) * CH, -1); if (row.length < 3) continue; const of = j % 2 ? BW / 2 : 0; for (let i = -7; i < 8; i++) { const c = clip(clip(row, 0, i * BW + of, 1), 0, (i + 1) * BW + of, -1); if (c.length < 3) continue; const ar = area(c); if (Math.abs(ar) < .0009) continue; if (ar < 0) c.reverse(); bricks.push({ k, j, c, x: c.reduce((s, p) => s + p[0], 0) / c.length, v: r() }); } } }); });
  /* courses go up stone by stone; paint order is bottom to top, far to near */
  const win0 = [.205, .385, .50], len = [.17, .10, .15]; parts.forEach((_, k) => { const m = bricks.filter(b => b.k === k).sort((a, b) => a.j - b.j || a.x - b.x); m.forEach((b, i) => b.t = win0[k] + len[k] * i / m.length); }); bricks.sort((a, b) => a.j - b.j || b.x - a.x);
  const GP = LOGO.g.map(U); if (area(GP) < 0) GP.reverse();
  const day = { f: [212, 172, 110], f2: [226, 190, 130], t: [250, 230, 182], l: [148, 104, 58], ln: [36, 22, 13], g: [14, 158, 114], gt: [74, 214, 168], gl: [6, 96, 72], b: [196, 150, 92], bt: [236, 204, 148], bl: [128, 86, 48] }, nt = { f: [62, 40, 28], f2: [72, 47, 32], t: [128, 84, 50], l: [34, 21, 15], ln: [14, 8, 5], g: [26, 216, 154], gt: [150, 255, 214], gl: [10, 140, 100], b: [56, 36, 25], bt: [104, 68, 42], bl: [30, 18, 13] };
  const NAMES = ['KONE', 'CUMMINS', 'PERKINS', 'HP', 'LENOVO'], LAB = [[.235, .375, 'telecoms', [-.95, .62], [.15, .13]], [.40, .50, 'security', [-.36, .22], [.80, .12]], [.52, .655, 'software', [.86, .40], [.86, .16]]];
  function draw(b, T, n) {
    const [x, W, H] = fit(cv), wide = vw >= 900, P = {}; for (const k in day) P[k] = lerp3(day[k], nt[k], n);
    const s = wide ? Math.min(W / 4.9, H / 2.9) : Math.min(W / 3.02, H / 2.55), cam = { yaw: mix(-.98, -.36, ss(.02, .84, b)) + Math.sin(T * .35) * .012, pitch: mix(.52, .23, ss(.1, .85, b)), s, cx: W * (wide ? .64 : .50), cyy: H * (wide ? mix(.74, .72, ss(.3, .7, b)) : mix(.74, .835, ss(.15, .7, b))), persp: .07 }, K = Ink(x, cam), ink = rgb(P.ln), th = Math.max(.8, s / 170), d1 = 1 - n, sY = Math.sin(cam.yaw), cP = Math.cos(cam.pitch), sP = Math.sin(cam.pitch);
    /* plan on the ground */
    if (d1 > .02) { const a = out(win(b, -.02, .05)) * d1, ex = 1.42, ez = .72; K.face([[-ex, 0, -ez], [ex, 0, -ez], [ex, 0, ez], [-ex, 0, ez]], { f: rgb([250, 241, 215]), s: ink, w: th * 1.2, a, bias: 9 }); K.flush(); for (let i = 1; i < 12; i++) K.face([[-ex + i * ex / 6, 0, -ez], [-ex + i * ex / 6, 0, ez]], { s: ink, w: .6, a: .15 * a }); for (let i = 1; i < 6; i++) K.face([[-ex, 0, -ez + i * ez / 3], [ex, 0, -ez + i * ez / 3]], { s: ink, w: .6, a: .15 * a }); K.flush();
      const gh = out(win(b, .02, .13)), o = { s: ink, w: th, dash: [4, 4], a: .6 * a * (1 - ss(.45, .68, b)) }; if (gh > 0) for (const pl of [LOGO.s1, LOGO.s2, LOGO.s3, LOGO.s3h, LOGO.g]) { const v = pl.map(p => { const q = U(p); return [q[0], Y0 * gh + q[1] * gh, 0]; }); K.face([...v, v[0]], pl === LOGO.g ? { ...o, s: '#0c8a64', a: o.a * 1.3 } : o); } K.flush(); }
    /* base: a step, then the five partners' blocks */
    const step = out(win(b, .085, .11)); if (step > 0) { K.box(0, 0, 0, 2.74 * step, .12, .86, l => lerp3(lerp3(P.bl, P.b, clamp(l * 1.6)), P.bt, clamp(l * 2 - 1)), { s: ink, w: th }); K.flush(); }
    const bw = .50; [4, 3, 2, 1, 0].forEach(i => { const k = win(b, .115 + i * .016, .145 + i * .016); if (k <= 0) return; const e = (1 - out(k)) * .8, x0 = -1.25 + i * bw, y0 = .12 + e, y1 = Y0 + e, z = -.31; x.globalAlpha = 1; K.box(x0 + bw / 2, y0, 0, bw, Y0 - .12, .62, l => lerp3(lerp3(P.bl, P.b, clamp(l * 1.6)), P.bt, clamp(l * 2 - 1)), { s: ink, w: th, a: Math.min(1, k * 2.5) }); K.flush();
      const O = K.P([x0, y1, z]), Xx = K.P([x0 + bw, y1, z]), Yy = K.P([x0, y0, z]); x.save(); x.transform((Xx[0] - O[0]) / 100, (Xx[1] - O[1]) / 100, (Yy[0] - O[0]) / 64, (Yy[1] - O[1]) / 64, O[0], O[1]); x.font = '700 20px "Hepta Slab",Rockwell,serif'; const tw = x.measureText(NAMES[i]).width, sc = Math.min(1, 84 / tw); x.translate(50, 32); x.scale(sc, 1); x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = ss(.5, 1, k); x.fillStyle = rgb(lerp3([138, 36, 14], [232, 190, 120], n)); x.fillText(NAMES[i], 0, 1); x.restore(); });
    /* one extruded stone */
    const slab = (c, dy, col, top, left, a, w) => { for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length], nx = q[1] - p[1], ny = -(q[0] - p[0]); if (-nx * sY * cP - ny * sP > -1e-4) continue; const m = Math.hypot(nx, ny) || 1, tone = ny / m > .25 ? lerp3(left, top, clamp(.25 + ny / m)) : left; K.face([[p[0], p[1] + dy, -D], [q[0], q[1] + dy, -D], [q[0], q[1] + dy, D], [p[0], p[1] + dy, D]], { f: rgb(tone), s: ink, w: w * .7, a }); } K.flush(); K.face(c.map(p => [p[0], p[1] + dy, -D]), { f: rgb(col), s: ink, w, a }); K.flush(); };
    for (const q of bricks) { const k = win(b, q.t, q.t + .03); if (k <= 0) continue; slab(q.c, Y0 + (1 - out(k)) * .7, lerp3(P.f, P.f2, q.v), P.t, P.l, Math.min(1, k * 3), th * .75); }
    /* the green stone */
    const gk = win(b, .68, .80); if (gk > 0) { const e = 1 - out(gk), dx = e * .9, dy = e * .72; if (n > .1) { const c = K.P([.78, Y0 + 1.22, 0]), R = s * 1.1, gr = x.createRadialGradient(c[0], c[1], 0, c[0], c[1], R); gr.addColorStop(0, `rgba(26,216,154,${.42 * n})`); gr.addColorStop(1, 'rgba(26,216,154,0)'); x.fillStyle = gr; x.fillRect(c[0] - R, c[1] - R, R * 2, R * 2); } slab(GP.map(p => [p[0] + dx, p[1] + dy]), Y0, P.g, P.gt, P.gl, Math.min(1, gk * 2.5), th); const u = K.P([GP[0][0], Y0 + GP[0][1], -D]); }
    /* afterwards, signals leave from its tip */
    const tip = K.P([...((p) => [p[0], p[1] + Y0])(U([826, 122])), -D]); if (n > .3) { const a = ss(.3, 1, n); for (let i = 0; i < 5; i++) { const ex = [-.16, 1.12, -.1, 1.08, .55][i] * W, ey = H * [.50, .30, .16, .62, -.14][i], mx = (tip[0] + ex) / 2, my = Math.min(tip[1], ey) - H * .14; x.strokeStyle = `rgba(80,232,178,${.30 * a})`; x.lineWidth = 1.2; x.setLineDash([2, 6]); x.beginPath(); x.moveTo(tip[0], tip[1]); x.quadraticCurveTo(mx, my, ex, ey); x.stroke(); x.setLineDash([]); for (const o of [0, .5]) { const t = (T * .28 + i * .23 + o) % 1, u = 1 - t, qx = u * u * tip[0] + 2 * u * t * mx + t * t * ex, qy = u * u * tip[1] + 2 * u * t * my + t * t * ey; x.globalAlpha = a * (1 - t); x.fillStyle = '#b8ffe2'; x.beginPath(); x.arc(qx, qy, 2.4, 0, TAU); x.fill(); } x.globalAlpha = 1; } }
    for (const [a, z, nm, at, pos] of LAB) { const k = ss(a, a + .02, b) * (1 - ss(z, z + .025, b)); if (k < .01) continue; const p = K.P([at[0], at[1] + Y0, -D]), L = wide ? [cam.cx + (pos[0] - .5) * s * 2.9, cam.cyy + (pos[1] - .84) * s * 2.2] : [pos[0] * W, pos[1] * H]; x.globalAlpha = k; x.strokeStyle = x.fillStyle = '#a8341a'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(mix(p[0], L[0], k), mix(p[1], L[1], k)); x.stroke(); x.beginPath(); x.arc(p[0], p[1], 3.4, 0, TAU); x.fill(); x.font = '600 19px "Hepta Slab",Rockwell,serif'; const tw = x.measureText(nm).width, lx = clamp(L[0] - tw / 2, 16, W - tw - 22), ly = L[1] > p[1] ? L[1] + 20 : L[1] - 9; x.strokeStyle = '#ead8b0'; x.lineWidth = 5; x.lineJoin = 'round'; x.strokeText(nm, lx, ly); x.fillText(nm, lx, ly); x.globalAlpha = 1; }
    return tip;
  }
  return { draw, cv };
})();

/* ───────── messenger: beacons ───────── */
const ptrOn = (cv, f) => cv.addEventListener('click', e => { const b = rect(cv); f(e.clientX - b.left, e.clientY - b.top); });
const Jobs = {};
{
  const cv = $('#t-msg'), lab = $('#c-msg'), Q = [[.13, .86, 1], [.48, .80, .82], [.84, .72, .66], [.58, .60, .50], [.26, .535, .40], [.50, .475, .30], [.72, .45, .23]]; let t0 = -99, from = 0, seenAt = 0, stars = null;
  const fire = (x, px, py, s, T, sd) => { const g = x.createRadialGradient(px, py - 10 * s, 0, px, py - 10 * s, 88 * s); g.addColorStop(0, 'rgba(255,170,70,.55)'); g.addColorStop(1, 'rgba(255,120,30,0)'); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(px - 90 * s, py - 100 * s, 180 * s, 180 * s); x.globalCompositeOperation = 'source-over'; for (const [w, h, c] of [[13, 46, '#e2481a'], [9, 34, '#ff9a2e'], [5, 20, '#fff0b0']]) { const wb = Math.sin(T * 9 + sd) * 4 * s, wb2 = Math.sin(T * 13 + sd * 2) * 3 * s; x.fillStyle = c; x.beginPath(); x.moveTo(px - w * s, py); x.quadraticCurveTo(px - w * s * 1.1, py - h * s * .5, px + wb, py - h * s); x.quadraticCurveTo(px + w * s * 1.1 + wb2, py - h * s * .5, px + w * s, py); x.closePath(); x.fill(); } };
  ptrOn(cv, (x, y) => { const T = performance.now() / 1000; let best = 70, g = 0; Q.forEach((q, i) => { const d = Math.hypot(q[0] * cv.clientWidth - x, q[1] * cv.clientHeight - 40 * q[2] - y); if (d < best) { best = d; g = i; } }); from = g; t0 = T; });
  Jobs.msg = { cv, draw(T, seen) {
    const [x, W, H] = fit(cv); if (seen > .7 && T - t0 > 9.5) { from = 0; t0 = T; } const el = T - t0, lit = i => i === from ? el > 0 && el < 8.6 : el > Math.abs(i - from) * .52 && el < 8.6, S = Math.min(1, H / 330) * Math.max(.9, Math.min(1.5, W / 420));
    const g = x.createLinearGradient(0, 0, 0, H * .5); g.addColorStop(0, '#120b12'); g.addColorStop(.6, '#3a1f18'); g.addColorStop(1, '#8a4c22'); x.fillStyle = g; x.fillRect(0, 0, W, H); const r = rng(44); for (let i = 0; i < 70; i++) { const a = r(), px = r() * W, py = r() * H * .36; x.fillStyle = `rgba(255,236,200,${(.15 + a * .6) * (.7 + .3 * Math.sin(T * 1.5 + i))})`; x.fillRect(px, py, 1 + a, 1 + a); }
    const hill = (cx, top, wd, col, sd) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let X = 0; X <= W + 8; X += 8) { const d = (X - cx) / wd; x.lineTo(X, top + (1 - Math.exp(-d * d)) * H * .085 + Math.sin(X * .02 + sd) * 3); } x.lineTo(W, H); x.closePath(); x.fill(); };
    /* city on the horizon */
    const cyy = H * .425, done = lit(6); hill(W * .8, H * .425, W * .5, '#6d3b1e', 3); const tz = (X, w, h, t, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(X - w, cyy + 6); x.lineTo(X - w * t, cyy - h); x.lineTo(X + w * t, cyy - h); x.lineTo(X + w, cyy + 6); x.closePath(); x.fill(); }, cx0 = W * .885, u = S; tz(cx0 - 17 * u, 13 * u, 34 * u, .78, '#2b150d'); tz(cx0 + 17 * u, 13 * u, 34 * u, .78, '#2b150d'); tz(cx0, 9 * u, 21 * u, 1, '#2b150d'); tz(cx0 - 35 * u, 2.4 * u, 40 * u, .5, '#2b150d'); tz(cx0 + 35 * u, 2.4 * u, 40 * u, .5, '#2b150d'); if (done) { x.fillStyle = '#ffce73'; x.fillRect(cx0 - 4 * u, cyy - 12 * u, 8 * u, 16 * u); for (const q of [-21, -13, 13, 21]) x.fillRect(cx0 + q * u - 1.5 * u, cyy - 22 * u, 3 * u, 6 * u); }
    const col = i => rgb(lerp3([36, 21, 13], [104, 58, 30], i / 6)); for (let i = 6; i >= 0; i--) { const q = Q[i], px = q[0] * W, py = q[1] * H, s = q[2] * S; hill(px, py, W * (.10 + .20 * q[2]), col(i), i * 1.7); const h = 62 * s, w = 17 * s, L = lit(i); x.fillStyle = L ? rgb(lerp3([104, 60, 32], [140, 82, 44], i / 6)) : rgb(lerp3([70, 42, 26], [132, 78, 42], i / 6)); x.beginPath(); x.moveTo(px - w, py + 4); x.lineTo(px - w * .62, py - h); x.lineTo(px + w * .62, py - h); x.lineTo(px + w, py + 4); x.closePath(); x.fill(); x.fillStyle = 'rgba(20,10,6,.42)'; x.beginPath(); x.moveTo(px + w * .18, py + 4); x.lineTo(px + w * .12, py - h); x.lineTo(px + w * .62, py - h); x.lineTo(px + w, py + 4); x.closePath(); x.fill(); x.fillStyle = L ? '#d99a4e' : '#5b371f'; x.fillRect(px - w * .9, py - h - 5 * s, w * 1.8, 6 * s); if (L) fire(x, px, py - h - 5 * s, s, T, i * 2); }
    /* spark between beacons */
    for (const dir of [-1, 1]) { const k = el / .52, i = Math.floor(k), f = k - i, a = from + dir * i, b = a + dir; if (el < 0 || !Q[a] || !Q[b]) continue; const A = [Q[a][0] * W, Q[a][1] * H - 66 * Q[a][2] * S], B = [Q[b][0] * W, Q[b][1] * H - 66 * Q[b][2] * S]; for (let j = 0; j < 9; j++) { const t = f - j * .035; if (t < 0) continue; const qx = mix(A[0], B[0], t), qy = mix(A[1], B[1], t) - Math.sin(Math.PI * t) * 34 * S; x.globalAlpha = 1 - j / 9; x.fillStyle = j < 2 ? '#fff3c4' : '#ffa23a'; x.beginPath(); x.arc(qx, qy, Math.max(.8, (3.4 - j * .3) * S), 0, TAU); x.fill(); } x.globalAlpha = 1; }
    const n = Q.filter((_, i) => lit(i)).length; lab.textContent = n === 7 ? 'Delivered' : n ? `${n} of 7 lit` : 'Tap to send';
  } };
}
{ /* guard */
  const cv = $('#t-grd'), lab = $('#c-grd'), N = 22, st = new Float32Array(N), th = [], dust = []; let kept = 0, next = 0, cam = null, pT = 0;
  ptrOn(cv, (X, Y) => { if (!cam) return; const xp = (X - cam.cx) / cam.s, z1 = (cam.cyy - Y) / (cam.s * Math.sin(cam.pitch)), c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), gx = xp * c - z1 * s, gz = xp * s + z1 * c; for (let i = 0; i < 3; i++) th.push({ a: Math.atan2(gz, gx) + (i - 1) * .16, r: Math.max(1.5, Math.hypot(gx, gz)) + i * .09, in: true, w: Math.random() * 9, o: 1 }); });
  const wood = tones([112, 70, 36], [244, 212, 150]), red = tones([110, 22, 8], [226, 92, 52]), gre = tones([6, 92, 70], [60, 214, 164]);
  Jobs.grd = { cv, draw(T) {
    const d = Math.min(.04, Math.max(.001, T - pT)); pT = T; const [x, W, H] = fit(cv), I = rgb(C.ink); cam = { yaw: -.5, pitch: .80, s: Math.min(W / 3.75, H / 3.1), cx: W / 2, cyy: H * .54 }; const K = Ink(x, cam);
    if (T > next) { next = T + .75 + Math.random() * .7; th.push({ a: Math.random() * TAU, r: 2.05, in: true, w: Math.random() * 9, o: 0 }); }
    for (const t of th) { t.o = t.in ? Math.min(1, t.o + d * 3) : t.o - d * .8; t.r += (t.in ? -.46 : .62) * d; if (t.in && t.r < 1.24) { t.in = false; kept++; for (let i = 0; i < 7; i++) dust.push({ a: t.a + (Math.random() - .5) * .22, r: 1.2, y: .05, vy: .4 + Math.random() * .7, l: 1 }); } } for (let i = th.length - 1; i >= 0; i--) if (th[i].o <= 0 && !th[i].in) th.splice(i, 1); for (let i = dust.length - 1; i >= 0; i--) { const q = dust[i]; q.l -= d * 1.6; q.y += q.vy * d; q.vy -= 1.6 * d; q.r += .25 * d; if (q.l <= 0) dust.splice(i, 1); }
    for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU; let g = 0; for (const t of th) { let da = Math.abs(((t.a - a) % TAU + TAU * 1.5) % TAU - Math.PI); g = Math.max(g, ss(.62, .10, da) * ss(1.85, 1.35, t.r) * (t.in ? 1 : t.o)); } st[i] += (g - st[i]) * Math.min(1, d * 13); }
    K.face(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU; return [Math.cos(a) * 1.82, 0, Math.sin(a) * 1.82]; }), { f: 'rgba(250,241,215,.75)', s: I, w: 1, bias: 9 }); K.flush(); for (const R of [1.5, 1.66]) K.face(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU; return [Math.cos(a) * R, 0, Math.sin(a) * R]; }), { s: I, w: .7, dash: [3, 6], a: .35 }); K.flush();
    const dep = (px, pz) => -px * Math.sin(cam.yaw) + pz * Math.cos(cam.yaw), L = [];
    for (let i = 0; i < N; i++) { const a0 = i / N * TAU + .012, a1 = (i + 1) / N * TAU - .012, am = (a0 + a1) / 2; L.push([dep(Math.cos(am) * 1.08, Math.sin(am) * 1.08), () => { const h = .05 + st[i] * .50, V = []; for (const y of [0, h]) for (const [a, R] of [[a0, 1.0], [a1, 1.0], [a1, 1.17], [a0, 1.17]]) V.push([Math.cos(a) * R, y, Math.sin(a) * R]); K.solid(V, [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], l => lerp3(wood(l), gre(l), st[i] * .85), { s: I, w: 1 }); K.flush(); }]); }
    for (const t of th) { const px = Math.cos(t.a) * t.r, pz = Math.sin(t.a) * t.r; L.push([dep(px, pz), () => { const bb = Math.abs(Math.sin(T * 11 + t.w)) * .04; K.drum(px, pz, bb, bb + .19, .075, .03, 8, red, { s: I, w: .9, a: Math.max(0, t.o) }); K.flush(); K.drum(px, pz, bb + .18, bb + .27, .05, .045, 8, red, { s: I, w: .9, a: Math.max(0, t.o) }); K.flush(); }]); }
    L.push([0, () => { const m = [[-.5, 0, -.36], [.5, 0, -.36], [.5, 0, .36], [-.5, 0, .36], [-.42, .34, -.29], [.42, .34, -.29], [.42, .34, .29], [-.42, .34, .29]]; K.solid(m, [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], wood, { s: I, w: 1.1 }); K.flush(); K.face([[-.10, 0, -.365], [.10, 0, -.365], [.085, .24, -.318], [-.085, .24, -.318]], { f: rgb(C.ink), s: I, w: 1 }); K.flush(); const g = G.dog, b = K.P([0, .34, 0]), h = cam.s * .56; if (g) { const q = h / g[1]; x.save(); x.translate(b[0] - g[0] * q * .46, b[1] - h * .95); x.scale(q, q); x.fillStyle = '#2a1a10'; for (const part of G.dog[2].split(/(?=M)/)) x.fill(new Path2D(part)); x.strokeStyle = '#dca63f'; x.lineWidth = 2.2 / q * .5; x.stroke(gp.dog); x.restore(); } }]);
    L.sort((a, b) => b[0] - a[0]).forEach(q => q[1]()); for (const q of dust) { const p = K.P([Math.cos(q.a) * q.r, q.y, Math.sin(q.a) * q.r]); x.globalAlpha = q.l * .8; x.fillStyle = '#c99a58'; x.beginPath(); x.arc(p[0], p[1], 2.4, 0, TAU); x.fill(); } x.globalAlpha = 1; lab.textContent = `${kept} stopped`; if (th.length > 60) th.splice(0, th.length - 60);
  } };
}
{ /* scribe */
  const i = $('#nm'), svg = $('#name'), lab = $('#c-scr'); let last = ''; const go = () => { const v = i.value.trim() || 'Nairobi', w = Math.max(250, Math.min(620, i.clientWidth)), n = ring(svg, v, { w, h: 62, gap: 16, label: true, fresh: -1 }); lab.textContent = `${n} sign${n === 1 ? '' : 's'}`; last = v; }; i.addEventListener('input', go); Jobs._scribe = go;
}
const jobScribe = Jobs._scribe; delete Jobs._scribe;

/* ───────── The Arch Place, as an arch ───────── */
{
  const s = $('#arch svg'), cx = 235, cy = 238, Ri = 142, Ro = 212, M = 13; let o = ''; const st = (pts, dx, dy, i, f) => `<path class="st" style="--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;transition-delay:${(i * .06).toFixed(2)}s" d="M${pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}Z" fill="${f}" stroke="#24160d" stroke-width="2" stroke-linejoin="round"/>`, tone = ['#cfa468', '#dcb57b', '#c79a5c', '#d6ad70'];
  for (let j = 0; j < 3; j++) for (const k of [0, 1]) { const x0 = k ? cx + Ri : cx - Ro, y1 = 430 - j * 64, y0 = y1 - 64; o += st([[x0, y0], [x0 + 70, y0], [x0 + 70, y1], [x0, y1]], k ? 60 : -60, 0, j * 2 + k, tone[(j + k * 2) % 4]); }
  for (let i = 0; i < M; i++) { const a0 = Math.PI * (1 + i / M), a1 = Math.PI * (1 + (i + 1) / M), am = (a0 + a1) / 2, key = i === 6, R = Ro + (key ? 12 : 0), p = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], sd = Math.min(i, M - 1 - i); o += st([p(a0, Ri - (key ? 6 : 0)), p(a0, R), p(a1, R), p(a1, Ri - (key ? 6 : 0))], Math.cos(am) * 70, Math.sin(am) * 70, 6 + sd * 1.5, key ? '#12a37c' : tone[(i * 3) % 4]); }
  const t = (y, sz, w, tx, f) => `<text x="${cx}" y="${y}" text-anchor="middle" fill="#24160d" style="font:${w} ${sz}px ${f}">${tx}</text>`; s.innerHTML = o + t(250, 27, 620, 'The Arch Place', '\'Hepta Slab\',serif') + t(290, 21, 450, 'Nyangumi Road', '\'Instrument Sans\',sans-serif') + t(320, 21, 450, 'Kilimani, Nairobi', '\'Instrument Sans\',sans-serif') + t(372, 18, 450, 'Postal address', '\'Instrument Sans\',sans-serif') + t(400, 18, 450, '6392-00100', '\'Instrument Sans\',sans-serif');
  if (RM) $('#arch').classList.add('on'); else { const arIO = new IntersectionObserver(e => e.forEach(q => q.isIntersecting && q.target.classList.add('on')), { threshold: .25 }); arIO.observe($('#arch')); }
}
/* clay seal with the mark pressed into it */
{ const r = rng(6); let d = ''; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, R = 50 + Math.sin(a * 5 + 1) * 2.4 + Math.sin(a * 9) * 1.3; d += `${i ? 'L' : 'M'}${(54 + Math.cos(a) * R).toFixed(1)} ${(54 + Math.sin(a) * R).toFixed(1)}`; }
  $('#seal').innerHTML = `<svg viewBox="0 0 108 108" aria-hidden="true"><defs><radialGradient id="cl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d1583a"/><stop offset=".6" stop-color="#a8341a"/><stop offset="1" stop-color="#74200d"/></radialGradient></defs><path d="${d}" fill="#3a1208" opacity=".35" transform="translate(3 5)"/><path d="${d}" fill="url(#cl)"/><circle cx="54" cy="54" r="40" fill="none" stroke="#74200d" stroke-width="2"/><circle cx="54" cy="55.400" r="40" fill="none" stroke="#e78a6c" stroke-width="1" opacity=".7"/><g transform="translate(22.500 33) scale(.084)"><g transform="translate(-77 -122)"><path d="${MARK}${GREEN}" fill="#f0a488" fill-rule="evenodd" transform="translate(10 14)"/><path d="${MARK}${GREEN}" fill="#6a1a09" fill-rule="evenodd"/></g></g></svg>`; }

/* ───────── torn and scorched papyrus ───────── */
function tear(el, seed, rough, fill, burnt) {
  const svg = $('svg', el), W = el.clientWidth, H = el.clientHeight, r = rng(seed), ed = L => { const a = []; let v = 0; for (let t = 0; t <= L; t += 7) { v = v * .72 + (r() - .5) * rough; a.push([t, v + Math.sin(t * .03 + seed) * rough * .35]); } a.push([L, 0]); return a; };
  let d = ''; ed(W).forEach(([t, v], i) => d += `${i ? 'L' : 'M'}${t.toFixed(1)} ${v.toFixed(1)}`); ed(H).forEach(([t, v]) => d += `L${(W + v).toFixed(1)} ${t.toFixed(1)}`); ed(W).forEach(([t, v]) => d += `L${(W - t).toFixed(1)} ${(H + v).toFixed(1)}`); ed(H).forEach(([t, v]) => d += `L${v.toFixed(1)} ${(H - t).toFixed(1)}`); d += 'Z';
  const id = 'tr' + seed, rim = burnt ? [...Array.from({ length: 13 }, (_, i) => ['#6b2a12', 30 - i * 2.1, .055 + i * .006]), ['#2c0c0c', 4.5, .55], ['#140508', 2.4, .95]] : [['#fff', 3, .25]];
  svg.innerHTML = `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#4a2c12" fill-opacity=".28" transform="translate(5 8)"/><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">${rim.map(([c, w, o]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w * 2}" stroke-opacity="${o}" stroke-linejoin="round"/>`).join('')}</g>${burnt ? `<path d="${d}" fill="none" stroke="#ff7a2e" stroke-width="1.2" stroke-opacity=".85" stroke-dasharray="26 60 9 34 48 90"/>` : `<path d="${d}" fill="none" stroke="#7a3a22" stroke-opacity=".55"/>`}`;
}

const lsheet = $('#lsheet'), papRO = new ResizeObserver(() => tear(lsheet, 131, 5.5, '#f6ebd0', true)); papRO.observe(lsheet);

/* ───────── between the sections ───────── */
/* 1. the page unrolls like a scroll */
const Roll = (() => {
  const cv = $('#roll'), st = $('.state'), keys = ['man', 'N', 'cat', 'R', 'M', 'K', 'boat', 'A', 'D', 'fish', 'L', 'U', 'H', 'cobra']; let on = null;
  return { y: -1, draw() {
    const r = rect(st), S1 = r.bottom + scrollY - vh, p = scrollY / S1, act = !RM && p > .001 && p < 1; if (act !== on) { on = act; cv.style.display = act ? 'block' : 'none'; if (!act) { st.style.clipPath = ''; this.y = -1; } } if (!act) return;
    const R = mix(52, 24, p) * (vw > 900 ? 1.2 : 1), y = mix(vh + R * 1.1, vh * .85, ss(0, .5, p)) + (vh * .15 + R * 2.3) * ss(.58, 1, p); this.y = y; st.style.clipPath = `inset(0 -100px ${Math.max(0, r.bottom - y).toFixed(1)}px -100px)`;
    cv.style.height = Math.round(R * 2 + 110) + 'px'; cv.style.transform = `translateY(${(y - R - 46).toFixed(1)}px)`; const [x, W] = fit(cv), t = 46, b = t + R * 2; let g = x.createLinearGradient(0, 8, 0, t + 4); g.addColorStop(0, 'rgba(70,38,12,0)'); g.addColorStop(1, 'rgba(70,38,12,.42)'); x.fillStyle = g; x.fillRect(0, 8, W, t); g = x.createLinearGradient(0, b - 2, 0, b + 58); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, b - 2, W, 60);
    g = x.createLinearGradient(0, t, 0, b); for (const [o, c] of [[0, '#a98047'], [.10, '#dcc492'], [.32, '#fbf2d8'], [.58, '#dcc48e'], [.84, '#8f6633'], [1, '#452b12']]) g.addColorStop(o, c); x.fillStyle = g; x.fillRect(0, t, W, R * 2);
    const rot = (y + scrollY - vh) / R; for (let i = 0; i < 34; i++) { const f = ((i / 34 * TAU * (1 + (i * 37 % 7) * .004) + rot) % TAU + TAU) % TAU; if (f > Math.PI) continue; x.globalAlpha = .20 * Math.sin(f); x.fillStyle = i % 3 ? '#7d5426' : '#fff8e2'; x.fillRect(0, t + R - R * Math.cos(f), W, 1 + (i % 2)); }
    x.fillStyle = '#3a220f'; for (let l = 0; l < 5; l++) { const f = ((l / 5 * TAU + rot) % TAU + TAU) % TAU; if (f > Math.PI - .16 || f < .16) continue; const sn = Math.sin(f), yy = t + R - R * Math.cos(f), n = Math.ceil(W / 46); x.globalAlpha = .85 * sn; for (let i = 0; i < n; i++) { const k = keys[(i * 3 + l * 5) % keys.length], q = G[k]; if (!q) continue; const s = Math.min(26 / q[1], 30 / q[0], .14); x.save(); x.translate(14 + i * 46 + (l % 2) * 18, yy - q[1] * s * sn / 2); x.scale(s, s * sn); x.fill(gp[k]); x.restore(); } }
    x.globalAlpha = 1; x.fillStyle = 'rgba(60,32,10,.55)'; x.fillRect(0, t - .5, W, 1.2);
  } };
})();
/* 2. a red cord pulled tight and snapped */
const Cord = (() => {
  const cv = $('#cord'); let t0 = -1, dust = [], pT = 0;
  return { draw(T) {
    const r = rect(cv); if (r.top > vh || r.bottom < 0) return; const [x, W, H] = fit(cv), p = RM ? 1 : win(vh * .97 - r.top, 0, vh * .58), g = vw > 900 ? Math.max(60, (vw - 1240) / 2) : 24, x0 = g, x1 = W - g - (vw > 900 ? 0 : 8), yb = H - 46, dt = Math.min(.04, Math.max(0, T - pT)); pT = T;
    if (p > .74 && t0 < 0) { t0 = T; dust = Array.from({ length: RM ? 0 : 150 }, () => { const u = Math.random(); return { x: mix(x0, x1, u), y: yb + 5, vx: (Math.random() - .5) * 60, vy: -30 - Math.random() * 110 * (Math.random() < .8 ? 1 : -.4), l: .7 + Math.random() * .6 }; }); } if (p < .68) t0 = -1;
    const el = t0 < 0 ? -1 : T - t0, peg = (X, k) => { const o = (1 - out(k)) * 80; x.globalAlpha = Math.min(1, k * 3); x.fillStyle = '#c79b58'; x.strokeStyle = '#24160d'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(X - 6, yb - 26 - o); x.lineTo(X + 6, yb - 26 - o); x.lineTo(X + 4, yb + 22 - o); x.lineTo(X, yb + 34 - o); x.lineTo(X - 4, yb + 22 - o); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.moveTo(X - 8, yb - 26 - o); x.lineTo(X + 8, yb - 26 - o); x.lineWidth = 4; x.stroke(); x.globalAlpha = 1; };
    if (el >= 0) { x.globalAlpha = ss(0, .25, el) * .92; x.strokeStyle = '#b0361a'; x.lineWidth = 2.6; x.setLineDash([70, 1.5, 22, 1, 130, 2]); x.beginPath(); x.moveTo(x0, yb + 5); x.lineTo(x1, yb + 5); x.stroke(); x.setLineDash([]); x.globalAlpha = .22 * ss(0, .3, el); x.lineWidth = 8; x.stroke(); x.globalAlpha = 1; }
    const run = ss(.14, .46, p), sag = (H - 92) * -1 * 0 + 74 * (1 - ss(.42, .74, p)), tw = el >= 0 ? 17 * Math.exp(-el * 3.1) * Math.cos(el * 46) : 0, pt = u => { const k = u / Math.max(run, .001); return [mix(x0, x1, u), yb - 18 - (run < 1 ? Math.sin(Math.PI * Math.min(1, k)) * 26 * (1 - run) : 0) + sag * 4 * u * (1 - u) * Math.min(1, run * 1.2) + tw * Math.sin(Math.PI * u) + tw * .4 * Math.sin(Math.PI * 3 * u)]; };
    peg(x0, win(p, 0, .12)); peg(x1, win(p, .05, .18)); if (run > .01) { const q = []; for (let i = 0; i <= 60; i++) q.push(pt(i / 60 * run)); const tr = () => { x.beginPath(); q.forEach((v, i) => i ? x.lineTo(v[0], v[1]) : x.moveTo(v[0], v[1])); }; x.lineCap = 'round'; x.strokeStyle = '#6e2412'; x.lineWidth = 5.4; tr(); x.stroke(); x.strokeStyle = '#c8573a'; x.lineWidth = 2.6; x.setLineDash([3.5, 4.5]); tr(); x.stroke(); x.setLineDash([]); x.lineCap = 'butt'; for (let i = 0; i <= 12; i++) { const u = i / 12; if (u > run) break; const v = pt(u); x.fillStyle = '#8c3018'; x.strokeStyle = '#3d120a'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(v[0], v[1], 5, 6.4, .3, 0, TAU); x.fill(); x.stroke(); } }
    for (let i = dust.length - 1; i >= 0; i--) { const d = dust[i]; d.l -= dt; if (d.l <= 0) { dust.splice(i, 1); continue; } d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 130 * dt; x.globalAlpha = Math.min(1, d.l) * .8; x.fillStyle = '#b8452a'; x.fillRect(d.x, d.y, 2, 2); } x.globalAlpha = 1;
  } };
})();
/* 3. a crew hauls the stone across */
const part = (k) => (G[k] ? G[k][2].split(/(?=M)/).map(s => new Path2D(s)) : []), PARTS = {}; ['run', 'old', 'man', 'dog', 'cat', 'woman'].forEach(k => PARTS[k] = part(k));
const Walk = (() => {
  const cv = $('#walk'), mk = new Path2D(MARK), gr = new Path2D(GREEN);
  return { draw(T) {
    const r = rect(cv); if (r.top > vh || r.bottom < 0) return; const [x, W, H] = fit(cv), k = vw > 900 ? 1.35 : 1, p = RM ? .52 : win(vh - r.top, vh * .06, vh + r.height * .75), gy = H - 30, sp = 43 * k, len = sp * 7 + 250 * k, X0 = mix(W + 30, -len * (vw > 900 ? .2 : 1) - 60, p), ph = X0 * .09 + T * .4;
    let g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(220,166,63,0)'); g.addColorStop(.2, 'rgba(220,166,63,.9)'); g.addColorStop(.8, 'rgba(220,166,63,.9)'); g.addColorStop(1, 'rgba(220,166,63,0)'); x.strokeStyle = g; x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, gy + 1); x.lineTo(W, gy + 1); x.moveTo(0, gy + 7); x.lineTo(W, gy + 7); x.stroke(); x.lineWidth = 1; x.beginPath(); for (let a = ((X0 * .35) % 22 + 22) % 22; a < W; a += 22) { x.moveTo(a, gy + 1); x.lineTo(a + 11, gy + 7); x.lineTo(a + 22, gy + 1); } x.stroke();
    const fig = (key, X, h, i, flip) => { const q = G[key]; if (!q || X < -90 || X > W + 90) return; const s = h / q[1], bb = Math.abs(Math.sin(ph + i * 1.3)) * 4 * k; x.save(); x.translate(X, gy - bb); x.rotate(Math.sin(ph + i * 1.3) * .045 - .03); x.scale(flip ? -s : s, s); x.translate(-q[0] / 2, -q[1]); x.fillStyle = '#3a2414'; for (const f of PARTS[key] || []) x.fill(f); x.fillStyle = '#e9bd62'; x.fill(gp[key]); x.restore(); };
    const bx = X0 + sp * 6.3, bw = 104 * k, bh = 70 * k, by = gy - 14 * k; x.strokeStyle = '#c98f3c'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(X0 + 8 * k, gy - 38 * k); for (let i = 1; i <= 20; i++) { const u = i / 20; x.lineTo(mix(X0 + 8 * k, bx, u), gy - mix(38, 20, u) * k + Math.sin(u * 9 + ph * 2) * 1.6); } x.stroke();
    fig('old', X0 - sp * .75, 74 * k, 9); for (let i = 0; i < 6; i++) fig('run', X0 + i * sp, 66 * k, i);
    x.fillStyle = '#6b4320'; x.strokeStyle = '#e9bd62'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(bx - 6 * k, gy - 18 * k); x.quadraticCurveTo(bx - 2 * k, gy, bx + 14 * k, gy); x.lineTo(bx + bw + 16 * k, gy); x.lineTo(bx + bw + 16 * k, gy - 12 * k); x.lineTo(bx + 8 * k, gy - 12 * k); x.closePath(); x.fill(); x.stroke(); g = x.createLinearGradient(0, by - bh, 0, by); g.addColorStop(0, '#d9b87c'); g.addColorStop(1, '#a88550'); x.fillStyle = g; x.strokeStyle = '#24160d'; x.fillRect(bx + 8 * k, by - bh, bw, bh); x.strokeRect(bx + 8 * k, by - bh, bw, bh); x.save(); x.translate(bx + 8 * k + bw * .17, by - bh * .86); const ms = bw * .66 / 750; x.scale(ms, ms); x.translate(-77, -122); x.fillStyle = '#7a2410'; x.fill(mk, 'evenodd'); x.fillStyle = '#0c7a58'; x.fill(gr); x.restore(); x.strokeStyle = '#8a5a24'; x.lineWidth = 2.4; for (const u of [.24, .78]) { x.beginPath(); x.moveTo(bx + 8 * k + bw * u, by - bh); x.lineTo(bx + 8 * k + bw * u, gy - 10 * k); x.stroke(); }
    fig('run', bx + bw + 40 * k, 66 * k, 12); fig('dog', bx + bw + 92 * k, 40 * k, 14); fig('cat', bx + bw + 138 * k, 34 * k, 17);
  } };
})();
/* 4. a scarab rolls the sun on */
const Scarab = (() => {
  const cv = $('#scarab'), g = G.scarab, pr = part('scarab');
  return { draw(T) {
    const r = rect(cv); if (r.top > vh || r.bottom < 0) return; const [x, W, H] = fit(cv), p = RM ? .55 : win(vh - r.top, vh * .10, vh * .98), yb = X => H - 34 - 10 * Math.sin(X * .011 + .6) - 4 * Math.sin(X * .03), R = mix(15, vw > 900 ? 58 : 44, p), X = mix(-60, W + (vw > 900 ? 60 : 40), p), Y = yb(X);
    x.strokeStyle = '#24160d'; x.lineWidth = 1.6; x.beginPath(); for (let a = 0; a <= W; a += 6) a ? x.lineTo(a, yb(a)) : x.moveTo(a, yb(a)); x.stroke(); x.lineWidth = 1; x.globalAlpha = .4; for (let a = 8; a < W; a += 23) { x.beginPath(); x.moveTo(a, yb(a) + 8 + (a * 7 % 13)); x.lineTo(a + 9 + a % 8, yb(a) + 8 + (a * 7 % 13)); x.stroke(); } x.globalAlpha = 1;
    x.strokeStyle = '#a8341a'; x.lineWidth = 2; x.setLineDash([2, 7]); x.beginPath(); for (let a = 0; a < X - R - 46; a += 6) a ? x.lineTo(a, yb(a) - 4) : x.moveTo(a, yb(a) - 4); x.stroke(); x.setLineDash([]);
    const cy = Y - R, gl = x.createRadialGradient(X, cy, R * .6, X, cy, R * 2.6); gl.addColorStop(0, 'rgba(238,160,40,.55)'); gl.addColorStop(1, 'rgba(238,160,40,0)'); x.fillStyle = gl; x.fillRect(X - R * 3, cy - R * 3, R * 6, R * 6); x.save(); x.translate(X, cy); x.rotate(X / R); x.strokeStyle = '#a8341a'; x.lineWidth = 2; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; x.beginPath(); x.moveTo(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12); x.lineTo(Math.cos(a) * R * (i % 2 ? 1.25 : 1.36), Math.sin(a) * R * (i % 2 ? 1.25 : 1.36)); x.globalAlpha = ss(.3, .8, p); x.stroke(); } x.globalAlpha = 1; const bg = x.createRadialGradient(-R * .3, -R * .3, 0, 0, 0, R); bg.addColorStop(0, '#ffd978'); bg.addColorStop(.6, '#e39a2c'); bg.addColorStop(1, '#b5481c'); x.fillStyle = bg; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill(); x.strokeStyle = '#24160d'; x.lineWidth = 1.8; x.stroke(); x.lineWidth = 1; x.globalAlpha = .5; for (const q of [.3, .58]) { x.beginPath(); x.arc(0, 0, R * q, q, q + 4.6); x.stroke(); } x.beginPath(); x.moveTo(-R * .9, 0); x.quadraticCurveTo(0, R * .35, R * .9, 0); x.stroke(); x.restore(); x.globalAlpha = 1;
    if (g) { const s = (vw > 900 ? 74 : 60) / g[1], sx = X - R - g[1] * s * .46; x.save(); x.translate(sx, yb(sx) - g[0] * s * .42); x.rotate(Math.PI / 2 - .16 + Math.sin(X * .22) * .07); x.scale(s, s); x.translate(-g[0] / 2, -g[1] / 2); x.fillStyle = '#0f8a66'; for (const f of pr) x.fill(f); x.fillStyle = '#24160d'; x.fill(gp.scarab); x.restore(); }
  } };
})();
/* 5. the doors close, and are sealed */
const Gate = (() => {
  const sec = $('#gate'), gs = $('.gs'), L = $('#doorL'), Rr = $('#doorR'), fx = $('#gfx'), seal = $('#gseal'); let dw = 0, t0 = -1, dust = [], pT = 0, tS = -1; seal.innerHTML = $('#seal').innerHTML.replace(/id="cl"/, 'id="cl2"').replace(/url\(#cl\)/, 'url(#cl2)');
  function door(cv, left) {
    const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(dpr, 2); cv.width = w * k; cv.height = h * k; const x = cv.getContext('2d'), r = rng(left ? 11 : 23); x.scale(k, k); const ix = left ? w : 0, gd = x.createRadialGradient(ix, h * .46, 20, ix, h * .46, Math.max(w, h * .6)); gd.addColorStop(0, '#8f6840'); gd.addColorStop(.35, '#5c3f27'); gd.addColorStop(1, '#231610'); x.fillStyle = gd; x.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 55; i++) { x.fillStyle = r() < .5 ? 'rgba(0,0,0,.13)' : 'rgba(255,214,150,.06)'; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    const cut = (fn) => { x.save(); x.translate(1.1, 1.3); x.strokeStyle = x.fillStyle = 'rgba(255,212,146,.30)'; fn(); x.restore(); x.strokeStyle = x.fillStyle = 'rgba(16,8,3,.86)'; fn(); }, m = 16; x.lineWidth = 2; cut(() => x.strokeRect(m, m, w - 2 * m, h - 2 * m)); cut(() => x.strokeRect(m + 8, m + 8, w - 2 * m - 16, h - 2 * m - 16));
    const keys = ['falcon', 'N', 'man', 'boat', 'R', 'woman', 'cat', 'H', 'cobra', 'K', 'M', 'lotus', 'bull', 'ka', 'L', 'star', 'A', 'dog', 'wick', 'U', 'run', 'fish', 'D', 'jackal'], n = Math.max(2, Math.round((w - 60) / 74)), cw = (w - 64) / n; let a = left ? 0 : 9; for (let c = 0; c < n; c++) { const cx = 32 + cw * (c + .5); if (c) cut(() => { x.lineWidth = 1.6; x.beginPath(); x.moveTo(32 + cw * c, 40); x.lineTo(32 + cw * c, h - 40); x.stroke(); }); let y = 48; while (y < h - 96) { const key = keys[a++ % keys.length], q = G[key]; if (!q) continue; const s = Math.min((cw - 20) / q[0], 58 / q[1], .23), hh = q[1] * s, ww = q[0] * s; if (Math.hypot(cx - ix, y + hh / 2 - h * .46) > 128) { const pn = r() < .24 ? ['rgba(20,150,112,.55)', 'rgba(214,158,52,.5)', 'rgba(184,60,30,.5)'][a % 3] : null; for (const [o, col] of [[1.2, 'rgba(255,212,146,.32)'], [0, 'rgba(16,8,3,.9)']]) { x.save(); x.translate(cx - ww / 2 + o, y + o); x.scale(s, s); x.fillStyle = x.strokeStyle = col; x.lineWidth = 7; x.fill(gp[key]); x.stroke(gp[key]); x.restore(); } if (pn) { x.save(); x.translate(cx - ww / 2, y); x.scale(s, s); x.strokeStyle = pn; x.lineWidth = 9; x.stroke(gp[key]); x.restore(); } } y += hh + 20; } }
    for (const R of [112, 100]) cut(() => { x.lineWidth = 2.2; x.beginPath(); x.arc(ix, h * .46, R, 0, TAU); x.stroke(); }); for (let i = 0; i < 24; i++) { const an = i / 24 * TAU + .13; cut(() => { x.lineWidth = 1.6; x.beginPath(); x.moveTo(ix + Math.cos(an) * 102, h * .46 + Math.sin(an) * 102); x.lineTo(ix + Math.cos(an) * 110, h * .46 + Math.sin(an) * 110); x.stroke(); }); } const ed = x.createLinearGradient(ix, 0, ix + (left ? -16 : 16), 0); ed.addColorStop(0, 'rgba(255,214,150,.55)'); ed.addColorStop(.2, 'rgba(255,214,150,.14)'); ed.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = ed; x.fillRect(left ? w - 16 : 0, 0, 16, h); const bt = x.createLinearGradient(0, h - 150, 0, h); bt.addColorStop(0, 'rgba(29,19,13,0)'); bt.addColorStop(1, 'rgba(22,14,9,1)'); x.fillStyle = bt; x.fillRect(0, h - 150, w, 150);
  }
  const me = { p: 0, draw(T) {
    const r = rect(sec); if (r.top > vh + 100 || r.bottom < -50) return; if (dw !== gs.clientWidth) { dw = gs.clientWidth; door(L, true); door(Rr, false); }
    const p = me.p = RM ? 1 : clamp(-r.top / Math.max(1, r.height - vh)), dt = Math.min(.04, Math.max(0, T - pT)); pT = T; const c = ss(.10, .62, p) ** 1.25, jit = c > 0 && c < 1 ? Math.sin(p * 420) * .7 : 0; L.style.transform = `translateX(${(-(1 - c) * 101).toFixed(3)}%) translateY(${jit.toFixed(2)}px)`; Rr.style.transform = `translateX(${((1 - c) * 101).toFixed(3)}%) translateY(${(-jit).toFixed(2)}px)`;
    if (c >= .999 && t0 < 0) { t0 = T; const W = gs.clientWidth, H = gs.clientHeight; dust = RM ? [] : Array.from({ length: 190 }, () => { const mid = Math.random() < .62; return { x: mid ? W / 2 + (Math.random() - .5) * 16 : Math.random() * W, y: mid ? Math.random() * H : -8, vx: mid ? (Math.random() - .5) * 170 : 0, vy: mid ? (Math.random() - .6) * 40 : 40 + Math.random() * 120, l: .9 + Math.random() * 1.4, s: 1 + Math.random() * 2.4 }; }); } if (c < .97) { t0 = -1; }
    const el = t0 < 0 ? 9 : T - t0, sh = !RM && el < .5 ? Math.exp(-el * 8) * 7 * Math.cos(el * 70) : 0; gs.style.transform = sh ? `translateY(${sh.toFixed(2)}px)` : '';
    const sk = win(p, .70, .79), se = out(sk); seal.style.opacity = Math.min(1, sk * 4); seal.style.transform = `translate(-50%,-50%) scale(${mix(2.7, 1, se).toFixed(3)}) rotate(${mix(-26, -6, se).toFixed(1)}deg)`; if (sk >= 1 && tS < 0) tS = T; if (sk < .9) tS = -1;
    const [x, W, H] = fit(fx), cy = H * .46; if (c > .02 && c < .999) { const gap = (1 - c) * W * .5, g = x.createLinearGradient(W / 2 - gap - 60, 0, W / 2 - gap, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); x.fillStyle = 'rgba(40,20,6,.34)'; for (const q of [-1, 1]) { const ex = W / 2 + q * gap, s2 = x.createLinearGradient(ex, 0, ex - q * 46, 0); s2.addColorStop(0, 'rgba(50,26,8,.5)'); s2.addColorStop(1, 'rgba(50,26,8,0)'); x.fillStyle = s2; x.fillRect(q < 0 ? ex : ex - 46, 0, 46, H); } }
    const ck = ss(.63, .72, p); if (ck > 0) { x.lineCap = 'round'; for (const yy of [-15, 0, 15]) for (const q of [-1, 1]) { const ex = W / 2 + q * mix(0, 100, ck); for (const [lw, col, ds] of [[6, '#4f3216', []], [3, '#caa062', [4, 5]]]) { x.lineWidth = lw; x.strokeStyle = col; x.setLineDash(ds); x.beginPath(); x.moveTo(W / 2, cy + yy * .5); x.quadraticCurveTo(W / 2 + q * 50, cy + yy * 1.3, ex, cy + yy); x.stroke(); } } x.setLineDash([]); x.lineCap = 'butt'; }
    for (let i = dust.length - 1; i >= 0; i--) { const d = dust[i]; d.l -= dt; if (d.l <= 0) { dust.splice(i, 1); continue; } d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= .97; d.vy += 70 * dt; x.globalAlpha = Math.min(1, d.l) * .7; x.fillStyle = '#d8b075'; x.beginPath(); x.arc(d.x, d.y, d.s, 0, TAU); x.fill(); } x.globalAlpha = 1;
  } }; return me;
})();
/* the three trade signs write themselves */
{ const jIO = new IntersectionObserver(e => e.forEach(q => q.isIntersecting && q.target.classList.add('on')), { rootMargin: '0px 0px -18% 0px' }); $$('.job').forEach(j => { $$('header svg path', j).forEach(p => p.setAttribute('pathLength', '1')); if (RM) j.classList.add('on'); else { j.classList.add('wait'); jIO.observe(j.querySelector('header').parentElement); } }); }


/* ───────── the loop ───────── */
const hero = $('#hero'), pic = $('#pic'), yard = $('#how'), stage = $('.stage'), sheet = $('#sheet'), nite = $('.nite'), ringEl = $('.ring'), stone = $('#stone'), ash = $('#ashlar'), end = $('#end'), carveEl = $('#carve'), bar = $('#bar'), ropeI = $('#rope i'), ropeB = $('#rope b'), liS = $$('#steps li'), barS = $$('#course i'), toned = $$('[data-tone]'), stepsEl = $('.steps'), yH2 = $('.stage h2');
let sy = scrollY, lastY = sy, vel = 0, bS = RM ? .84 : 0, stepN = 0, px = -999, py = -999, pvx = 0, pvy = 0, tone = '', hid = false, open = false, dirY = 0, lx = innerWidth * .5, ly = innerHeight * .7, held = -99, rodM = -1;
const ptr = (x, y, up) => { if (px > -900) { pvx = clamp(pvx + (x - px) * 1.6, -150, 150); pvy = clamp(pvy + (y - py) * 1.6, -110, 110); } px = x; py = y - up; held = performance.now() / 1000; };
addEventListener('pointermove', e => e.pointerType === 'mouse' && ptr(e.clientX, e.clientY, 0), { passive: true });
for (const k of ['touchstart', 'touchmove']) addEventListener(k, e => ptr(e.touches[0].clientX, e.touches[0].clientY, 34), { passive: true });

function frame(ms) {
  const T = ms / 1000; sy = scrollY; const dy = sy - lastY; lastY = sy; vel = mix(vel, dy, .18); pvx *= .93; pvy *= .93;
  const max = document.documentElement.scrollHeight - vh, pr = clamp(sy / max), drop = pr * (vh - 60); ropeI.style.transform = `scaleY(${(drop / vh).toFixed(4)})`; ropeB.style.transform = `translateY(${drop.toFixed(1)}px) rotate(${clamp(vel * .5, -14, 14).toFixed(1)}deg)`;
  const hR = rect(hero), yR = rect(yard), eR = rect(end);
  /* torch */
  const inHero = hR.bottom > 0, inEnd = eR.top < vh; if (inHero || inEnd) {
    const r = rect(inHero ? pic : carveEl), big = !inHero, use = T - held < 4.5 && !RM; let tx, ty; if (use) { tx = px; ty = py; } else { tx = r.left + r.width * (.5 + (big ? .40 : .30) * Math.sin(T * .55)); ty = r.top + r.height * ((big ? .54 : .52) + (big ? .14 : .20) * Math.cos(T * .73)); if (inHero && Roll.y > 0 && ty < vh * .25) ty = Roll.y + 92; } const k = use ? .30 : .05; lx = mix(lx, tx, k); ly = mix(ly, ty, k);
    const c = rect(carveEl), bw = Math.min(c.width, 1000), bh = bw * .5; Wall.draw(RM ? 4 : T, { lx, ly, px, py, vx: pvx, vy: pvy, top: inHero, big, sc: big ? sy - Math.round(scrollY + eR.top) : sy, d0: r.top - 70, d1: r.top + 30, dim: big ? .18 : vw >= 900 ? .8 : .16, bx: [c.left + (c.width - bw) / 2, c.top + (c.height - bh) / 2, bw, bh] }); }
  { const m = new Date().getMinutes(); if (m !== rodM) { rodM = m; rod(); } }
  Say.draw(T); Roll.draw(); Cord.draw(T); Walk.draw(T); Scarab.draw(T); Gate.draw(T);
  /* monument */
  const q = RM ? .84 : clamp(-yR.top / (yR.height - vh)); bS = RM ? q : mix(bS, q, Math.abs(q - bS) < .0004 ? 1 : .16); const ec = RM ? 0 : ss(.855, .965, bS), n = RM ? 0 : ss(.10, .34, ec);
  if (yR.top < vh && yR.bottom > 0) {
    const tip = Mon.draw(bS, RM ? 0 : T, n), m = rect(Mon.cv), s0 = rect(stage), cx = tip[0] + m.left - s0.left, cy = tip[1] + m.top - s0.top, R = ec * Math.hypot(vw, s0.height) * 1.02; nite.style.clipPath = `circle(${R.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`; ringEl.style.clipPath = `circle(${(R + (ec > 0 ? 5 + 16 * Math.sin(Math.PI * ec) : 0)).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
    const far = e => { const b = rect(e), dx = Math.max(Math.abs(b.left + 60 - cx), 0), dy2 = b.top - s0.top + 20 - cy; return Math.hypot(dx, dy2) < R; }; stepsEl.style.color = far(liS[stepN]) ? 'var(--pale)' : ''; yH2.style.color = far(yH2) ? 'var(--pale)' : '';
    const th = [0, .08, .205, .665, .855], k = th.filter(t => bS >= t).length - 1; if (k !== stepN) { liS.forEach((l, i) => l.classList.toggle('on', i === k)); stepN = k; } barS.forEach((l, i) => l.style.setProperty('--f', win(bS, th[i], th[i + 1] ?? 1).toFixed(3)));
  }
  /* quarry blocks catch the light */
  { const r = rect(ash); if (r.top < vh && r.bottom > 0) { const use = T - held < 3; ash.style.setProperty('--mx', (use ? px : vw * (.5 + .42 * Math.sin(T * .7))) + 'px'); ash.style.setProperty('--my', (use ? py : r.top + r.height * (.5 + .4 * Math.sin(T * .47))) + 'px'); for (const l of ash.children) { const b = rect(l); l.style.setProperty('--ox', b.left + 'px'); l.style.setProperty('--oy', b.top + 'px'); } } }
  { const r = rect(Burn.cv); if (r.top < vh && r.bottom > 0) Burn.draw(RM ? 3 : T, ss(vh, vh * .15, r.top)); }
  for (const k in Jobs) { const t = Jobs[k], r = rect(t.cv); if (r.top > vh + 20 || r.bottom < -20) continue; if (RM && t.once > 60) continue; t.once = (t.once || 0) + 1; try { t.draw(T, RM ? 1 : win(vh * .94 - r.top, 0, vh * .56)); } catch (e) { console.error(k, e); delete Jobs[k]; } }
  { let t = 'dark'; for (const e of toned) { const r = rect(e); if (r.top <= 32 && r.bottom > 32) t = e === yard ? (ec > .5 ? 'dark' : 'pap') : e.id === 'gate' ? (Gate.p > .5 ? 'dark' : 'pap') : e.dataset.tone; } if (t !== tone) { tone = t; bar.classList.toggle('ink', t === 'pap'); }
    dirY = dy > 0 ? Math.max(0, dirY) + dy : dy < 0 ? Math.min(0, dirY) + dy : dirY; const h = !open && sy > 70 && (dirY > 24 || (hid && dirY > -24)); if (h !== hid) { hid = h; bar.classList.toggle('up', h); } }
  if (!RM || frame.n++ < 70) requestAnimationFrame(frame);
}
frame.n = 0;

/* ───────── wiring ───────── */
const mb = $('#mb'), menu = $('#menu'), toggle = v => { open = v; mb.setAttribute('aria-expanded', v); $('span', mb).textContent = v ? 'Close' : 'Menu'; menu.classList.toggle('on', v); bar.classList.toggle('open', v); bar.classList.remove('up'); hid = false; document.documentElement.style.overflow = v ? 'hidden' : ''; };
mb.onclick = () => toggle(!open); $$('a', menu).forEach(a => a.addEventListener('click', () => toggle(false))); addEventListener('keydown', e => e.key === 'Escape' && open && (toggle(false), mb.focus()));
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); scrollTo({ top: a.getAttribute('href') === '#top' ? 0 : rect(t).top + scrollY }); }));
$('#form').onsubmit = async e => { e.preventDefault(); const v = id => $(id).value.trim() || $(id).placeholder, seal = $('#seal'), o = $('#said'), msg = `To: info@nmasolutions.co.ke\nAbout: ${$('#f-need').value}\n\n${v('#f-msg')}\n\nFrom: ${v('#f-name')}`; seal.classList.remove('hit'); void seal.offsetWidth; seal.classList.add('hit'); const l = document.createElement('a'); l.href = `mailto:info@nmasolutions.co.ke?subject=${encodeURIComponent($('#f-need').value)}&body=${encodeURIComponent(v('#f-msg') + '\n\n' + v('#f-name'))}`; l.textContent = 'info@nmasolutions.co.ke'; let ok = true; try { await navigator.clipboard.writeText(msg); } catch { ok = false; } o.replaceChildren(ok ? 'Sealed and copied. Send it to ' : 'Sealed. Send it to ', l); };
let rz; addEventListener('resize', () => { const w = innerWidth; vh = innerHeight; if (w === vw) return; vw = w; clearTimeout(rz); rz = setTimeout(() => { Wall.size(); Wall.text(); Say.build(); rod(); jobScribe(); if (RM) { frame.n = 0; requestAnimationFrame(frame); } }, 120); });
if (RM) addEventListener('scroll', () => { frame.n = 0; requestAnimationFrame(frame); }, { passive: true });
const lay = () => { $$('section.pap').forEach(e => e.style.backgroundPositionY = -(e.offsetTop % 512) + 'px'); sheet.style.backgroundPositionY = -(yard.offsetTop % 512) + 'px'; }; const pgRO = new ResizeObserver(lay); pgRO.observe(document.body); lay();
ring($('#cart'), 'NMA', { w: 400, h: 92, gap: 22, label: false, fresh: -1 }); jobScribe();
Wall.size(); requestAnimationFrame(frame); setTimeout(() => { Wall.carve(); textures(); }, 30);
Promise.race([Promise.all([document.fonts.load('600 40px "Hepta Slab"'), document.fonts.load('520 30px "Hepta Slab"'), document.fonts.load('500 14px "Instrument Sans"')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => { Wall.text(); Say.build(); });
setTimeout(() => { const h1 = $('#h1'); if (+getComputedStyle(h1).opacity < .05 && scrollY < 40) h1.style.opacity = 1; }, 7000);
})();
