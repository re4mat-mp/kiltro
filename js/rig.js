// Mast, boom, standing rigging, sails, and the deck gear (wheels, winches, lifelines, bimini, sprayhood).
import * as THREE from 'three';
import { S, COLORS } from './specs.js';
import { L, halfBeam, sheerY, tOf, deckY, loft, line, lerp } from './geom.js';
import { part, mat, box, cyl, group } from './parts.js';

const steel = () => mat(COLORS.metal, { metal: 0.9, rough: 0.25 });
const wire = () => mat(0x9aa0a6, { metal: 0.8, rough: 0.35 });

export function rigGeometry() {
  const mx = S.mastX, dy = deckY(mx, 0);
  const top = S.mastAboveWL;
  const goose = dy + S.boomHeight;
  const head = goose + S.P;
  const forestayTop = dy + S.I;
  const tack = [S.forestayX, deckY(S.forestayX, 0) + 0.25, 0];
  return { mx, dy, top, goose, head, forestayTop, tack };
}

export function buildRig() {
  const R = rigGeometry();
  const out = [];
  const white = mat(COLORS.mast, { rough: 0.35, metal: 0.2 });

  // Mast: keel-stepped, so it goes through the deck down to the bottom of the boat.
  const mastLen = R.top + 0.55;
  const mg = new THREE.CylinderGeometry(0.15, 0.15, mastLen, 20); mg.scale(1, 1, 0.62);
  const mast = new THREE.Mesh(mg, white); mast.position.set(R.mx, R.top - mastLen / 2, 0);
  const slot = box(0.02, R.head - R.goose, 0.04, mat(0x333333), R.mx - 0.15, (R.head + R.goose) / 2, 0);
  const spreaders = [];
  const sp = [[0.36, 1.45], [0.58, 1.12], [0.79, 0.78]];
  for (const [f, len] of sp) {
    const y = R.dy + f * (R.top - R.dy);
    for (const s of [-1, 1]) spreaders.push(line([R.mx, y, 0], [R.mx - len * 0.34, y + 0.05, s * len], 0.035, white));
  }
  const radar = cyl(0.3, 0.3, 0.24, mat(0xf0f0f0, { rough: 0.4 }), 24); radar.position.set(R.mx + 0.38, R.dy + 6.6, 0);
  const radarArm = box(0.3, 0.04, 0.12, white, R.mx + 0.2, R.dy + 6.47, 0);
  const lightTop = cyl(0.05, 0.05, 0.25, mat(0x222222)); lightTop.position.set(R.mx, R.top + 0.13, 0);
  out.push(part(group(mast, slot, ...spreaders, radar, radarArm, lightTop), { id: 'mastil', name: 'Mástil', layer: 'aparejo', src: 'fábrica',
    info: 'Mástil Sparcraft de aluminio, apoyado en la quilla (atraviesa la cubierta y llega hasta abajo). Mide 24,2 m sobre el agua, con tres pisos de crucetas inclinadas hacia atrás. La mayor se enrolla adentro del mástil, por la ranura de atrás. A media altura va el domo del radar, como en las fotos.',
    label: [R.mx, R.top - 2, 0] }));

  // Boom with a rigid vang.
  const boomGeo = new THREE.BoxGeometry(S.E + 0.3, 0.32, 0.2);
  const boom = new THREE.Mesh(boomGeo, white); boom.position.set(-(S.E + 0.3) / 2, 0, 0);
  const boomPivot = new THREE.Group(); boomPivot.position.set(R.mx - 0.16, R.goose, 0); boomPivot.add(boom);
  const vang = line([R.mx - 0.15, R.dy + 0.5, 0], [R.mx - 1.9, R.goose - 0.12, 0], 0.035, steel());
  out.push(part(group(boomPivot, vang), { id: 'botavara', name: 'Botavara', layer: 'aparejo', src: 'fábrica',
    info: 'La botavara (6,40 m) sostiene la parte de abajo de la mayor. La escota de la mayor se caza delante de la entrada de la cabina, así el cockpit queda libre.', label: [R.mx - 3.5, R.goose + 0.5, 0], boom: boomPivot }));

  // Standing rigging.
  const W = wire();
  const stays = [];
  stays.push(line(R.tack, [R.mx + 0.12, R.forestayTop, 0], 0.012, W)); // forestay
  const tr = [0.3, sheerY(0) + 0.1, 0];
  const split = [1.6, 4.2, 0];
  stays.push(line([R.mx - 0.12, R.top - 0.1, 0], split, 0.011, W));
  for (const s of [-1, 1]) {
    stays.push(line(split, [tr[0], tr[1], s * halfBeam(0) * 0.85], 0.01, W));
    const cp = [R.mx - 0.35, deckY(R.mx, halfBeam(tOf(R.mx))) + 0.05, s * (halfBeam(tOf(R.mx - 0.35)) - 0.28)];
    // caps through the spreader tips, and lowers
    let prev = cp;
    for (const [f, len] of sp) { const y = R.dy + f * (R.top - R.dy); const tip = [R.mx - len * 0.34, y + 0.05, s * len]; stays.push(line(prev, tip, 0.011, W)); prev = tip; }
    stays.push(line(prev, [R.mx, R.top - 0.6, 0], 0.011, W));
    stays.push(line(cp, [R.mx, R.dy + 0.36 * (R.top - R.dy), s * 0.08], 0.01, W));
    stays.push(line([R.mx + 0.9, deckY(R.mx + 0.9, 0) + 0.02, s * (halfBeam(tOf(R.mx + 0.9)) - 0.75)], [R.mx, R.dy + 0.36 * (R.top - R.dy), s * 0.06], 0.009, W));
  }
  out.push(part(group(...stays), { id: 'jarcia', name: 'Jarcia firme (cables)', layer: 'aparejo', src: 'fábrica',
    info: 'Los cables de acero que sostienen el mástil: el estay de proa, el backstay que se abre en dos hacia la popa, y los obenques a los costados que pasan por las puntas de las crucetas.',
    label: [R.mx + 3.2, 11, 0] }));

  // Furler at the bow.
  const furler = group(cyl(0.09, 0.09, 0.35, mat(0x222222)), cyl(0.05, 0.05, 0.25, steel()));
  furler.position.set(R.tack[0] - 0.05, R.tack[1] + 0.1, 0);
  out.push(part(furler, { id: 'enrollador', name: 'Enrollador del génova', layer: 'aparejo', src: 'fotos',
    info: 'El tambor que enrolla el génova alrededor del estay de proa. En la foto de proa se ve con la vela enrollada.' }));
  return out;
}

