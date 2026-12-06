// NMA symbol geometry, traced from the supplied logo artwork (see logo-data.js).
// REVIEW: regenerate from the official vector master when available.
import { LOGO_DATA } from './logo-data.js';

const [x0, y0, x1, y1] = LOGO_DATA.bbox;
const CX = (x0 + x1) / 2, CY = (y0 + y1) / 2;
export const LOGO_SCALE = 75;
export const LOGO = { body: LOGO_DATA.body, accent: LOGO_DATA.accent, bbox: LOGO_DATA.bbox, colors: LOGO_DATA.colors };
export const logoTo3D = ([x, y]) => [(x - CX) / LOGO_SCALE, -(y - CY) / LOGO_SCALE];

export function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inShape = (x, y, s) => pointInPoly(x, y, s.outer) && !s.holes.some(h => pointInPoly(x, y, h));

// 0 = outside, 1 = navy body, 2 = emerald accent
export function logoHit(x, y) {
  if (LOGO.accent.some(s => inShape(x, y, s))) return 2;
  if (LOGO.body.some(s => inShape(x, y, s))) return 1;
  return 0;
}

// Point on the accent's long axis, t in 0..1 (bottom-left → top-right), in logo pixel space
export function accentAxis(t) {
  const pts = LOGO.accent[0].outer;
  let lo = pts[0], hi = pts[0];
  pts.forEach(p => { if (p[0] - p[1] < lo[0] - lo[1]) lo = p; if (p[0] - p[1] > hi[0] - hi[1]) hi = p; });
  return [lo[0] + (hi[0] - lo[0]) * t, lo[1] + (hi[1] - lo[1]) * t];
}
export const BBOX = { x0, y0, x1, y1 };
