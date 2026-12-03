// Small exterior fittings, shaped from the photos of Kiltro: framed deck hatches, self-tailing winches, clutches,
// cleats, fenders, the lifebuoy. Each returns a group at the origin; the callers place them and bake each part
// into one mesh per material (parts.js), so the detail costs a handful of draw calls.
import * as THREE from 'three';
import { rbox, box, cyl, group } from './parts.js';

// A rounded rectangle as a shape, centred, w along x and d along y.
function roundRect(w, d, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -d / 2;
  path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  path.lineTo(x + w, y + d - r); path.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
  path.lineTo(x + r, y + d); path.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
  path.lineTo(x, y + r); path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return path;
}

// A flush deck hatch: aluminium frame with rounded corners, a smoked acrylic lens, two black handles at the aft
// edge (or two black grab strips across the lens on the big forepeak hatch). w across the boat, d fore and aft.
export function hatch(w, d, M, { strips = false } = {}) {
  const rim = 0.035;
  const s = roundRect(d, w, 0.05); s.holes.push(roundRect(d - 2 * rim, w - 2 * rim, 0.03, new THREE.Path()));
  const fg = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 4 });
  fg.rotateX(-Math.PI / 2);
  const g = group(new THREE.Mesh(fg, M.alu), rbox(d - 2 * rim + 0.01, 0.014, w - 2 * rim + 0.01, 0.006, M.lens, 0, 0.018, 0));
  if (strips) for (const z of [-w * 0.2, w * 0.2]) g.add(box(d - 0.12, 0.004, 0.05, M.black, 0, 0.027, z));
  else for (const z of [-w * 0.28, w * 0.28]) g.add(rbox(0.035, 0.022, 0.09, 0.008, M.black, -d / 2 + rim + 0.04, 0.034, z));
  return g;
}

// A two-speed self-tailing winch: chrome drum with a waist, the black self-tailing jaw on top, a chrome cap.
// r = drum radius. Sits on y = 0.
export function winch(r, M) {
  const P = (pts) => pts.map(([a, b]) => new THREE.Vector2(a, b));
  const drum = new THREE.LatheGeometry(P([[0.001, 0], [1.18 * r, 0], [1.18 * r, 0.016], [1.0 * r, 0.03], [0.9 * r, 0.09], [0.97 * r, 0.15], [0.6 * r, 0.15]]), 22);
  const jaw = new THREE.LatheGeometry(P([[0.6 * r, 0.15], [1.04 * r, 0.152], [1.06 * r, 0.175], [1.0 * r, 0.2], [0.6 * r, 0.2]]), 22);
  const cap = new THREE.LatheGeometry(P([[0.62 * r, 0.2], [0.58 * r, 0.225], [0.3 * r, 0.24], [0.001, 0.242]]), 22);
  return group(new THREE.Mesh(drum, M.chrome), new THREE.Mesh(jaw, M.black), new THREE.Mesh(cap, M.chrome));
}

// A bank of n rope clutches side by side (black bodies, levers raised a little), lines run along x.
export function clutches(n, M) {
  const g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const z = (k - (n - 1) / 2) * 0.052;
    g.add(rbox(0.19, 0.055, 0.046, 0.012, M.black, 0, 0.028, z));
    const lever = rbox(0.13, 0.014, 0.034, 0.006, M.black, 0.02, 0.064, z); lever.rotation.z = -0.12; g.add(lever);
  }
  g.add(box(0.02, 0.07, n * 0.052 + 0.02, M.black, -0.1, 0.035, 0)); // the end plate
  return g;
}

// A deck cleat: two feet and a horn with rounded ends, along x.
export function cleat(len, m) {
  return group(rbox(len, 0.03, 0.036, 0.013, m, 0, 0.062, 0), box(0.035, 0.05, 0.03, m, -len * 0.27, 0.025, 0), box(0.035, 0.05, 0.03, m, len * 0.27, 0.025, 0));
}

// A fender in its cover, hanging along y with its top at the origin.
export function fender(m, h = 0.62, r = 0.11) {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + Math.PI * i / 12, y = Math.sin(a) * (h / 2), rr = r * Math.pow(Math.cos(a), 0.35); pts.push(new THREE.Vector2(Math.max(rr, 0.001), y)); }
  const f = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), m); f.position.y = -h / 2;
  return f;
}

// The lifebuoy: an orange ring with four white reflective bands, facing along x.
export function lifebuoy(M, R = 0.27, t = 0.055) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, t, 8, 32), M.orange);
  const g = group(ring);
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.TorusGeometry(R, t * 1.06, 8, 3, 0.22), M.white); b.rotation.z = k * Math.PI / 2 + Math.PI / 4 - 0.11; g.add(b); }
  g.rotation.y = Math.PI / 2;
  return g;
}

// The outline of a transom tread: straight along the door (shape x, len long), bowed out to depth (shape y).
export function treadShape(len, depth) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.quadraticCurveTo(0, 2 * depth, -len / 2, 0);
  return s;
}

export { cyl };
