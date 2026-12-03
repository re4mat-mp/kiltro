// The interior of Kiltro, read off the photos: owner's cabin forward with an island bed, saloon with a sofa to
// port and a U-dinette with two chairs to starboard, galley to port and nav station to starboard by the
// companionway, and two aft cabins with twin single berths on either side of the steps.
// Materials are light oak, a teak-and-holly sole, cream leather and white linen, all procedural (textures.js).
// Each part is built from many small pieces and then baked into one mesh per material, to keep phones fast.
import * as THREE from 'three';
import { S } from './specs.js';
import { halfBeam, sheerY, hullZAt, tOf, deckY, loft, lerp } from './geom.js';
import { part, mat, box, cyl, rbox, group, bake } from './parts.js';
import { oakTex, soleTex, leatherTex, linenTex, instrumentsTex, ATLAS } from './textures.js';

const hz = (x, y) => hullZAt(tOf(x), y);
// Keeps every piece inside the hull: a vertex that pokes through is pulled in to 1.5 cm inside the skin, so
// lockers, berths and settees follow the curve of the hull as built-in furniture does.
const inHull = (v) => {
  if (v.x < 0.15 || v.x > 16.9) return false;
  const lim = Math.max(0.02, hz(v.x, v.y) - 0.015);
  if (Math.abs(v.z) <= lim) return false;
  v.z = Math.sign(v.z) * lim; return true;
};
const at = (o, p, r) => { o.position.set(...p); if (r) o.rotation.set(...r); return o; };

// One set of materials per part (the selection glow works per material), all sharing the same textures.
function kit() {
  const tex = (map, color, tile, o = {}) => { const m = mat(color, o); m.map = map; m.userData.tile = tile; return m; };
  return {
    oak: tex(oakTex(), 0xffffff, 0.8, { rough: 0.5 }),
    shadow: mat(0x2a2018, { rough: 0.9 }), // behind the doors, so the gaps between them read
    trim: tex(oakTex(), 0x8a5a36, 0.8, { rough: 0.45 }),
    leather: Object.assign(tex(leatherTex(), 0xf2dcb8, 0.5, { rough: 0.78 }), { bumpMap: leatherTex(), bumpScale: 0.5, envMapIntensity: 0.35 }),
    linen: Object.assign(tex(linenTex(), 0xfbf4e8, 0.25, { rough: 0.95 }), { envMapIntensity: 0.45 }),
    throw: tex(linenTex(), 0xc9c4ba, 0.25, { rough: 0.95 }),
    corian: mat(0xf2f0ea, { rough: 0.28 }),
    steel: mat(0xc3c8cc, { metal: 0.85, rough: 0.28 }),
    basin: mat(0x8d9399, { metal: 0.8, rough: 0.35 }),
    chrome: mat(0xe2e5e8, { metal: 1, rough: 0.12 }),
    black: mat(0x141516, { rough: 0.22 }),
    china: mat(0xfbfbf8, { rough: 0.15 }),
    inlay: mat(0x2f3338, { rough: 0.55 }),
    strip: mat(0x1c1c1c, { rough: 0.9 }),
    lamp: mat(0xfff3d6, { rough: 0.4, extra: { emissive: 0xffd9a0, emissiveIntensity: 0.6 } }),
  };
}

// Floor that follows the hull between x0 and x1 at height y.
function sole(x0, x1, y, material) {
  const rows = [];
  for (let i = 0; i <= 16; i++) {
    const x = lerp(x0, x1, i / 16), w = Math.max(0.05, hz(x, y) - 0.03);
    rows.push([new THREE.Vector3(x, y, -w), new THREE.Vector3(x, y, w)]);
  }
  return new THREE.Mesh(loft(rows, { flip: true }), material);
}

// A hatch in the sole: its outline as dark seams and a flush ring pull.
function hatch(x, z, y, w, d, M) {
  const s = 0.007, h = 0.002;
  return group(box(w, h, s, M.strip, x, y + h / 2, z - d / 2), box(w, h, s, M.strip, x, y + h / 2, z + d / 2),
    box(s, h, d, M.strip, x - w / 2, y + h / 2, z), box(s, h, d, M.strip, x + w / 2, y + h / 2, z),
    at(new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 4, 12), M.chrome), [x, y + 0.002, z + d / 2 - 0.06], [Math.PI / 2, 0, 0]));
}

