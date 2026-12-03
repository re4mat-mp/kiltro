// The interior of Kiltro, read off the photos: owner's cabin forward with an island bed, saloon with a sofa to
// port and a U-dinette with two chairs to starboard, galley to port and nav station to starboard by the
// companionway, and two aft cabins with twin single berths on either side of the steps.
import * as THREE from 'three';
import { S, COLORS } from './specs.js';
import { L, halfBeam, sheerY, hullZAt, tOf, deckY, loft, lerp } from './geom.js';
import { part, mat, box, cyl, group } from './parts.js';

const hz = (x, y) => hullZAt(tOf(x), y);
const wood = () => mat(COLORS.wood, { rough: 0.55 });
const woodDark = () => mat(COLORS.woodDark, { rough: 0.6 });
const leather = () => mat(0xeee6d4, { rough: 0.7 });
const linen = () => mat(0xf3f1ea, { rough: 0.9 });

// Floor that follows the hull between x0 and x1 at height y.
function sole(x0, x1, y, material) {
  const rows = [];
  for (let i = 0; i <= 16; i++) {
    const x = lerp(x0, x1, i / 16), w = Math.max(0.05, hz(x, y) - 0.03);
    rows.push([new THREE.Vector3(x, y, -w), new THREE.Vector3(x, y, w)]);
  }
  return new THREE.Mesh(loft(rows, { flip: true }), material);
}

// Bulkhead across the boat at x, following the hull and the deck/coachroof, with door openings.
function bulkhead(x, y0, doors = [], material = wood()) {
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
  const g = new THREE.ShapeGeometry(shape, 6); g.rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat(COLORS.wood, { rough: 0.55, side: THREE.DoubleSide })); m.position.x = x;
  return m;
}

function bed(x0, x1, zc, w, y, opts = {}) {
  const len = x1 - x0, xc = (x0 + x1) / 2;
  const g = group(box(len, y - (opts.base ?? S.lowSoleY), w + 0.06, wood(), xc, (y + (opts.base ?? S.lowSoleY)) / 2, zc),
    box(len - 0.04, 0.16, w, linen(), xc, y + 0.08, zc));
  for (const k of opts.pillows || [0]) g.add(box(0.28, 0.12, Math.min(0.6, w / (opts.pillows ? opts.pillows.length : 1) - 0.08), linen(), x1 - 0.22, y + 0.22, zc + k));
  return g;
}