// A sail surface: tack (bottom of the luff), head, clew; camber bulges to leeward (side -1 = port).
function sailSurface(tack, head, clew, camber, side, segU = 14, segV = 20) {
  const A = new THREE.Vector3(...tack), H = new THREE.Vector3(...head), C = new THREE.Vector3(...clew);
  const rows = [];
  for (let i = 0; i <= segV; i++) {
    const v = i / segV;
    const lv = A.clone().lerp(H, v), rv = C.clone().lerp(H, v);
    const chord = rv.clone().sub(lv);
    const n = new THREE.Vector3(-chord.z, 0, chord.x).normalize();
    if (n.z * side < 0) n.negate();
    const row = [];
    for (let j = 0; j <= segU; j++) {
      const u = j / segU;
      const bulge = camber * chord.length() * Math.sin(Math.PI * Math.pow(u, 0.8)) * (1 - 0.5 * v);
      row.push(lv.clone().lerp(rv, u).addScaledVector(n, bulge));
    }
    rows.push(row);
  }
  return loft(rows);
}

export function buildSails() {
  const R = rigGeometry();
  const sail = mat(COLORS.sail, { rough: 0.85, side: THREE.DoubleSide });
  const ang = -0.22; // boom eased to port: starboard tack
  const clewMain = [R.mx - 0.16 - S.E * Math.cos(ang), R.goose - 0.05, S.E * Math.sin(ang)];
  const main = new THREE.Mesh(sailSurface([R.mx - 0.17, R.goose + 0.1, 0], [R.mx - 0.15, R.head, 0], clewMain, 0.08, -1), sail);
  const genoaTack = [R.tack[0] - 0.05, R.tack[1] + 0.35, 0];
  const genoaHead = [lerp(R.tack[0], R.mx + 0.12, 0.93), lerp(R.tack[1], R.forestayTop, 0.93), 0];
  const genoa = new THREE.Mesh(sailSurface(genoaTack, genoaHead, [R.mx - 2.3, deckY(R.mx - 2.3, 0) + 0.9, -1.95], 0.1, -1), sail);
  const hoisted = part(group(main, genoa), { id: 'velas', name: 'Velas', layer: 'velas', src: 'fábrica',
    info: 'Mayor de 58 m² (se enrolla dentro del mástil) y génova de 88 m² (se enrolla en el estay de proa). Acá están dibujadas navegando con viento de estribor. Hay además un gennaker de 202 m² para viento de popa, que no está dibujado.',
    label: [R.mx - 2.5, 9, -1.2] });
  // Furled genoa along the forestay (how the boat sits in the marina).
  const fA = new THREE.Vector3(...genoaTack), fB = new THREE.Vector3(...genoaHead);
  const fg = new THREE.CylinderGeometry(0.05, 0.13, fA.distanceTo(fB), 10);
  const furled = new THREE.Mesh(fg, mat(0xe9e2cf, { rough: 0.9 }));
  furled.position.copy(fA).add(fB).multiplyScalar(0.5);
  furled.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fB.clone().sub(fA).normalize());
  const furledPart = part(furled, { id: 'velas-enrolladas', name: 'Génova enrollado', layer: 'velas', src: 'fotos',
    info: 'Así está el génova en el puerto: enrollado alrededor del estay de proa, con la franja de protección UV hacia afuera (foto de proa). La mayor queda escondida adentro del mástil.' });
  furledPart.userData.furled = true; hoisted.userData.hoisted = true;
  return { hoisted, furled: furledPart, boomAngle: ang };
}

