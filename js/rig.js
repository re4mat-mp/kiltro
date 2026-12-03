// Mast, boom, standing rigging, sails, and the deck gear (wheels, winches, lifelines, bimini, sprayhood).
import * as THREE from 'three';
import { S, COLORS } from './specs.js';
import { L, halfBeam, sheerY, tOf, deckY, loft, line, lerp, smooth } from './geom.js';
import { part, mat, box, cyl, group, rbox, bake, texMat, shade } from './parts.js';
import { coachAt, coaming } from './hull.js';
import { helmTex, teakDeckTex, biminiTex, furledTex } from './textures.js';
import { winch, clutches, cleat, fender, lifebuoy } from './exterior.js';

const steel = () => mat(COLORS.metal, { metal: 0.9, rough: 0.25, shade: 1 });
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
  // The mast is a warm off-white anodised section (photos 3 and 5), not bright white.
  const white = mat(0xe4dfd3, { rough: 0.4, metal: 0.25 });
  const sweep = (len) => len * 0.42;
  const sparShape = (a, b, r0, r1, m) => { // tapered aerofoil bar: wide fore-aft, thin vertically
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), 8, 1);
    g.scale(1.7, 1, 0.55);
    const o = new THREE.Mesh(g, m); o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return o;
  };

  // Mast: keel-stepped, so it goes through the deck down to the bottom of the boat. Tapers a little towards the top.
  const mastLen = R.top + 0.55;
  const mg = new THREE.CylinderGeometry(0.1, 0.15, mastLen, 20); mg.scale(1, 1, 0.62);
  const mast = new THREE.Mesh(mg, white); mast.position.set(R.mx, R.top - mastLen / 2, 0);
  const dark = mat(0x2c2d2f, { rough: 0.5 });
  const slot = box(0.014, R.head - R.goose, 0.03, dark, R.mx - 0.135, (R.head + R.goose) / 2, 0);
  const spreaders = [];
  const sp = [[0.36, 1.45], [0.58, 1.12], [0.79, 0.78]];
  for (const [f, len] of sp) {
    const y = R.dy + f * (R.top - R.dy);
    for (const s of [-1, 1]) spreaders.push(sparShape([R.mx, y, 0], [R.mx - sweep(len), y + 0.05, s * len], 0.05, 0.026, white));
  }
  // small fittings: the radar dome on a bracket, halyard exits, the masthead light
  const fit = [];
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8), mat(0xf2f1ec, { rough: 0.4 })); dome.scale.set(1, 0.7, 1); dome.position.set(R.mx + 0.3, R.dy + 6.75, 0);
  const radarArm = box(0.2, 0.025, 0.05, white, R.mx + 0.17, R.dy + 6.6, 0);
  for (const h of [2.4, 3.2, 4.0]) fit.push(box(0.05, 0.12, 0.05, dark, R.mx + 0.12, R.dy + h, h === 3.2 ? 0.07 : -0.07));
  fit.push(box(0.06, 0.08, 0.1, dark, R.mx - 0.12, R.dy + 1.6, 0)); // the aft exit of the reefing lines
  const lightTop = cyl(0.035, 0.035, 0.2, dark); lightTop.position.set(R.mx, R.top + 0.1, 0);
  out.push(part(bake(group(mast, slot, ...spreaders, dome, radarArm, ...fit, lightTop)), { id: 'mastil', name: 'Mástil', layer: 'aparejo', src: 'fábrica',
    info: 'Mástil Sparcraft de aluminio, apoyado en la quilla (atraviesa la cubierta y llega hasta abajo). Mide 24,2 m sobre el agua, con tres pisos de crucetas inclinadas hacia atrás. La mayor se enrolla adentro del mástil, por la ranura de atrás. A media altura va el domo del radar, como en las fotos.',
    label: [R.mx, R.top - 2, 0] }));

  // Boom: a rounded aluminium section with a taupe lazy bag on top and a rigid vang down to the mast foot (photo 5).
  const BL = S.E + 0.3;
  const bg = new THREE.CylinderGeometry(0.1, 0.1, BL, 16); bg.rotateZ(Math.PI / 2); bg.scale(1, 1.35, 1);
  const boom = new THREE.Mesh(bg, white); boom.position.set(-BL / 2, 0, 0);
  const bagG = new THREE.CylinderGeometry(0.19, 0.19, BL * 0.9, 16, 1, true, -Math.PI * 0.62, Math.PI * 1.24); bagG.rotateZ(Math.PI / 2); bagG.rotateX(Math.PI / 2); bagG.scale(1, 0.8, 1);
  const bag = new THREE.Mesh(bagG, mat(0x978e7d, { rough: 0.95, side: THREE.DoubleSide })); bag.position.set(-BL * 0.5, 0.17, 0);
  const goose = box(0.14, 0.14, 0.16, dark, 0.02, -0.02, 0);
  const boomPivot = new THREE.Group(); boomPivot.position.set(R.mx - 0.16, R.goose, 0); boomPivot.add(bake(group(boom, bag, goose)));
  const vFoot = [R.mx - 0.15, R.dy + 0.5, 0], vTop = [R.mx - 1.9, R.goose - 0.12, 0], vMid = vFoot.map((c, i) => c + (vTop[i] - c) * 0.5);
  const vang = bake(group(line(vFoot, vMid, 0.05, white), line(vMid, vTop, 0.036, steel())));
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
    for (const [f, len] of sp) { const y = R.dy + f * (R.top - R.dy); const tip = [R.mx - sweep(len), y + 0.05, s * len]; stays.push(line(prev, tip, 0.011, W)); prev = tip; }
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
  // Tapered like the real roll: fat near the drum (the clew wrapped on it), thin at the masthead; a dark UV strip spirals up it.
  const prof = [], NP = 24;
  for (let i = 0; i <= NP; i++) { const f = i / NP, y = f * fA.distanceTo(fB); prof.push(new THREE.Vector2(0.04 + 0.09 * Math.pow(1 - f, 1.3) + 0.05 * Math.exp(-(((f - 0.1) / 0.05) ** 2)), y)); }
  const fg = new THREE.LatheGeometry(prof, 14);
  fg.translate(0, -fA.distanceTo(fB) / 2, 0);
  const furled = new THREE.Mesh(fg, texMat(furledTex(), 0xffffff, 1, { rough: 0.9 }));
  furled.position.copy(fA).add(fB).multiplyScalar(0.5);
  furled.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fB.clone().sub(fA).normalize());
  const furledPart = part(furled, { id: 'velas-enrolladas', name: 'Génova enrollado', layer: 'velas', src: 'fotos',
    info: 'Así está el génova en el puerto: enrollado alrededor del estay de proa, con la franja de protección UV hacia afuera (foto de proa). La mayor queda escondida adentro del mástil.' });
  furledPart.userData.furled = true; hoisted.userData.hoisted = true;
  return { hoisted, furled: furledPart, boomAngle: ang };
}