// Bulkhead across the boat at x, following the hull and the deck/coachroof, with door openings.
function bulkhead(x, y0, doors, material) {
  const t = tOf(x), b = halfBeam(t), sh = sheerY(t) - 0.06;
  const pts = [];
  const ys = 14;
  for (let i = 0; i <= ys; i++) { const y = lerp(sh, y0, i / ys); pts.push(new THREE.Vector2(-Math.max(0.02, hz(x, y) - 0.02), y)); }
  for (let i = 0; i <= ys; i++) { const y = lerp(y0, sh, i / ys); pts.push(new THREE.Vector2(Math.max(0.02, hz(x, y) - 0.02), y)); }
  const inRoof = x > S.coachroofFrom && x < S.coachroofTo - 0.6;
  if (inRoof) {
    const wb = Math.min(1.82, b - 0.6) - 0.08, top = deckY(x, 0) + S.coachroofHeight - 0.1;
    pts.push(new THREE.Vector2(wb, sh + 0.05), new THREE.Vector2(wb - 0.12, top), new THREE.Vector2(-wb + 0.12, top), new THREE.Vector2(-wb, sh + 0.05));
  } else {
    pts.push(new THREE.Vector2(0, deckY(x, 0) - 0.08));
  }
  const shape = new THREE.Shape(pts);
  for (const [zc, w, h] of doors) {
    const p = new THREE.Path(); p.moveTo(zc - w / 2, y0 + 0.02); p.lineTo(zc + w / 2, y0 + 0.02); p.lineTo(zc + w / 2, y0 + h); p.lineTo(zc - w / 2, y0 + h); p.lineTo(zc - w / 2, y0 + 0.02);
    shape.holes.push(p);
  }
  // 4 cm thick, so the cut edge reads as a real panel
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -0.02); g.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, material); m.position.x = x;
  // door frames: a rounded oak lining around each opening
  const out = group(m);
  for (const [zc, w, h] of doors) {
    out.add(box(0.06, 0.03, w + 0.06, material, x, y0 + h + 0.015, zc),
      box(0.06, h, 0.03, material, x, y0 + h / 2, zc - w / 2 - 0.015), box(0.06, h, 0.03, material, x, y0 + h / 2, zc + w / 2 + 0.015));
  }
  return out;
}

// Cabinet with door fronts on one face. axis 'z' = the front faces ±z (side gives the sign), 'x' = faces ±x.
// The carcass sits back 1 cm, so the gaps between the doors read; each door gets a round push latch.
function cabinet(M, cx, cy, cz, w, h, d, { axis = 'z', side = 1, doors = 2, rows = 1, kick = 0.07 } = {}) {
  const g = group();
  const along = axis === 'z' ? w : d, deep = axis === 'z' ? d : w;
  const place = (o, a, y, n) => { // a: along the front, n: outward from the front face
    if (axis === 'z') o.position.set(cx + a, y, cz + side * n); else o.position.set(cx + side * n, y, cz + a);
    return o;
  };
  const sz = (a, y, n) => axis === 'z' ? [a, y, n] : [n, y, a];
  g.add(place(box(...sz(along, h - kick, deep - 0.02), M.oak), 0, cy + kick / 2, -0.01));
  // a one-sided dark plane behind the doors, so the gaps read from outside and a cut shows no black slab
  const back = new THREE.Mesh(new THREE.PlaneGeometry(along - 0.004, h - kick - 0.004), M.shadow);
  back.rotation.y = axis === 'z' ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2;
  g.add(place(back, 0, cy + kick / 2, deep / 2 - 0.019));
  if (kick > 0) { // the toe kick: a dark recessed face, one-sided like the plane behind the doors
    const k = new THREE.Mesh(new THREE.PlaneGeometry(along, kick), M.strip);
    k.rotation.y = axis === 'z' ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2;
    g.add(place(k, 0, cy - h / 2 + kick / 2, deep / 2 - 0.06));
  }
  const gap = 0.008, dw = (along - gap * (doors + 1)) / doors, dh = (h - kick - gap * (rows + 1)) / rows;
  for (let i = 0; i < doors; i++) for (let r = 0; r < rows; r++) {
    const a = -along / 2 + gap + dw / 2 + i * (dw + gap), y = cy - h / 2 + kick + gap + dh / 2 + r * (dh + gap);
    g.add(place(rbox(...sz(dw, dh, 0.018), 0.006, M.oak), a, y, deep / 2 - 0.009));
    const lat = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), M.chrome);
    if (axis === 'z') lat.rotation.x = Math.PI / 2; else lat.rotation.z = Math.PI / 2;
    g.add(place(lat, a + (rows > 1 ? 0 : (i % 2 ? -1 : 1) * (dw / 2 - 0.05)), y + (rows > 1 ? dh / 2 - 0.04 : dh / 2 - 0.06), deep / 2 + 0.003));
  }
  return g;
}

