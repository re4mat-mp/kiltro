// Shared geometry helpers: the hull's mathematical shape, a loft builder, foils, tubes.
import * as THREE from 'three';
import { S } from './specs.js';

export const L = S.hullLength;
export const B2 = S.beam / 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// ---- The hull as functions of t = x / L (0 transom → 1 bow) ----
export function sheerY(t) { return S.freeboardAft + (S.freeboardBow - S.freeboardAft) * Math.pow(clamp(t, 0, 1), 1.7); }

export function halfBeam(t) {
  t = clamp(t, 0, 1);
  const tm = 0.47, tr = S.transomBeamRatio;
  if (t <= tm) { const u = t / tm; return B2 * (tr + (1 - tr) * Math.sin(u * Math.PI / 2)); }
  const u = (t - tm) / (1 - tm);
  return B2 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.05)), 0.64);
}

export function keelY(t) {
  t = clamp(t, 0, 1);
  const deep = -S.canoeDepth, tm = 0.44;
  if (t <= tm) { const u = t / tm; return S.transomBottom + (deep - S.transomBottom) * Math.sin(u * Math.PI / 2); }
  const u = (t - tm) / (1 - tm);
  return deep + (S.bowForefoot - deep) * Math.pow(u, 1.9);
}

// Section fullness: boxy, flat sections aft; a fine V forward.
export function sectionN(t) { return 1.75 + 1.45 * Math.pow(1 - clamp(t, 0, 1), 1.1); }

// A point on the starboard half of the hull. th: 0 = keel centreline, 1 = sheer.
export function hullPoint(t, th, out = new THREE.Vector3()) {
  const a = th * Math.PI / 2, e = 2 / sectionN(t);
  const b = halfBeam(t), k = keelY(t), s = sheerY(t);
  const z = b * Math.pow(Math.sin(a), e);
  const y = k + (s - k) * (1 - Math.pow(Math.cos(a), e));
  const rake = smooth(0.84, 1, t) * S.stemRake * ((s - y) / (s - k + 1e-6));
  return out.set(t * L - rake, y, z);
}

// Hull half-width at height y for station t (starboard z ≥ 0). Returns 0 under the hull bottom.
export function hullZAt(t, y) {
  const k = keelY(t), s = sheerY(t);
  if (y <= k) return 0;
  if (y >= s) return halfBeam(t);
  let lo = 0, hi = 1; const p = new THREE.Vector3();
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; hullPoint(t, m, p); if (p.y < y) lo = m; else hi = m; }
  return hullPoint(t, (lo + hi) / 2, p).z;
}

export const tOf = (x) => clamp(x / L, 0, 1);
export function deckY(x, z = 0) {
  const t = tOf(x), b = Math.max(halfBeam(t), 1e-3);
  return sheerY(t) + 0.085 * (1 - Math.min(1, (z / b) ** 2));
}