// ---- Deck gear ----
// Each part gets its own materials (the selection glow is per material) and is baked to one mesh per material.
const tubeAlong = (pts, r, m, seg = 40, radial = 6) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? new THREE.Vector3(...p) : p)), seg, r, radial), m);

export function buildDeckGear() {
  const out = [];
  const floorY = 0.88;
  const hb = (x) => halfBeam(tOf(x));
  const CO = coaming();

  // Twin wheels, each behind a white console: two Raymarine displays, switch panels, the autopilot and the
  // compass on its sloping face (photo 15), the engine control on the starboard one.
  {
    const st = steel(), white = mat(0xf4f4f2, { rough: 0.35, shade: 1 }), leather = mat(0x6f6a62, { rough: 0.7, shade: 1 }), black = mat(0x1c1d1f, { rough: 0.5, shade: 1 });
    const face = mat(0xffffff, { rough: 0.3, shade: 1 }); face.map = helmTex();
    const fg = new THREE.PlaneGeometry(0.56, 0.31);
    fg.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
    const helm = [];
    for (const s of [-1, 1]) {
      const z = s * 0.92, x = 2.55, cy = floorY + 0.72;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.024, 8, 56), leather);
      rim.rotation.y = Math.PI / 2; rim.position.set(x, cy, z);
      helm.push(rim);
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; helm.push(line([x, cy, z], [x, cy + 0.54 * Math.sin(a), z + 0.54 * Math.cos(a)], 0.011, st)); }
      const hub = cyl(0.065, 0.05, 0.1, st, 18); hub.rotation.z = Math.PI / 2; hub.position.set(x - 0.02, cy, z); helm.push(hub);
      helm.push(line([x, cy, z], [x + 0.22, cy, z], 0.025, st));
      helm.push(rbox(0.26, 0.7, 0.3, 0.05, white, x + 0.31, floorY + 0.35, z));
      const con = new THREE.Group();
      con.add(rbox(0.34, 0.14, 0.62, 0.04, white, 0, 0, 0));
      const f = new THREE.Mesh(fg, face); f.position.y = 0.0705; con.add(f);
      con.rotation.z = 0.45; con.position.set(x + 0.3, floorY + 0.78, z); helm.push(con);
      if (s > 0) { // engine throttle on the outboard side of the starboard console
        helm.push(rbox(0.16, 0.12, 0.05, 0.015, black, x + 0.32, floorY + 0.7, z + 0.33));
        helm.push(line([x + 0.32, floorY + 0.72, z + 0.36], [x + 0.26, floorY + 0.88, z + 0.38], 0.01, st));
        const knob = cyl(0.025, 0.025, 0.05, black, 10); knob.position.set(x + 0.26, floorY + 0.9, z + 0.38); helm.push(knob);
      }
    }
    out.push(part(bake(group(...helm)), { id: 'ruedas', name: 'Ruedas de timón', layer: 'cubierta', src: 'fotos',
      info: 'Dos ruedas, una por lado. Delante de cada una, una consola blanca con los instrumentos Raymarine (velocidad, profundidad, viento), el piloto automático, los interruptores y el compás. En la de estribor va el mando del motor.', label: [2.5, 2.4, 0.92] }));
  }

  // Winches: chrome self-tailers, the primaries on the coamings and the halyard winches on the aft corners of
  // the coachroof, under the sprayhood (photos 14 and 15).
  {
    const M = { chrome: mat(0xd9dde0, { metal: 0.95, rough: 0.18, shade: 1 }), black: mat(0x18191b, { rough: 0.55, shade: 1 }) };
    const ws = [];
    const at = (x, y, z, r) => { const w = winch(r, M); w.position.set(x, y, z); ws.push(w); };
    for (const s of [-1, 1]) {
      at(5.2, CO.yAt(5.2), s * CO.z, 0.13); at(3.1, CO.yAt(3.1), s * CO.z, 0.12);
      at(6.75, coachAt(6.75).roofY(1.25) + 0.002, s * 1.25, 0.095);
    }
    out.push(part(bake(group(...ws)), { id: 'winches', name: 'Winches', layer: 'cubierta', src: 'fotos',
      info: 'Los tambores cromados para cazar escotas y drizas, autocazantes (la mordaza negra de arriba sujeta el cabo sola). Los grandes van en las brazolas del cockpit; los de las drizas, en las esquinas del techo, bajo la capota.' }));
  }

  // Clutches by the halyard winches, and the lines running aft from the foot of the mast along the coachroof.
  {
    const M = { black: mat(0x161718, { rough: 0.5 }), cover: mat(0xa9acae, { rough: 0.95, side: THREE.DoubleSide }) };
    const ropes = [mat(0xe9e2cf, { rough: 0.9 }), mat(0x4f78b8, { rough: 0.9 }), mat(0xb5463a, { rough: 0.9 })];
    const g = [];
    for (const s of [-1, 1]) {
      const zc = s * 1.0, c = clutches(5, M), y = coachAt(7.15).roofY(zc);
      c.position.set(7.15, y + 0.003, zc); g.push(c);
      // the deck organizer where the lines come up from under the deck, from the foot of the mast
      const zo = s * (1.12 + 2 * 0.035), org = rbox(0.12, 0.05, 0.2, 0.015, M.black, 9.97, coachAt(9.97).roofY(zo) + 0.028, zo); g.push(org);
      // a short tail of coloured line out of each clutch, then the bundle disappears under a grey cover
      const XT = 7.78, zCover = (x) => s * lerp(1.0, 1.19, smooth(7.7, 8.9, x)), hwCover = (x) => lerp(0.15, 0.105, smooth(7.7, 8.9, x));
      for (let k = 0; k < 5; k++) {
        const z = zc + (k - 2) * 0.052, pts = [];
        for (let x = 7.27; x <= XT; x += 0.1) pts.push(new THREE.Vector3(x, coachAt(x).roofY(z) + 0.014, z));
        g.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, 0.006, 4), ropes[k % 3]));
      }
      // the cover: a low rounded strip laid on the roof along the same path, up to the organizer
      const rows = [], nz = 6;
      for (let x = XT; x < 9.96; x += 0.1) {
        const xx = Math.min(x, 9.95), zm = zCover(xx), hw = hwCover(xx), row = [];
        for (let j = 0; j <= nz; j++) { const u = -1 + 2 * j / nz, z = zm + u * hw; row.push(new THREE.Vector3(xx, coachAt(xx).roofY(z) + (j === 0 || j === nz ? 0.003 : 0.004 + 0.02 * Math.sqrt(1 - u * u)), z)); }
        rows.push(row);
      }
      g.push(new THREE.Mesh(loft(rows, { flip: s > 0 }), M.cover));
    }
    out.push(part(bake(group(...g)), { id: 'mordazas', name: 'Mordazas y cabos', layer: 'cubierta', src: 'fotos',
      info: 'Las drizas y los rizos bajan por el mástil, pasan bajo la cubierta y salen por un reenvío para correr por el techo hasta las mordazas negras junto a la entrada: cada mordaza aprieta un cabo para dejar libre el winch. Así todo se maneja desde el cockpit. El orden exacto de los cabos es ilustrativo.' }));
  }

  // Genoa tracks along the side decks, and the mooring cleats at the bow, amidships and the stern.
  {
    const black = mat(0x1e1f21, { rough: 0.45, metal: 0.3 }), alu = mat(0xc9ced3, { metal: 0.8, rough: 0.3 });
    const g = [];
    for (const s of [-1, 1]) {
      const zt = (x) => s * (coachAt(x).wb + 0.14);
      for (let x = 6.9; x < 10.2; x += 0.55) {
        const xa = x, xb = Math.min(10.2, x + 0.55), ya = deckY(xa, zt(xa)), yb = deckY(xb, zt(xb));
        const t = box(xb - xa, 0.016, 0.032, black, (xa + xb) / 2, (ya + yb) / 2 + 0.008, (zt(xa) + zt(xb)) / 2);
        t.rotation.z = Math.atan2(yb - ya, xb - xa); g.push(t);
      }
      const cx = 8.4, cz = zt(cx), cyy = deckY(cx, cz);
      g.push(rbox(0.14, 0.035, 0.05, 0.01, black, cx, cyy + 0.03, cz));
      const blk = cyl(0.04, 0.04, 0.03, alu, 14); blk.rotation.x = Math.PI / 2; blk.position.set(cx + 0.02, cyy + 0.085, cz); g.push(blk);
      for (const [x, inb] of [[16.0, 0.16], [8.8, 0.13], [0.5, 0.22]]) {
        const z = s * (hb(x) - inb), c = cleat(0.24, alu); c.position.set(x, deckY(x, z), z); g.push(c);
      }
    }
    out.push(part(bake(group(...g)), { id: 'herrajes', name: 'Rieles del génova y cornamusas', layer: 'cubierta', src: 'fotos',
      info: 'Los rieles negros a los costados del techo llevan el carro por donde pasa la escota del génova: se corre adelante o atrás según el viento. Las cornamusas de aluminio, en proa, al medio y en popa, son para amarrar el barco.' }));
  }

  // Stanchions on their bases, lifelines, the split pulpit, the pushpit with the boarding gate in the middle.
  {
    const st = steel(), W = wire(), teak = texMat(teakDeckTex(), 0xffffff, 1.0, { rough: 0.8 });
    const rails = [];
    for (const s of [-1, 1]) {
      const xs = [1.0, 3.0, 5.0, 7.1, 9.2, 11.3, 13.4, 15.2];
      const tops = [], mids = [];
      for (const x of xs) {
        const z = s * (hb(x) - 0.07), y = sheerY(tOf(x)) + 0.02;
        rails.push(line([x, y, z], [x, y + 0.64, z], 0.014, st));
        rails.push(rbox(0.09, 0.025, 0.07, 0.01, st, x, y + 0.012, z));
        tops.push(new THREE.Vector3(x, y + 0.64, z)); mids.push(new THREE.Vector3(x, y + 0.34, z));
      }
      for (const arr of [tops, mids]) rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arr), 60, 0.005, 4), W));
      // pulpit halves (split at the bow, photo)
      const p = [[15.2, s * (hb(15.2) - 0.07)], [16.4, s * (hb(16.4) - 0.07)], [16.9, s * 0.25]].map(([x, z]) => new THREE.Vector3(x, sheerY(tOf(x)) + 0.68, z));
      rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 30, 0.014, 6), st));
      rails.push(line([16.9, sheerY(tOf(16.9)), s * 0.25], [16.9, sheerY(tOf(16.9)) + 0.68, s * 0.25], 0.014, st));
      rails.push(line([16.0, sheerY(tOf(16.0)) + 0.02, s * (hb(16.0) - 0.07)], [16.0, sheerY(tOf(16.0)) + 0.68, s * (hb(16.0) - 0.07)], 0.014, st));
      // pushpit
      const q = [[1.0, s * (hb(1.0) - 0.07)], [0.15, s * (hb(0.15) - 0.1)], [0.12, s * 0.55]].map(([x, z]) => new THREE.Vector3(x, sheerY(0) + 0.66, z));
      rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 30, 0.014, 6), st));
      rails.push(line([0.12, sheerY(0), s * 0.55], [0.12, sheerY(0) + 0.66, s * 0.55], 0.014, st));
      // the gate's post and the cross bars that tie it into the pushpit upright (compact frame, as in the photo)
      const gy = deckY(0.18, s * 0.3), top = gy + 0.58;
      rails.push(line([0.18, gy, s * 0.3], [0.18, top, s * 0.3], 0.017, st));
      for (const k of [0.26, 0.58]) rails.push(line([0.18, gy + k, s * 0.3], [0.12, gy + k, s * 0.55], 0.014, st));
    }
    // the boarding gate between the pushpit halves: low stainless frame with three horizontal bars (photo 2) and one
    // teak step on the deck behind it
    const y0 = deckY(0.18, 0);
    for (const k of [0.22, 0.4, 0.58]) rails.push(line([0.18, y0 + k, -0.3], [0.18, y0 + k, 0.3], k > 0.5 ? 0.017 : 0.012, st));
    rails.push(rbox(0.2, 0.03, 0.56, 0.01, teak, 0.28, y0 + 0.02, 0));
    out.push(part(bake(group(...rails)), { id: 'barandas', name: 'Candeleros y guardamancebos', layer: 'cubierta', src: 'fotos',
      info: 'Los postes de acero (candeleros) sobre sus bases, con dos cables alrededor de la cubierta, el púlpito partido en la proa y el balcón de popa, con la puerta al medio y sus dos peldaños de teca para subir desde la plataforma.' }));
  }

  // Fenders in their navy covers, hanging from the top lifeline (photos 5 and 14), and the lifebuoy on the pushpit.
  {
    const navy = mat(0x1f2a44, { rough: 0.85 }), rope = mat(0xe8e4da, { rough: 0.9 });
    const g = [];
    for (const s of [-1, 1]) for (const x of [4.4, 8.6, 12.7]) {
      const sh = sheerY(tOf(x)), zo = s * (hb(x) + 0.13), ft = sh - 0.22;
      g.push(line([x, sh + 0.66, s * (hb(x) - 0.07)], [x, sh + 0.06, s * (hb(x) + 0.03)], 0.005, rope), line([x, sh + 0.06, s * (hb(x) + 0.03)], [x, ft, zo], 0.005, rope));
      const f = fender(navy); f.position.set(x, ft, zo); g.push(f);
    }
    out.push(part(bake(group(...g)), { id: 'defensas', name: 'Defensas', layer: 'cubierta', src: 'fotos',
      info: 'Las defensas con fundas azul marino, colgadas de los guardamancebos para cuidar el casco en el muelle (en las fotos del puerto).' }));
    const lb = lifebuoy({ orange: mat(0xff5a1f, { rough: 0.6 }), white: mat(0xf4f4f0, { rough: 0.5 }) });
    lb.position.set(0.04, sheerY(0) + 0.36, -1.25);
    out.push(part(bake(group(lb)), { id: 'salvavidas', name: 'Salvavidas', layer: 'cubierta', src: 'fotos',
      info: 'El salvavidas naranja con bandas reflectantes, colgado del balcón de popa a babor, listo para tirarlo al agua (fotos de la popa).' }));
  }

  // Windlass and anchor at the bow.
  {
    const st = steel();
    const wx = 16.25;
    const windlass = group(cyl(0.1, 0.12, 0.18, st, 20), cyl(0.13, 0.13, 0.03, st, 20));
    windlass.children[1].position.y = -0.07;
    windlass.position.set(wx, deckY(wx, 0.12) + 0.1, 0.12);
    const anchor = group(box(0.5, 0.06, 0.22, st, 0, 0, 0), box(0.06, 0.25, 0.06, st, 0.22, -0.1, 0));
    anchor.position.set(L + 0.1, sheerY(1) + 0.05, 0);
    out.push(part(bake(group(windlass, anchor)), { id: 'molinete', name: 'Molinete y ancla', layer: 'cubierta', src: 'fotos',
      info: 'El molinete eléctrico (24 V) sube y baja la cadena del ancla. La cadena baja al pañol de proa. Se ve en la foto de la proa.', label: [wx, 2.4, 0.1] }));
  }

  // Bimini and sprayhood: taupe canvas on stainless bows, the bimini with two clear panels to look up at the
  // sails, the sprayhood with three front windows (photos 1, 2, 14, 15).
  {
    // Taupe canvas, about #9c9282 where the sun hits the top and #6e665a on the shaded underside. One double-sided
    // material that reads the left half of the texture on the outside and the right half (with the zip panel) on the
    // underside; the underside is darker and gets a warm emissive, since the sky light alone turns it a cold blue-grey.
    const canvas = texMat(biminiTex(), 0xeee6da, 1, { rough: 0.95, side: THREE.DoubleSide, extra: { envMapIntensity: 0.4 } });
    canvas.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <map_fragment>', `vec2 cuv = vec2(vMapUv.x * 0.5 + (gl_FrontFacing ? 0.0 : 0.5), vMapUv.y);
          diffuseColor *= texture2D(map, cuv); if (!gl_FrontFacing) diffuseColor.rgb *= vec3(0.76, 0.76, 0.78);
          else { float upf = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)); diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.35, 0.92, upf)); } // sunlit top lighter, the aft and side flaps darker`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance = gl_FrontFacing ? vec3(0.040, 0.034, 0.028) : vec3(0.010, 0.008, 0.006);`);
    };
    canvas.customProgramCacheKey = () => 'canvas2face';
    const seam = mat(0x665d51, { rough: 0.95 });
    // slightly grey-tinted clear vinyl that picks up a little sky
    const clear = mat(0x6d7a82, { rough: 0.05, metal: 0.1, opacity: 0.3, side: THREE.DoubleSide, extra: { depthWrite: false, envMapIntensity: 1.4 } });
    const uvs = (geo, nr, nc) => { const uv = []; for (let i = 0; i < nr; i++) for (let k = 0; k < nc; k++) uv.push(i / (nr - 1), k / (nc - 1)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo; };
    const st = steel();
    // The bimini canvas: a crown across the boat, a slight sag between the stainless bows (at x 2.1, 3.9, 5.8), and a
    // flap hanging down from the aft bow. xs runs from the dropped aft edge to the last row before the sprayhood.
    const BOWS = [2.1, 3.9, 5.8];
    const sagAt = (x) => { for (let b = 0; b < 2; b++) if (x > BOWS[b] && x < BOWS[b + 1]) return -(b ? 0.02 : 0.016) * Math.sin(Math.PI * (x - BOWS[b]) / (BOWS[b + 1] - BOWS[b])); return 0; };
    const NI = 26, xs = [1.93, 1.98, 2.03, ...Array.from({ length: NI + 1 }, (_, i) => lerp(2.1, 5.85, i / NI))];
    const flap = [-0.2, -0.1, -0.03]; // how far the first rows hang below the canvas
    const bimY = (i, k) => { const x = xs[i], z = lerp(-1.95, 1.95, k / 20), tz = z / 1.95; return [x, 2.95 - 0.35 * tz ** 2 + 0.03 * Math.sin(Math.min(1, (x - 2.05) / 3.8) * Math.PI) + sagAt(x) * (1 - 0.5 * tz * tz) + (i < 3 ? flap[i] * (1 - 0.3 * tz * tz) : 0), z]; };
    const bimRows = [];
    for (let i = 0; i < xs.length; i++) { const row = []; for (let k = 0; k <= 20; k++) row.push(new THREE.Vector3(...bimY(i, k))); bimRows.push(row); }
    const NR = bimRows.length - 1, KC = 20;
    const trim = [];
    // a soft rolled hem round the edge (same dark tone as the canvas) and the stainless bows under it
    trim.push(tubeAlong([...bimRows[0], ...bimRows.map(r => r[KC]).slice(1), ...[...bimRows[NR]].reverse().slice(1), ...bimRows.map(r => r[0]).reverse().slice(1)], 0.017, seam, 200, 6));
    for (const x of BOWS) {
      const pts = []; for (let k = 0; k <= 16; k++) { const z = lerp(-1.95, 1.95, k / 16); pts.push(new THREE.Vector3(x, 2.94 - 0.35 * (z / 1.95) ** 2 - 0.02, z)); }
      pts.unshift(new THREE.Vector3(x, deckY(x, 2.1), -2.15)); pts.push(new THREE.Vector3(x, deckY(x, 2.1), 2.15));
      trim.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 5), st));
    }
    const sprayRows = [];
    for (let i = 0; i <= 8; i++) {
      const s = i / 8, x = lerp(7.15, 5.95, s), w = lerp(1.45, 1.62, s), yt = lerp(2.12, 2.72, Math.sqrt(s)), yb = lerp(1.95, 1.5, s);
      const row = []; for (let k = 0; k <= 16; k++) { const z = lerp(-w, w, k / 16); row.push(new THREE.Vector3(x, yb + (yt - yb) * Math.sqrt(Math.max(0, 1 - (z / w) ** 2)), z)); }
      sprayRows.push(row);
    }
    // the bimini, with one more row at the end: the narrow canvas strip that joins it to the sprayhood's top edge.
    // Two small tinted windows in the top (one row of panels each), not the big sky-blue squares.
    const stripRow = []; for (let k = 0; k <= KC; k++) { const w = 1.62, z = lerp(-w, w, k / KC); stripRow.push(new THREE.Vector3(5.95, 1.5 + (2.72 - 1.5) * Math.sqrt(Math.max(0, 1 - (z / w) ** 2)), z)); }
    const biminiGeo = loft([...bimRows, stripRow], { flip: true, matOf: () => 0 }); // the skylights are painted into the canvas texture
    { const uv = []; for (let i = 0; i <= NR + 1; i++) for (let k = 0; k <= KC; k++) uv.push(Math.min(1, Math.max(0, ((i > NR ? 5.9 : xs[i]) - 1.93) / 4)), k / KC); biminiGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
    const bimini = new THREE.Mesh(biminiGeo, [canvas, clear]);
    // big clear windows: three across the front and one at each side, in a dark canvas frame with narrow posts between
    const win = (i, j) => i >= 1 && i <= 6 && ((j >= 1 && j <= 4) || (j >= 6 && j <= 9) || (j >= 11 && j <= 14));
    const spray = new THREE.Mesh(uvs(loft(sprayRows, { matOf: (i, j) => win(i, j) ? 1 : 0 }), 9, 17), [canvas, clear]);
    for (const i of [0, 5, 8]) trim.push(tubeAlong(sprayRows[i].map(p => p.clone().setY(p.y + 0.005)), 0.012, i === 0 ? seam : st, 30, 5));
    out.push(part(group(bimini, spray, bake(group(...trim))), { id: 'lonas', name: 'Bimini y capota', layer: 'lonas', src: 'fotos',
      info: 'El techo de lona color topo sobre el cockpit (bimini), sobre arcos de acero, con dos paneles transparentes para mirar las velas. Adelante, la capota con tres ventanas que protege la entrada. Los dos están en las fotos de Kiltro.', label: [4, 3.3, 0] }));
  }
  return out;
}