// A worktop with a fiddle (raised lip) along the open edges.
function worktop(M, top, x, y, z, w, d, fiddles = []) {
  const g = group(rbox(w, 0.04, d, 0.012, top, x, y, z));
  for (const e of fiddles) {
    if (e === 'x+' || e === 'x-') g.add(rbox(0.025, 0.035, d, 0.01, M.oak, x + (e === 'x+' ? 1 : -1) * (w / 2 - 0.0125), y + 0.035, z));
    else g.add(rbox(w, 0.035, 0.025, 0.01, M.oak, x, y + 0.035, z + (e === 'z+' ? 1 : -1) * (d / 2 - 0.0125)));
  }
  return g;
}

// Sofa or settee along the hull: an oak plinth with a toe kick, seat cushions in segments, leaning back
// cushions and the oak ledge behind them. side = +1 outboard is +z (starboard), -1 port.
function sofa(M, x0, x1, zc, y, side, { seats = 3, back = true } = {}) {
  const len = x1 - x0, xc = (x0 + x1) / 2, g = group();
  g.add(rbox(len, 0.3, 0.58, 0.02, M.oak, xc, y + 0.2, zc + side * 0.02));
  g.add(box(len - 0.04, 0.06, 0.5, M.strip, xc, y + 0.03, zc + side * 0.05));
  const sw = len / seats;
  for (let i = 0; i < seats; i++) {
    const cx = x0 + sw * (i + 0.5);
    g.add(rbox(sw - 0.014, 0.13, 0.58, 0.05, M.leather, cx, y + 0.41, zc - side * 0.02, 2));
    if (back) {
      const b = rbox(sw - 0.014, 0.42, 0.15, 0.06, M.leather, cx, y + 0.69, zc + side * 0.23, 2);
      b.rotation.x = side * 0.14; g.add(b);
    }
  }
  if (back) {
    g.add(box(len, 0.52, 0.03, M.oak, xc, y + 0.64, zc + side * 0.33));
    g.add(rbox(len, 0.03, 0.14, 0.01, M.oak, xc, y + 0.915, zc + side * 0.29));
    g.add(rbox(len, 0.03, 0.02, 0.008, M.oak, xc, y + 0.945, zc + side * 0.225));
  }
  return g;
}

// Swivel tub chair (photos): chrome pedestal, round seat, a curved leather shell for back and arms.
// faceZ = +1 looks toward +z.
function tubChair(M, x, y, z, faceZ) {
  const g = group();
  g.add(at(cyl(0.2, 0.22, 0.02, M.chrome, 20), [0, 0.01, 0]));
  g.add(at(cyl(0.035, 0.035, 0.3, M.chrome, 10), [0, 0.17, 0]));
  g.add(at(cyl(0.24, 0.24, 0.05, M.oak, 20), [0, 0.33, 0]));
  g.add(rbox(0.46, 0.12, 0.44, 0.06, M.leather, 0, 0.41, 0.03, 2));
  const s = new THREE.Shape(), a0 = Math.PI / 2 - 1.95, a1 = Math.PI / 2 + 1.95;
  s.absarc(0, 0, 0.27, a0, a1, false); s.absarc(0, 0, 0.2, a1, a0, true);
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 1, curveSegments: 10 }), M.leather);
  shell.rotation.x = -Math.PI / 2; shell.position.y = 0.4; g.add(shell); // the shell's back ends up at -z
  g.position.set(x, y, z); g.rotation.y = faceZ > 0 ? 0 : Math.PI;
  return g;
}

function bed(M, x0, x1, zc, w, y, { base = S.lowSoleY, pillows = [0], headAt = 'x1' } = {}) {
  const len = x1 - x0, xc = (x0 + x1) / 2, hd = headAt === 'x1' ? 1 : -1, g = group();
  g.add(rbox(len, y - base, w + 0.06, 0.03, M.oak, xc, (y + base) / 2, zc));
  g.add(box(len - 0.06, 0.06, w - 0.02, M.strip, xc, base + 0.03, zc));
  g.add(rbox(len - 0.04, 0.15, w, 0.05, M.linen, xc, y + 0.075, zc, 2)); // mattress
  const dl = len - 0.5;
  g.add(rbox(dl, 0.05, w + 0.04, 0.025, M.linen, xc - hd * 0.23, y + 0.165, zc)); // duvet
  g.add(rbox(0.42, 0.055, w + 0.06, 0.025, M.throw, xc - hd * (len / 2 - 0.35), y + 0.18, zc)); // throw at the foot
  const pw = Math.min(0.62, w / pillows.length - 0.06);
  for (const k of pillows) {
    const p = rbox(0.32, 0.13, pw, 0.06, M.linen, xc + hd * (len / 2 - 0.2), y + 0.21, zc + k, 2);
    p.rotation.z = -hd * 0.25; g.add(p);
  }
  return g;
}

