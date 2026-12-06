// Location map: MapLibre GL + OpenFreeMap vector tiles (OpenStreetMap data), recoloured to the site palette.
// REVIEW: the pin is approximate (The Arch Place, Nyangumi Road, Kilimani). Confirm the exact coordinates.
export const ARCH_PLACE = [36.7893, -1.2864]; // [lng, lat]
const CDN = 'vendor/maplibre'; // MapLibre GL JS 4.7.1, self-hosted

const C = {
  bg: '#060D15', land: '#08121B', park: '#0A1A1C', water: '#0B1E2B', building: '#102331',
  road: 'rgba(145,162,176,0.30)', roadMajor: 'rgba(145,162,176,0.55)', label: '#91A2B0', halo: '#060D15', emerald: '#02CF91',
};

function loadMapLibre() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `${CDN}/maplibre-gl.css`; document.head.appendChild(css);
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = `${CDN}/maplibre-gl.js`; s.async = true;
    s.onload = () => window.maplibregl ? res(window.maplibregl) : rej(new Error('maplibre missing'));
    s.onerror = rej; document.head.appendChild(s);
  });
}

function recolour(map) {
  for (const l of map.getStyle().layers) {
    const id = l.id, set = (k, v) => { try { map.setPaintProperty(id, k, v); } catch {} };
    if (l.type === 'background') set('background-color', C.bg);
    else if (l.type === 'fill') {
      if (/water/.test(id)) set('fill-color', C.water);
      else if (/park|wood|grass|landcover|green/.test(id)) set('fill-color', C.park);
      else if (/building/.test(id)) { set('fill-color', C.building); set('fill-outline-color', 'rgba(145,162,176,.15)'); }
      else set('fill-color', C.land);
    } else if (l.type === 'line') {
      if (/water|river|stream/.test(id)) set('line-color', C.water);
      else if (/boundary|admin/.test(id)) set('line-color', 'rgba(145,162,176,.18)');
      else if (/motorway|trunk|primary|secondary/.test(id)) set('line-color', C.roadMajor);
      else set('line-color', C.road);
      try { if (/casing/.test(id)) map.setLayoutProperty(id, 'visibility', 'none'); } catch {}
    } else if (l.type === 'symbol') {
      set('text-color', C.label); set('text-halo-color', C.halo); set('text-halo-width', 1.2); set('icon-opacity', 0);
      if (/poi/.test(id)) { try { map.setLayoutProperty(id, 'visibility', 'none'); } catch {} }
    }
  }
  // extruded buildings give the district depth, in the same navy as the rest of the site
  const src = Object.keys(map.getStyle().sources).find(k => map.getStyle().sources[k].type === 'vector');
  if (src) {
    map.getStyle().layers.filter(l => l.type === 'fill' && /building/.test(l.id)).forEach(l => map.setLayoutProperty(l.id, 'visibility', 'none'));
    const firstLabel = map.getStyle().layers.find(l => l.type === 'symbol')?.id;
    map.addLayer({
      id: 'nma-buildings', type: 'fill-extrusion', source: src, 'source-layer': 'building', minzoom: 14,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#0E1E2B', 40, '#173246'],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.92,
      },
    }, firstLabel);
  }
}

export async function initMap(el, { reduced }) {
  const maplibregl = await loadMapLibre();
  const map = new maplibregl.Map({
    container: el,
    style: 'https://tiles.openfreemap.org/styles/positron',
    center: ARCH_PLACE,
    zoom: 15.6, pitch: 52, bearing: -18,
    cooperativeGestures: true, attributionControl: { compact: true },
    maxZoom: 18.5, minZoom: 11,
  });
  // on wide screens, offset the map's focal point so the pin sits to the right of the text column
  if (innerWidth > 860) map.setPadding({ left: Math.round(el.clientWidth * 0.36), top: 0, right: 0, bottom: 0 });
  map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'bottom-right');
  map.on('style.load', () => recolour(map));

  const pin = document.createElement('div');
  pin.className = 'map-pin';
  pin.innerHTML = '<i></i><span>NMA Solutions · The Arch Place</span>';
  pin.setAttribute('aria-hidden', 'true');
  new maplibregl.Marker({ element: pin, anchor: 'center' }).setLngLat(ARCH_PLACE).addTo(map);

  // a slow establishing move the first time the map comes into view
  if (!reduced()) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      map.once('idle', () => map.easeTo({ zoom: 16.4, bearing: -32, pitch: 58, duration: 6000, easing: t => 1 - Math.pow(1 - t, 3) }));
    }, { threshold: 0.4 });
    io.observe(el);
  }
  return map;
}
