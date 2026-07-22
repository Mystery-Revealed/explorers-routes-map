// Rebuild the Explorers' Routes Map basemap from real data.
// - Texas outline: canonical mapShapes.js (real GeoJSON, DP-simplified), inverted
//   from its projection to lon/lat, re-projected into this map's frame.
// - Everything else (Gulf coast, Mexico, Florida, Cuba, Yucatan): Natural Earth
//   50m land, clipped to the map window, with the canonical Texas coast spliced
//   into the continental shoreline so state border and coast agree exactly.
// - Rivers: Natural Earth 50m centerlines (Mississippi, Rio Grande).
//
// Target projection (equirectangular): X = (lon+107)*38.5, Y = (37-lat)*37.5
// Map window: lon -107..-81.026, lat 17..37  ->  viewBox 0 0 1000 750

const fs = require('fs');

const PX = ([lon, lat]) => [(lon + 107) * 38.5, (37 - lat) * 37.5];
const LONLAT_BBOX = { w: -107, e: -81.026, s: 17, n: 37 };

// ---- 1. canonical Texas outline -> lon/lat ----
const shapesSrc = fs.readFileSync(process.argv[2], 'utf8');
const m = shapesSrc.match(/const TEXAS_OUTLINE =([\s\S]*?);/);
const outlineStr = m[1].split('+').map(s => s.trim().replace(/^"|"$/g, '')).join('');
const outlinePts = [...outlineStr.matchAll(/[ML]\s*([\d.]+),([\d.]+)/g)]
  .map(mm => [parseFloat(mm[1]), parseFloat(mm[2])])
  .map(([x, y]) => [ (x - 25) / 500 * 13.15 - 106.65, 36.5 - (y - 20) / 470 * 10.65 ]);
console.log('canonical outline pts:', outlinePts.length);

// ---- helpers ----
function fmt(n) { return +n.toFixed(1); }
function toPath(pts, close) {
  let d = '';
  pts.forEach((p, i) => { d += (i ? 'L' : 'M') + fmt(p[0]) + ',' + fmt(p[1]); });
  return d + (close ? 'Z' : '');
}
// perpendicular-distance polyline simplify (Douglas-Peucker)
function dp(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / len2));
      const px = ax + t * dx - pts[i][0], py = ay + t * dy - pts[i][1];
      const d2 = px * px + py * py;
      if (d2 > maxD) { maxD = d2; idx = i; }
    }
    if (Math.sqrt(maxD) > eps) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// Sutherland–Hodgman clip of a polygon against the lon/lat window
function clipPoly(pts) {
  const edges = [
    p => p[0] >= LONLAT_BBOX.w, p => p[0] <= LONLAT_BBOX.e,
    p => p[1] >= LONLAT_BBOX.s, p => p[1] <= LONLAT_BBOX.n,
  ];
  const inter = (a, b, edgeIdx) => {
    const v = [LONLAT_BBOX.w, LONLAT_BBOX.e, LONLAT_BBOX.s, LONLAT_BBOX.n][edgeIdx];
    if (edgeIdx < 2) { const t = (v - a[0]) / (b[0] - a[0]); return [v, a[1] + t * (b[1] - a[1])]; }
    const t = (v - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), v];
  };
  let out = pts;
  for (let e = 0; e < 4; e++) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      const curIn = edges[e](cur), prevIn = edges[e](prev);
      if (curIn) { if (!prevIn) out.push(inter(prev, cur, e)); out.push(cur); }
      else if (prevIn) out.push(inter(prev, cur, e));
    }
    if (!out.length) return [];
  }
  return out;
}
function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

// ---- 2. Natural Earth land, clipped ----
const land = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const polys = [];
for (const f of land.features) {
  const geoms = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const g of geoms) {
    const ring = g[0]; // outer ring only; no lakes needed at this scale
    const clipped = clipPoly(ring);
    if (clipped.length > 2 && Math.abs(polyArea(clipped)) > 0.05) polys.push(clipped);
  }
}
polys.sort((a, b) => Math.abs(polyArea(b)) - Math.abs(polyArea(a)));
console.log('clipped land polys:', polys.length, 'areas:', polys.slice(0, 6).map(p => Math.abs(polyArea(p)).toFixed(1)));