// ---- Deck gear ----
export function buildDeckGear() {
  const out = [];
  const st = steel();
  const floorY = 0.88;

  // Twin wheels and binnacles.
  const helm = [];
  for (const s of [-1, 1]) {
    const z = s * 0.92, x = 2.55, cy = floorY + 0.72;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 8, 48), mat(0x8f8a80, { rough: 0.5 }));
    rim.rotation.y = Math.PI / 2; rim.position.set(x, cy, z);
    helm.push(rim);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; helm.push(line([x, cy, z], [x, cy + 0.55 * Math.sin(a), z + 0.55 * Math.cos(a)], 0.012, st)); }
    const ped = box(0.32, 0.75, 0.34, mat(0xf4f4f2, { rough: 0.4 }), x + 0.28, floorY + 0.37, z); helm.push(ped);
    const pod = box(0.36, 0.06, 0.5, mat(0x222428, { rough: 0.3 }), x + 0.25, floorY + 0.8, z); pod.rotation.z = 0.5; helm.push(pod);
  }
  out.push(part(group(...helm), { id: 'ruedas', name: 'Ruedas de timón', layer: 'cubierta', src: 'fotos',
    info: 'Dos ruedas, una por lado, cada una con su consola de instrumentos Raymarine (velocidad, profundidad, viento, piloto automático) y los mandos del motor y del bow thruster.', label: [2.5, 2.4, 0.92] }));

  // Winches: primaries on the coamings, halyard winches by the companionway.
  const winches = [];
  const winch = (x, y, z, r = 0.11) => { const w = group(cyl(r, r * 0.9, 0.2, st, 20), cyl(r * 0.5, r * 0.5, 0.06, st)); w.children[1].position.y = 0.13; w.position.set(x, y + 0.1, z); winches.push(w); };
  for (const s of [-1, 1]) { winch(5.2, deckY(5.2, 1.75) + 0.02, s * 1.78, 0.13); winch(3.1, deckY(3.1, 1.75) + 0.02, s * 1.78, 0.12); winch(6.75, 1.95, s * 1.25, 0.09); }
  out.push(part(group(...winches), { id: 'winches', name: 'Winches', layer: 'cubierta', src: 'fotos',
    info: 'Los tambores para cazar las escotas y drizas. Los grandes están al lado de las bancas del cockpit, y los de las drizas junto a la entrada, con sus mordazas.' }));

  // Stanchions, lifelines, pulpit and pushpit.
  const rails = [];
  const hb = (x) => halfBeam(tOf(x));
  for (const s of [-1, 1]) {
    const xs = [1.0, 3.0, 5.0, 7.1, 9.2, 11.3, 13.4, 15.2];
    const tops = [], mids = [];
    for (const x of xs) {
      const z = s * (hb(x) - 0.07), y = sheerY(tOf(x)) + 0.02;
      rails.push(line([x, y, z], [x, y + 0.64, z], 0.014, st));
      tops.push(new THREE.Vector3(x, y + 0.64, z)); mids.push(new THREE.Vector3(x, y + 0.34, z));
    }
    for (const arr of [tops, mids]) rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arr), 60, 0.005, 4), wire()));
    // pulpit halves (split at the bow, photo)
    const p = [[15.2, s * (hb(15.2) - 0.07)], [16.4, s * (hb(16.4) - 0.07)], [16.9, s * 0.25]].map(([x, z]) => new THREE.Vector3(x, sheerY(tOf(x)) + 0.68, z));
    rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 30, 0.014, 6), st));
    rails.push(line([16.9, sheerY(tOf(16.9)), s * 0.25], [16.9, sheerY(tOf(16.9)) + 0.68, s * 0.25], 0.014, st));
    // pushpit
    const q = [[1.0, s * (hb(1.0) - 0.07)], [0.15, s * (hb(0.15) - 0.1)], [0.12, s * 0.55]].map(([x, z]) => new THREE.Vector3(x, sheerY(0) + 0.66, z));
    rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 30, 0.014, 6), st));
    rails.push(line([0.12, sheerY(0), s * 0.55], [0.12, sheerY(0) + 0.66, s * 0.55], 0.014, st));
  }
  out.push(part(group(...rails), { id: 'barandas', name: 'Candeleros y guardamancebos', layer: 'cubierta', src: 'fotos',
    info: 'Los postes de acero (candeleros) con dos cables alrededor de la cubierta, el púlpito partido en la proa y el balcón de popa.' }));

  // Windlass and anchor at the bow.
  const wx = 16.25;
  const windlass = group(cyl(0.1, 0.12, 0.18, st, 20), cyl(0.13, 0.13, 0.03, st, 20));
  windlass.children[1].position.y = -0.07;
  windlass.position.set(wx, deckY(wx, 0.12) + 0.1, 0.12);
  const anchor = group(box(0.5, 0.06, 0.22, st, 0, 0, 0), box(0.06, 0.25, 0.06, st, 0.22, -0.1, 0));
  anchor.position.set(L + 0.1, sheerY(1) + 0.05, 0);
  out.push(part(group(windlass, anchor), { id: 'molinete', name: 'Molinete y ancla', layer: 'cubierta', src: 'fotos',
    info: 'El molinete eléctrico (24 V) sube y baja la cadena del ancla. La cadena baja al pañol de proa. Se ve en la foto de la proa.', label: [wx, 2.4, 0.1] }));

  // Bimini and sprayhood (taupe canvas, from the photos).
  const canvas = mat(0x7b7166, { rough: 0.95, side: THREE.DoubleSide });
  const clear = mat(0xbfd3dc, { rough: 0.05, opacity: 0.35, side: THREE.DoubleSide });
  const bimRows = [];
  for (let i = 0; i <= 12; i++) {
    const x = lerp(2.05, 5.85, i / 12), row = [];
    for (let k = 0; k <= 16; k++) { const z = lerp(-1.95, 1.95, k / 16); row.push(new THREE.Vector3(x, 2.95 - 0.35 * (z / 1.95) ** 2 + 0.03 * Math.sin(i / 12 * Math.PI), z)); }
    bimRows.push(row);
  }
  const bimini = new THREE.Mesh(loft(bimRows), canvas);
  const frame = [];
  for (const x of [2.1, 3.9, 5.8]) {
    const pts = []; for (let k = 0; k <= 16; k++) { const z = lerp(-1.95, 1.95, k / 16); pts.push(new THREE.Vector3(x, 2.94 - 0.35 * (z / 1.95) ** 2, z)); }
    pts.unshift(new THREE.Vector3(x, deckY(x, 2.1), -2.15)); pts.push(new THREE.Vector3(x, deckY(x, 2.1), 2.15));
    frame.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 5), st));
  }
  const sprayRows = [];
  for (let i = 0; i <= 8; i++) {
    const s = i / 8, x = lerp(7.15, 5.95, s), w = lerp(1.45, 1.62, s), yt = lerp(2.12, 2.72, Math.sqrt(s)), yb = lerp(1.95, 1.5, s);
    const row = []; for (let k = 0; k <= 16; k++) { const z = lerp(-w, w, k / 16); row.push(new THREE.Vector3(x, yb + (yt - yb) * Math.sqrt(Math.max(0, 1 - (z / w) ** 2)), z)); }
    sprayRows.push(row);
  }
  const spray = new THREE.Mesh(loft(sprayRows, { matOf: (i, j) => (i <= 4 && j >= 3 && j <= 12) ? 1 : 0 }), [canvas, clear]);
  out.push(part(group(bimini, ...frame, spray), { id: 'lonas', name: 'Bimini y capota', layer: 'lonas', src: 'fotos',
    info: 'El techo de lona color topo sobre el cockpit (bimini) y la capota con ventanas transparentes que protege la entrada. Los dos están en las fotos de Kiltro.', label: [4, 3.3, 0] }));
  return out;
}