export function buildInterior() {
  const out = [];
  const lo = S.lowSoleY, hi = S.soleY;
  const floor = mat(COLORS.sole, { rough: 0.45, side: THREE.DoubleSide });

  // Floors: raised saloon, cabins and galley one step down.
  out.push(part(group(sole(6.25, 8.75, lo, floor), sole(8.75, 12.4, hi, floor), sole(12.4, 15.3, lo + 0.05, floor), sole(2.3, 6.25, S.aftSoleY, floor)),
    { id: 'pisos', name: 'Pisos', layer: 'interior', src: 'fotos',
      info: 'Piso de tablas con filetes claros (fotos). El salón está un escalón más arriba; debajo de su piso van el motor, el generador y los estanques.' }));

  // Bulkheads.
  out.push(part(group(
    bulkhead(12.4, hi, [[0.38, 0.62, 1.85]]),
    bulkhead(15.3, lo + 0.05, [[0.0, 0.5, 1.4]]),
    bulkhead(6.25, lo, [[-0.78, 0.58, 1.6], [0.78, 0.58, 1.6], [0, 0.85, 1.2]]),
  ), { id: 'mamparos', name: 'Mamparos', layer: 'interior', src: 'estimado',
    info: 'Las paredes de madera que dividen el barco. Las puertas están donde se ven en las fotos: la de la cabina de proa al lado del televisor, y las de las cabinas de popa a cada lado de la escala.' }));

  // ---- Owner's cabin forward ----
  const fwd = [];
  fwd.push(bed(13.05, 15.15, 0.0, 1.6, 0.25, { base: lo + 0.05, pillows: [-0.38, 0.38] }));
  fwd.push(box(0.03, 0.9, 1.7, wood(), 15.27, 0.75, 0)); // headboard panel
  for (const s of [-1, 1]) fwd.push(box(1.9, 0.5, 0.35, wood(), 14.1, 0.8, s * (hz(14.1, 0.8) - 0.22)));
  out.push(part(group(...fwd), { id: 'cabina-proa', name: 'Cabina del armador (proa)', layer: 'interior', src: 'fotos',
    info: 'La cabina principal de Kiltro está adelante: cama isla de 2,10 × 1,60 m, muebles de madera clara a los costados y escotillas en el techo (foto del dormitorio). Tiene su propio baño.',
    label: [14.1, 1.1, 0] }));
  const fhead = group(box(0.95, 0.85, 0.9, wood(), 12.9, lo + 0.48, 1.25),
    box(0.45, 0.4, 0.38, mat(0xffffff, { rough: 0.2 }), 12.75, lo + 0.25, 0.6));
  out.push(part(fhead, { id: 'bano-proa', name: 'Baño de la cabina de proa', layer: 'interior', src: 'estimado',
    info: 'Baño privado de la cabina de proa, con ducha. Lado y tamaño estimados: no está en las fotos.' }));

  // Forepeak.
  out.push(part(group(box(0.8, 0.4, 0.9, wood(), 15.75, lo + 0.45, 0), box(0.75, 0.08, 0.85, linen(), 15.75, lo + 0.69, 0)),
    { id: 'pique', name: 'Pique de proa', layer: 'interior', src: 'fábrica',
      info: 'Espacio en la punta del barco que se usa como cabina de tripulación o pañol de velas, con entrada por la escotilla de cubierta. Debajo van las baterías del molinete y del bow thruster.' }));

  // ---- Saloon ----
  const sal = [];
  const seatY = hi + 0.42;
  // port sofa (three seats, cream leather)
  const pz = -(hz(10.9, seatY) - 0.38);
  sal.push(box(2.5, 0.42, 0.62, wood(), 10.95, hi + 0.21, pz));
  sal.push(box(2.45, 0.12, 0.6, leather(), 10.95, seatY + 0.05, pz));
  sal.push(box(2.45, 0.45, 0.16, leather(), 10.95, seatY + 0.32, pz - 0.25));
  // starboard U-dinette with a folding table and two chairs (photos)
  const sz = hz(10.8, seatY) - 0.38;
  sal.push(box(2.3, 0.42, 0.62, wood(), 10.85, hi + 0.21, sz));
  sal.push(box(2.25, 0.12, 0.6, leather(), 10.85, seatY + 0.05, sz));
  sal.push(box(2.25, 0.45, 0.16, leather(), 10.85, seatY + 0.32, sz + 0.25));
  sal.push(box(0.6, 0.42, 1.1, wood(), 11.75, hi + 0.21, sz - 0.65));
  sal.push(box(0.58, 0.12, 1.05, leather(), 11.75, seatY + 0.05, sz - 0.65));
  const tz = sz - 0.95;
  sal.push(box(1.3, 0.05, 0.85, mat(0xc79a62, { rough: 0.5 }), 10.75, hi + 0.74, tz));
  sal.push(box(0.9, 0.7, 0.3, wood(), 10.75, hi + 0.36, tz));
  for (const cx of [10.35, 11.15]) {
    const ch = group(cyl(0.25, 0.25, 0.1, leather(), 20), box(0.08, 0.4, 0.5, leather(), -0.2, 0.22, 0), cyl(0.05, 0.12, 0.35, wood()));
    ch.children[2].position.y = -0.22;
    ch.position.set(cx, hi + 0.45, tz - 0.75); sal.push(ch);
  }
  // TV on the forward bulkhead, port side
  sal.push(box(0.04, 0.42, 0.72, mat(0x111111, { rough: 0.2 }), 12.37, hi + 1.35, -0.6));
  // mast post going through the saloon
  out.push(part(group(...sal), { id: 'salon', name: 'Salón', layer: 'interior', src: 'fotos',
    info: 'Salón elevado con ventanas alrededor: sofá largo de cuero crema a babor, y a estribor una U con la mesa plegable de madera y dos sillones giratorios. La tele va en el mamparo de proa. Todo esto sale de las fotos.',
    label: [10.9, 1.4, 0] }));

  // ---- Galley (port) ----
  const gal = [];
  const counter = mat(0xf1efe8, { rough: 0.3 });
  const gz = -(hz(7.7, lo + 0.9) - 0.32);
  gal.push(box(2.1, 0.88, 0.6, wood(), 7.65, lo + 0.44, gz));
  gal.push(box(2.12, 0.04, 0.62, counter, 7.65, lo + 0.9, gz));
  gal.push(box(0.6, 0.88, 1.15, wood(), 8.45, lo + 0.44, gz + 0.85)); // peninsula with the double sink
  gal.push(box(0.62, 0.04, 1.17, counter, 8.45, lo + 0.9, gz + 0.85));
  gal.push(box(0.36, 0.05, 0.6, mat(0xb9bec4, { metal: 0.9, rough: 0.2 }), 8.45, lo + 0.9, gz + 0.85));
  gal.push(box(0.5, 0.5, 0.04, mat(0x222222, { rough: 0.3 }), 7.1, lo + 0.5, gz + 0.31)); // oven
  gal.push(box(0.03, 0.18, 0.6, mat(0x333333, { opacity: 0.6, rough: 0.1 }), 8.76, lo + 1.02, gz + 0.85)); // splash guard
  out.push(part(group(...gal), { id: 'cocina', name: 'Cocina', layer: 'interior', src: 'fotos',
    info: 'Cocina en U a babor, al lado de la escala: horno y cocinilla de 3 platos con cardán, y una península con lavaplatos doble que mira al salón, con un vidrio contra salpicaduras (fotos). El que cocina queda un escalón más abajo.',
    label: [7.7, 1.3, -1.2] }));

  // ---- Nav station (starboard) ----
  const nz = hz(7.6, lo + 0.75) - 0.35;
  const nav = group(box(0.9, 0.05, 0.6, mat(0xc79a62, { rough: 0.5 }), 7.9, lo + 0.78, nz),
    box(0.9, 0.75, 0.5, wood(), 7.9, lo + 0.37, nz + 0.05),
    box(0.03, 0.55, 0.7, mat(0x1d2024, { rough: 0.3 }), 8.4, lo + 1.2, nz),
    box(0.6, 0.45, 0.55, leather(), 7.2, lo + 0.23, nz - 0.25));
  out.push(part(nav, { id: 'navegacion', name: 'Mesa de navegación', layer: 'interior', src: 'fábrica',
    info: 'A estribor, frente a la cocina: la mesa de cartas, el tablero eléctrico con todos los interruptores, la radio y los instrumentos. Según las reseñas, la lavadora va bajo el asiento.',
    label: [7.9, 1.4, 1.3] }));

  // ---- Companionway steps ----
  const steps = [];
  for (let k = 0; k < 6; k++) { const f = k / 6; steps.push(box(0.22, 0.04, 0.72, wood(), lerp(6.4, 7.35, f), lerp(0.86, lo + 0.18, f), 0)); }
  steps.push(box(0.04, 1.3, 0.04, woodDark(), 6.9, 0.3, 0.38), box(0.04, 1.3, 0.04, woodDark(), 6.9, 0.3, -0.38));
  out.push(part(group(...steps), { id: 'escala', name: 'Escala de entrada', layer: 'interior', src: 'fotos',
    info: 'La escala de madera que baja del cockpit (5–6 escalones con antideslizante). Debajo está la sala de máquinas: se levanta para llegar al motor.' }));

  // ---- Aft cabins (twin singles each side) with their heads ----
  const aft = [];
  const la = S.aftSoleY;
  for (const s of [-1, 1]) {
    const y = la + 0.42;
    const zOut = s * (hz(3.6, y) - 0.45), zIn = s * (hz(3.6, y) - 1.3);
    aft.push(bed(2.45, 4.5, zOut, 0.78, y, { pillows: [0], base: la }));
    aft.push(bed(2.45, 4.5, zIn, 0.78, y, { pillows: [0], base: la }));
        // locker and the head forward of the berths
    aft.push(box(0.6, 1.2, 0.6, wood(), 5.85, la + 0.6, s * (hz(5.85, 0.6) - 0.4)));
    aft.push(box(0.9, 0.8, 0.75, wood(), 5.0, la + 0.4, s * (hz(5.0, 0.4) - 0.45)));
    aft.push(box(0.4, 0.38, 0.36, mat(0xffffff, { rough: 0.2 }), 5.0, la + 0.19, s * (hz(5.0, 0.4) - 1.05)));
  }
  out.push(part(group(...aft), { id: 'cabinas-popa', name: 'Cabinas de popa', layer: 'interior', src: 'fotos',
    info: 'Dos cabinas iguales, una a cada lado de la escala, cada una con dos camas individuales que se pueden juntar. El techo es bajo sobre la cama de adentro porque arriba está el piso del cockpit; la ventanita da al cockpit (fotos). Cada una con su baño (estimado).',
    label: [3.6, 0.9, 1.6] }));
  return out;
}