// ---- 3. splice canonical Texas coast into the continental polygon ----
// Texas coast runs from the Sabine mouth to the Rio Grande mouth.
const SABINE = [-93.87, 29.7], RIOGRANDE = [-97.15, 25.95];
function nearestIdx(pts, target) {
  let best = 0, bd = Infinity;
  pts.forEach((p, i) => { const d = dist2(p, target); if (d < bd) { bd = d; best = i; } });
  return best;
}
const continent = polys[0];
// canonical coast segment (outline is clockwise from NW panhandle corner:
// east along Red River, down the Sabine, down the coast, up the Rio Grande)
const oSab = nearestIdx(outlinePts, SABINE), oRG = nearestIdx(outlinePts, RIOGRANDE);
const coastSeg = outlinePts.slice(Math.min(oSab, oRG), Math.max(oSab, oRG) + 1);
const coastSabFirst = dist2(coastSeg[0], SABINE) < dist2(coastSeg[coastSeg.length - 1], SABINE)
  ? coastSeg : [...coastSeg].reverse();
const cSab = nearestIdx(continent, SABINE), cRG = nearestIdx(continent, RIOGRANDE);
// walk continent ring; between the two junctions substitute the canonical coast
let spliced;
{
  const n = continent.length;
  const fwd = [];
  for (let i = cSab; ; i = (i + 1) % n) { fwd.push(i); if (i === cRG) break; if (fwd.length > n) break; }
  const bwd = [];
  for (let i = cSab; ; i = (i - 1 + n) % n) { bwd.push(i); if (i === cRG) break; if (bwd.length > n) break; }
  const drop = (fwd.length <= bwd.length) ? fwd : bwd;           // the NE coast run to replace
  const keepSet = new Set(drop.slice(1, -1));
  const rest = [];
  for (let i = cRG; ; i = (i + (drop === fwd ? 1 : -1) + n) % n) { // continue around the ring
    rest.push(continent[i]); if (i === cSab) break; if (rest.length > n + 1) break;
  }
  spliced = [...coastSabFirst, ...rest.slice(1, -1)];
  console.log('splice: dropped', drop.length, 'NE pts, inserted', coastSabFirst.length, 'canonical pts, ring now', spliced.length);
}

// ---- 4. project + simplify + emit ----
const landPaths = [];
{
  const main = dp(spliced.map(PX), 1.2);
  landPaths.push(toPath(main, true));
  for (let i = 1; i < polys.length; i++) {
    const proj = dp(polys[i].map(PX), 1.2);
    if (proj.length > 2) landPaths.push(toPath(proj, true));
  }
}

// ---- 5. rivers ----
const rivers = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
function riverPaths(nameRe) {
  const out = [];
  for (const f of rivers.features) {
    if (!nameRe.test(f.properties.name || '')) continue;
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const line of lines) {
      const inWin = line.filter(p => p[0] >= LONLAT_BBOX.w && p[0] <= LONLAT_BBOX.e && p[1] >= LONLAT_BBOX.s && p[1] <= LONLAT_BBOX.n + 0.2);
      if (inWin.length > 1) out.push(dp(inWin.map(PX), 1.0));
    }
  }
  return out;
}
const missPaths = riverPaths(/^Mississippi$/i);
const rgPaths = riverPaths(/Rio Grande|Bravo/i);
console.log('mississippi segs:', missPaths.length, 'rio grande segs:', rgPaths.length);

// ---- 6. canonical Texas outline projected (dotted state border) ----
const texasPath = toPath(dp(outlinePts.map(PX), 0.8), true);

// ---- 7. verification: project the 21 canonical cities into the new frame ----
const cm = shapesSrc.match(/const CITIES = \[([\s\S]*?)\];/)[1];
const cities = [...cm.matchAll(/name: '([^']+)', x: ([\d.]+), y: ([\d.]+)/g)].map(mm => {
  const lon = (parseFloat(mm[2]) - 25) / 500 * 13.15 - 106.65;
  const lat = 36.5 - (parseFloat(mm[3]) - 20) / 470 * 10.65;
  const [X, Y] = PX([lon, lat]);
  return { name: mm[1], x: fmt(X), y: fmt(Y) };
});

const result = {
  landPaths, texasPath,
  mississippi: missPaths.map(p => toPath(p, false)),
  rioGrande: rgPaths.map(p => toPath(p, false)),
  cities,
};
fs.writeFileSync(process.argv[5], JSON.stringify(result, null, 1));
console.log('wrote', process.argv[5],
  '| land paths:', landPaths.length,
  '| texas pts:', (texasPath.match(/L/g) || []).length + 1,
  '| main land d len:', landPaths[0].length);