// Toilet and washbasin for a head, as simple rounded china shapes.
function head(M, x, y, z, sideZ) {
  const g = group();
  g.add(rbox(0.36, 0.3, 0.42, 0.1, M.china, x, y + 0.15, z, 2));
  g.add(rbox(0.38, 0.04, 0.44, 0.08, M.china, x, y + 0.32, z, 2));
  g.add(rbox(0.36, 0.3, 0.12, 0.04, M.china, x, y + 0.46, z + sideZ * 0.2, 1));
  return g;
}

export function buildInterior() {
  const out = [];
  const lo = S.lowSoleY, hi = S.soleY;

  // Floors: raised saloon, cabins and galley one step down, with lift-up hatches over the bilge.
  {
    const floor = mat(0xffe9cf, { rough: 0.42, side: THREE.DoubleSide }); floor.map = soleTex(); floor.userData.tile = 1.2;
    const M = { strip: mat(0x2a1c12, { rough: 0.9 }), chrome: mat(0xe2e5e8, { metal: 1, rough: 0.12 }) };
    out.push(part(bake(group(sole(6.25, 8.75, lo, floor), sole(8.75, 12.4, hi, floor), sole(12.4, 15.3, lo + 0.05, floor), sole(2.3, 6.25, S.aftSoleY, floor),
      hatch(9.45, 0.05, hi, 0.62, 0.62, M), hatch(10.25, 0.05, hi, 0.62, 0.62, M), hatch(11.95, 0.05, hi, 0.55, 0.62, M),
      hatch(7.75, 0.12, lo, 0.6, 0.55, M), hatch(13.4, 0.0, lo + 0.05, 0.5, 0.4, M),
      // the step up into the saloon, with a rounded oak nosing
      rbox(0.06, 0.18, 2.0, 0.015, floor, 8.76, lo + 0.085, 0.15))),
    { id: 'pisos', name: 'Pisos', layer: 'interior', src: 'fotos',
      info: 'Piso de tablas con filetes claros (fotos). El salón está un escalón más arriba; debajo de su piso van el motor, el generador y los estanques.' }));
  }

  // Bulkheads.
  {
    const M = kit();
    out.push(part(bake(group(
      // a door must stay under the top of its bulkhead (the deck, here), or the opening does not get cut at all
      bulkhead(12.4, hi, [[0.38, 0.62, 1.5]], M.oak),
      bulkhead(15.3, lo + 0.05, [[0.0, 0.5, 1.4]], M.oak),
      bulkhead(6.25, lo, [[-0.78, 0.58, 1.5], [0.78, 0.58, 1.5], [0, 0.85, 1.2]], M.oak),
    )), { id: 'mamparos', name: 'Mamparos', layer: 'interior', src: 'estimado',
      info: 'Las paredes de madera que dividen el barco. Las puertas están donde se ven en las fotos: la de la cabina de proa al lado del televisor, y las de las cabinas de popa a cada lado de la escala.' }));
  }

  // Cabin doors, standing open: oak leaves with a chrome lever on each face (photos 6, 8, 9). The owner's door
  // swings into its cabin as in the photo; the aft ones swing out toward the galley and the chart table, because
  // here the aft cabins sit under the cockpit floor and a leaf opening inward would go through it.
  {
    const M = kit(), t = 0.032;
    // hinged at (x, zh), w wide and h tall from y0; a = the angle it stands at (0 = pointing forward, along +x)
    const leaf = (x, zh, y0, w, h, a) => {
      const g = group(box(w, h, t, M.oak, w / 2, h / 2, 0));
      for (const s of [-1, 1]) {
        g.add(at(cyl(0.026, 0.026, 0.012, M.chrome, 14), [w - 0.07, 0.98, s * (t / 2 + 0.006)], [Math.PI / 2, 0, 0]));
        g.add(box(0.13, 0.018, 0.018, M.chrome, w - 0.12, 0.98, s * (t / 2 + 0.022)));
      }
      g.position.set(x, y0, zh); g.rotation.y = a;
      return g;
    };
    const open = THREE.MathUtils.degToRad(5); // a little past square, toward the hull
    out.push(part(bake(group(
      leaf(12.43, 0.685, hi + 0.015, 0.6, 1.47, THREE.MathUtils.degToRad(30)), // open 60°: any wider and it would hit the toilet
      leaf(6.275, -1.065, lo + 0.015, 0.56, 1.47, open),
      leaf(6.275, 1.065, lo + 0.015, 0.56, 1.47, -open),
    )), { id: 'puertas', name: 'Puertas de las cabinas', layer: 'interior', src: 'fotos',
      info: 'Puertas de roble con manilla cromada, como en las fotos: la de la cabina del armador al lado de la tele, y una a cada lado de la escala para las cabinas de popa. Aquí están abiertas: tócalas para pasar.' }));
  }

  // ---- Owner's cabin forward ----
  {
    const M = kit(), fwd = [];
    fwd.push(bed(M, 13.05, 15.15, 0.0, 1.6, 0.25, { base: lo + 0.05, pillows: [-0.38, 0.38] }));
    fwd.push(rbox(0.05, 0.75, 1.75, 0.02, M.oak, 15.25, 0.7, 0)); // headboard panel
    fwd.push(rbox(0.07, 0.04, 1.75, 0.015, M.trim, 15.24, 1.08, 0));
    for (const s of [-1, 1]) {
      fwd.push(at(cyl(0.03, 0.045, 0.05, M.lamp, 12), [15.2, 0.92, s * 0.6], [0, 0, Math.PI / 2]));
      // side cabinets along the hull, doors facing the bed, a fiddled shelf on top
      const zc = s * (hz(14.1, 0.8) - 0.22);
      fwd.push(cabinet(M, 14.1, 0.8, zc, 1.9, 0.5, 0.35, { axis: 'z', side: -s, doors: 3, kick: 0 }));
      fwd.push(worktop(M, M.oak, 14.1, 1.07, zc + s * 0.02, 1.92, 0.38, [s > 0 ? 'z-' : 'z+']));
      // night tables by the pillows
      fwd.push(cabinet(M, 14.95, lo + 0.05 + 0.25, s * 1.02, 0.36, 0.5, 0.3, { axis: 'x', side: -1, doors: 1, rows: 2, kick: 0.04 }));
    }
    out.push(part(bake(group(...fwd), inHull), { id: 'cabina-proa', name: 'Cabina del armador (proa)', layer: 'interior', src: 'fotos',
      info: 'La cabina principal de Kiltro está adelante: cama isla de 2,10 × 1,60 m, muebles de madera clara a los costados y escotillas en el techo (foto del dormitorio). Tiene su propio baño.',
      label: [14.1, 1.1, 0] }));
  }
  {
    const M = kit();
    // outboard of the door, so the way in from the saloon stays clear
    const fhead = group(cabinet(M, 12.9, lo + 0.43, 1.45, 0.95, 0.8, 0.5, { axis: 'z', side: -1, doors: 2 }),
      worktop(M, M.corian, 12.9, lo + 0.85, 1.45, 0.97, 0.52, ['z+']),
      at(cyl(0.17, 0.13, 0.05, M.china, 20), [12.9, lo + 0.895, 1.4]),
      at(cyl(0.012, 0.012, 0.16, M.chrome, 8), [12.9, lo + 0.95, 1.63]),
      head(M, 12.75, lo + 0.05, 0.8, 1));
    out.push(part(bake(fhead, inHull), { id: 'bano-proa', name: 'Baño de la cabina de proa', layer: 'interior', src: 'estimado',
      info: 'Baño privado de la cabina de proa, con ducha. Lado y tamaño estimados: no está en las fotos.' }));
  }

  // Forepeak.
  {
    const M = kit();
    out.push(part(bake(group(rbox(0.8, 0.4, 0.9, 0.02, M.oak, 15.75, lo + 0.45, 0), rbox(0.75, 0.08, 0.85, 0.03, M.linen, 15.75, lo + 0.69, 0, 2))),
      { id: 'pique', name: 'Pique de proa', layer: 'interior', src: 'fábrica',
        info: 'Espacio en la punta del barco que se usa como cabina de tripulación o pañol de velas, con entrada por la escotilla de cubierta. Debajo van las baterías del molinete y del bow thruster.' }));
  }

  // ---- Saloon ----
  {
    const M = kit(), sal = [];
    const seatY = hi + 0.42;
    // port sofa: four seats of cream leather, two scatter cushions at the aft end (photos)
    const pz = -(hz(10.9, seatY) - 0.38);
    sal.push(sofa(M, 9.7, 12.2, pz, hi, -1, { seats: 4 }));
    for (const [x, r] of [[9.92, 0.3], [10.3, -0.2]]) {
      const c = rbox(0.38, 0.36, 0.12, 0.06, M.linen, x, hi + 0.66, pz + 0.12, 2); c.rotation.set(-0.35, r, 0); sal.push(c);
    }
    // starboard U-dinette: long settee, a return across the forward end, folding table with two inlays, two tub chairs
    const sz = hz(10.8, seatY) - 0.38;
    sal.push(sofa(M, 9.7, 12.0, sz, hi, 1, { seats: 3 }));
    sal.push(rbox(0.6, 0.3, 1.1, 0.02, M.oak, 11.75, hi + 0.2, sz - 0.65));
    sal.push(rbox(0.56, 0.13, 1.06, 0.05, M.leather, 11.73, hi + 0.41, sz - 0.65, 2));
    { const b = rbox(0.15, 0.42, 1.04, 0.06, M.leather, 11.98, hi + 0.69, sz - 0.65, 2); b.rotation.z = -0.14; sal.push(b); }
    const tz = sz - 0.95;
    sal.push(rbox(1.3, 0.045, 0.85, 0.02, M.oak, 10.75, hi + 0.74, tz));
    for (const dx of [-0.31, 0.31]) sal.push(box(0.54, 0.004, 0.64, M.inlay, 10.75 + dx, hi + 0.7635, tz));
    sal.push(cabinet(M, 10.75, hi + 0.36, tz, 0.9, 0.7, 0.3, { axis: 'z', side: -1, doors: 2, rows: 3, kick: 0.04 }));
    for (const cx of [10.35, 11.15]) sal.push(tubChair(M, cx, hi, tz - 0.78, 1));
    // TV on the forward bulkhead, port side
    sal.push(rbox(0.04, 0.42, 0.72, 0.008, M.black, 12.36, hi + 1.35, -0.6));
    sal.push(box(0.004, 0.38, 0.68, mat(0x0b1016, { rough: 0.05, metal: 0.3 }), 12.338, hi + 1.35, -0.6));
    out.push(part(bake(group(...sal), inHull), { id: 'salon', name: 'Salón', layer: 'interior', src: 'fotos',
      info: 'Salón elevado con ventanas alrededor: sofá largo de cuero crema a babor, y a estribor una U con la mesa plegable de madera y dos sillones giratorios. La tele va en el mamparo de proa. Todo esto sale de las fotos.',
      label: [10.9, 1.4, 0] }));
  }

  // ---- Galley (port) ----
  {
    const M = kit(), gal = [];
    const gz = -(hz(7.7, lo + 0.9) - 0.32), top = lo + 0.9;
    // along the hull: cupboards and drawers, the oven under the hob
    gal.push(cabinet(M, 7.765, lo + 0.44, gz, 0.77, 0.88, 0.6, { axis: 'z', side: 1, doors: 2 }));
    gal.push(cabinet(M, 6.72, lo + 0.44, gz, 0.24, 0.88, 0.6, { axis: 'z', side: 1, doors: 1 }));
    gal.push(box(0.52, 0.88, 0.58, M.oak, 7.1, lo + 0.44, gz - 0.01)); // oven housing
    gal.push(box(0.6, 0.88, 0.58, M.oak, 8.45, lo + 0.44, gz - 0.01)); // corner under the worktop
    gal.push(worktop(M, M.corian, 7.65, top, gz, 2.12, 0.62, ['z+']));
    // peninsula with the double sink, facing the saloon
    gal.push(cabinet(M, 8.45, lo + 0.44, gz + 0.86, 0.6, 0.88, 1.12, { axis: 'x', side: -1, doors: 2 }));
    gal.push(worktop(M, M.corian, 8.45, top, gz + 0.86, 0.62, 1.16, ['x-']));
    // double sink: steel rim, two recessed bowls, mixer tap
    gal.push(rbox(0.42, 0.006, 0.72, 0.02, M.steel, 8.42, top + 0.022, gz + 0.86));
    for (const dz of [-0.17, 0.17]) {
      gal.push(rbox(0.36, 0.004, 0.31, 0.03, M.basin, 8.42, top + 0.026, gz + 0.86 + dz));
      gal.push(at(cyl(0.022, 0.022, 0.002, M.black, 12), [8.42, top + 0.029, gz + 0.86 + dz]));
    }
    gal.push(at(cyl(0.02, 0.024, 0.24, M.chrome, 12), [8.67, top + 0.14, gz + 0.86]));
    gal.push(at(new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.011, 6, 12, Math.PI), M.chrome), [8.59, top + 0.26, gz + 0.86]));
    gal.push(box(0.03, 0.18, 0.6, mat(0x333333, { opacity: 0.6, rough: 0.1 }), 8.76, top + 0.12, gz + 0.86)); // splash guard
    // gimballed hob with three burners and pot holders; oven door below
    const hx = 7.1;
    gal.push(rbox(0.52, 0.02, 0.46, 0.02, M.black, hx, top + 0.03, gz + 0.02));
    for (const [dx, dz] of [[-0.12, -0.08], [0.12, -0.08], [0, 0.1]]) {
      gal.push(at(new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.007, 4, 18), M.steel), [hx + dx, top + 0.045, gz + 0.02 + dz], [Math.PI / 2, 0, 0]));
    }
    for (const dz of [-0.2, 0.22]) {
      const r = cyl(0.007, 0.007, 0.5, M.chrome, 6); r.rotation.z = Math.PI / 2; r.position.set(hx, top + 0.085, gz + 0.02 + dz); gal.push(r);
    }
    gal.push(rbox(0.5, 0.46, 0.02, 0.01, M.black, hx, lo + 0.45, gz + 0.305));
    gal.push(box(0.34, 0.2, 0.004, mat(0x30363c, { rough: 0.05, metal: 0.4 }), hx, lo + 0.43, gz + 0.316));
    { const r = cyl(0.008, 0.008, 0.4, M.chrome, 6); r.rotation.z = Math.PI / 2; r.position.set(hx, lo + 0.64, gz + 0.335); gal.push(r); }
    for (const dx of [-0.15, -0.05, 0.05, 0.15]) {
      const k = cyl(0.015, 0.015, 0.02, M.steel, 10); k.rotation.x = Math.PI / 2; k.position.set(hx + dx, lo + 0.76, gz + 0.32); gal.push(k);
    }
    // top-loading fridge lids in the worktop
    for (const dx of [0, 0.45]) {
      gal.push(rbox(0.38, 0.006, 0.4, 0.04, M.corian, 7.75 + dx, top + 0.022, gz - 0.02));
      gal.push(box(0.1, 0.004, 0.02, M.chrome, 7.75 + dx, top + 0.027, gz + 0.17));
    }
    // lockers above, along the hull
    gal.push(cabinet(M, 7.65, lo + 1.38, gz - 0.12, 1.9, 0.32, 0.32, { axis: 'z', side: 1, doors: 4, kick: 0 }));
    out.push(part(bake(group(...gal), inHull), { id: 'cocina', name: 'Cocina', layer: 'interior', src: 'fotos',
      info: 'Cocina en U a babor, al lado de la escala: horno y cocinilla de 3 platos con cardán, y una península con lavaplatos doble que mira al salón, con un vidrio contra salpicaduras (fotos). El que cocina queda un escalón más abajo.',
      label: [7.7, 1.3, -1.2] }));
  }

  // ---- Nav station (starboard) ----
  {
    const M = kit(), nav = [];
    const nz = hz(7.6, lo + 0.75) - 0.35;
    nav.push(cabinet(M, 7.9, lo + 0.37, nz + 0.05, 0.9, 0.74, 0.5, { axis: 'z', side: -1, doors: 2, rows: 2 }));
    nav.push(worktop(M, M.oak, 7.9, lo + 0.78, nz, 0.92, 0.62, ['z-', 'x+']));
    nav.push(box(0.88, 0.003, 0.004, M.strip, 7.9, lo + 0.802, nz - 0.18)); // chart-table lid hinge line
    // instrument panel on the forward end: breakers, chart plotter, VHF (one small atlas texture)
    nav.push(rbox(0.04, 0.6, 0.72, 0.01, M.oak, 8.4, lo + 1.12, nz));
    const inst = mat(0xffffff, { rough: 0.35 }); inst.map = instrumentsTex();
    const face = (key, w, h, y, z) => {
      const [u0, v0, u1, v1] = ATLAS[key], pg = new THREE.PlaneGeometry(w, h), uv = pg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? 1 - v0 : 1 - v1);
      const m = new THREE.Mesh(pg, inst); m.rotation.y = -Math.PI / 2; m.position.set(8.377, y, z); return m;
    };
    nav.push(face('panel', 0.3, 0.3, lo + 1.1, nz + 0.17), face('plotter', 0.3, 0.19, lo + 1.27, nz - 0.18), face('vhf', 0.2, 0.08, lo + 1.03, nz - 0.18));
    // seat with a leather cushion; the washing machine is under it (reviews)
    nav.push(rbox(0.56, 0.4, 0.52, 0.02, M.oak, 7.2, lo + 0.2, nz - 0.25));
    nav.push(rbox(0.56, 0.1, 0.52, 0.04, M.leather, 7.2, lo + 0.45, nz - 0.25, 2));
    out.push(part(bake(group(...nav), inHull), { id: 'navegacion', name: 'Mesa de navegación', layer: 'interior', src: 'fábrica',
      info: 'A estribor, frente a la cocina: la mesa de cartas, el tablero eléctrico con todos los interruptores, la radio y los instrumentos. Según las reseñas, la lavadora va bajo el asiento.',
      label: [7.9, 1.4, 1.3] }));
  }

  // ---- Companionway steps ----
  {
    const M = kit(), steps = [];
    const top = [6.4, 0.86], bot = [7.35, lo + 0.18], ang = Math.atan2(bot[1] - top[1], bot[0] - top[0]);
    for (let k = 0; k < 6; k++) {
      const f = k / 6, x = lerp(top[0], bot[0], f), y = lerp(top[1], bot[1], f);
      steps.push(rbox(0.25, 0.04, 0.72, 0.012, M.oak, x, y, 0));
      for (const dx of [0.03, 0.085]) steps.push(box(0.035, 0.003, 0.6, M.strip, x + dx, y + 0.021, 0)); // non-skid strips
    }
    const len = Math.hypot(bot[0] - top[0], bot[1] - top[1]) + 0.35, mid = [(top[0] + bot[0]) / 2, (top[1] + bot[1]) / 2];
    for (const s of [-1, 1]) {
      const st = box(len, 0.2, 0.03, M.oak, mid[0] + 0.05, mid[1] - 0.06, s * 0.375); st.rotation.z = ang; steps.push(st);
      // stainless handrails along the slope, on short standoffs
      const r = cyl(0.016, 0.016, len, M.chrome, 10); r.rotation.z = ang - Math.PI / 2; r.position.set(mid[0], mid[1] + 0.78, s * 0.44); steps.push(r);
      for (const f of [0.15, 0.85]) {
        const sx = lerp(top[0], bot[0], f), sy = lerp(top[1], bot[1], f);
        steps.push(at(cyl(0.01, 0.01, 0.78, M.chrome, 6), [sx, sy + 0.39, s * 0.44]));
      }
    }
    out.push(part(bake(group(...steps)), { id: 'escala', name: 'Escala de entrada', layer: 'interior', src: 'fotos',
      info: 'La escala de madera que baja del cockpit (5–6 escalones con antideslizante). Debajo está la sala de máquinas: se levanta para llegar al motor.' }));
  }

  // ---- Aft cabins (twin singles each side) with their heads ----
  {
    const M = kit(), aft = [];
    const la = S.aftSoleY;
    for (const s of [-1, 1]) {
      const y = la + 0.42;
      const zOut = s * (hz(3.6, y) - 0.45), zIn = s * (hz(3.6, y) - 1.3);
      aft.push(bed(M, 2.45, 4.5, zOut, 0.78, y, { base: la, headAt: 'x0' }));
      aft.push(bed(M, 2.45, 4.5, zIn, 0.78, y, { base: la, headAt: 'x0' }));
      // hanging locker and the head forward of the berths
      const lz = s * (hz(5.85, 0.6) - 0.4);
      aft.push(cabinet(M, 5.85, la + 0.6, lz, 0.6, 1.2, 0.6, { axis: 'x', side: -1, doors: 1, kick: 0.05 }));
      const vz = s * (hz(5.0, 0.4) - 0.45);
      aft.push(cabinet(M, 5.0, la + 0.4, vz, 0.9, 0.8, 0.75, { axis: 'z', side: -s, doors: 2 }));
      aft.push(worktop(M, M.corian, 5.0, la + 0.82, vz, 0.92, 0.77, []));
      aft.push(at(cyl(0.15, 0.12, 0.05, M.china, 18), [5.0, la + 0.865, vz - s * 0.05]));
      aft.push(head(M, 5.0, la, s * (hz(5.0, 0.4) - 1.05), -s));
    }
    out.push(part(bake(group(...aft), inHull), { id: 'cabinas-popa', name: 'Cabinas de popa', layer: 'interior', src: 'fotos',
      info: 'Dos cabinas iguales, una a cada lado de la escala, cada una con dos camas individuales que se pueden juntar. El techo es bajo sobre la cama de adentro porque arriba está el piso del cockpit; la ventanita da al cockpit (fotos). Cada una con su baño (estimado).',
      label: [3.6, 0.9, 1.6] }));
  }
  return out;
}