// ---- Loft: rows of points (same count) → surface. matOf(i, j) picks a material group per quad. ----
export function loft(rows, { closeRow = false, matOf = null, flip = false } = {}) {
  const nr = rows.length, nc = rows[0].length;
  const pos = [];
  rows.forEach(r => r.forEach(p => pos.push(p.x, p.y, p.z)));
  const groups = new Map();
  const cols = closeRow ? nc : nc - 1;
  for (let i = 0; i < nr - 1; i++) for (let j = 0; j < cols; j++) {
    const j2 = (j + 1) % nc;
    const a = i * nc + j, b = (i + 1) * nc + j, c = (i + 1) * nc + j2, d = i * nc + j2;
    const m = matOf ? matOf(i, j) : 0;
    if (!groups.has(m)) groups.set(m, []);
    const g = groups.get(m);
    if (flip) g.push(a, d, b, b, d, c); else g.push(a, b, d, b, c, d);
  }
  const index = []; const geo = new THREE.BufferGeometry();
  [...groups.keys()].sort().forEach(m => { const g = groups.get(m); geo.addGroup(index.length, g.length, m); index.push(...g); });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Fan-fill a closed outline (array of Vector3) from its centroid.
export function fan(points, flip = false) {
  const c = new THREE.Vector3(); points.forEach(p => c.add(p)); c.divideScalar(points.length);
  const pos = [c.x, c.y, c.z]; points.forEach(p => pos.push(p.x, p.y, p.z));
  const idx = [];
  for (let i = 0; i < points.length; i++) { const a = i + 1, b = ((i + 1) % points.length) + 1; flip ? idx.push(0, b, a) : idx.push(0, a, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Symmetric NACA 00xx half thickness at chord fraction u.
const naca = (u, th) => 5 * th * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);

// A foil hanging down from yTop: leading edge toward the bow (+x). Chord along x, thickness along z.
export function foil({ xLE, yTop, span, rootChord, tipChord, thick = 0.12, sweep = 0, steps = 10, n = 18 }) {
  const rows = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps, c = lerp(rootChord, tipChord, f), le = xLE - sweep * f, y = yTop - span * f;
    const row = [];
    for (let j = 0; j <= n; j++) { const u = 1 - Math.cos((j / n) * Math.PI / 1) ; const uu = u / 2; row.push(new THREE.Vector3(le - uu * c, y, naca(uu, thick) * c)); }
    for (let j = n - 1; j >= 1; j--) { const uu = (1 - Math.cos((j / n) * Math.PI)) / 2; row.push(new THREE.Vector3(le - uu * c, y, -naca(uu, thick) * c)); }
    rows.push(row);
  }
  const geo = loft(rows, { closeRow: true, flip: true });
  const tip = fan(rows[rows.length - 1], false);
  return mergeGeos([geo, tip]);
}

export function mergeGeos(geos) {
  const pos = [], idx = []; let off = 0;
  for (const g of geos) {
    const gg = g.index ? g : g.toNonIndexed();
    const p = gg.attributes.position.array; for (let i = 0; i < p.length; i++) pos.push(p[i]);
    if (gg.index) { const ix = gg.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + off); }
    else for (let i = 0; i < p.length / 3; i++) idx.push(i + off);
    off += p.length / 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); out.computeVertexNormals();
  return out;
}

// A tube through points (cables, pipes, stays).
export function tube(points, r = 0.012, color = 0x333333, matFactory) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => Array.isArray(p) ? new THREE.Vector3(...p) : p), false, 'catmullrom', 0.2);
  const geo = new THREE.TubeGeometry(curve, Math.max(8, points.length * 10), r, 6, false);
  return new THREE.Mesh(geo, matFactory ? matFactory(color) : new THREE.MeshStandardMaterial({ color }));
}

export function line(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6, 1), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}

// Keep furniture and machinery inside the hull: any box or cylinder whose outboard bottom edge pokes
// through the skin is slid inboard, or narrowed if it spans the centreline.
export function fitInside(root, margin = 0.04) {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse(o => {
    if (!o.isMesh || o.userData.noFit) return;
    const type = o.geometry.type;
    if (type !== 'BoxGeometry' && type !== 'CylinderGeometry') return;
    b.setFromObject(o);
    let lim = Infinity;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, (b.min.y + b.max.y) / 2]) {
      if (y > sheerY(tOf(x)) - 0.05) continue;
      lim = Math.min(lim, hullZAt(tOf(x), y) - margin);
    }
    if (!isFinite(lim)) return;
    lim = Math.max(lim, 0.05);
    if (b.min.z < 0 && b.max.z > 0) {
      const half = Math.max(-b.min.z, b.max.z);
      if (half > lim) o.scale.z *= lim / half;
      return;
    }
    const outer = b.max.z > 0 ? b.max.z : -b.min.z;
    if (outer <= lim) return;
    const width = b.max.z - b.min.z;
    const sign = b.max.z > 0 ? 1 : -1;
    if (width >= lim) { o.scale.z *= Math.max(0.2, (lim - 0.02) / width); o.position.z = sign * lim / 2; }
    else o.position.z -= sign * (outer - lim);
  });
}
