// Hull, transom with the garage door, deck, cockpit, coachroof, keel and rudder.
import * as THREE from 'three';
import { S, COLORS } from './specs.js';
import { L, halfBeam, keelY, sheerY, hullPoint, hullZAt, tOf, deckY, loft, fan, foil, mergeGeos, smooth, lerp } from './geom.js';
import { part, mat, box, cyl, group, rbox, bake, texMat, vertexUV, shade } from './parts.js';
import { nameTex, pocketTex, teakDeckTex, nonSkidTex, bandTex, oakTex, instrumentsTex, ATLAS } from './textures.js';
import { hatch, treadShape } from './exterior.js';

// Hull paint by height: antifouling, boot stripe, white topsides; light grey inside.
function hullMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.cHull = { value: new THREE.Color(COLORS.hull) };
    sh.uniforms.cBottom = { value: new THREE.Color(COLORS.bottom) };
    sh.uniforms.cBoot = { value: new THREE.Color(COLORS.bootStripe) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = transformed.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vY;\nuniform vec3 cHull; uniform vec3 cBottom; uniform vec3 cBoot;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec3 bc = vY < 0.06 ? cBottom : (vY < 0.13 ? cBoot : cHull);\n' +
        'if (!gl_FrontFacing) bc = vec3(0.80, 0.80, 0.78);\n' +
        'vec4 diffuseColor = vec4( bc, opacity );');
  };
  return m;
}

// A strip that hugs the hull side (windows, stripes). xc/len along the boat, yc/h on the side.
export function hullStrip(x0, x1, yc, h, side, material, { round = 6, off = 0.012, nx = 40, ny = 4 } = {}) {
  const rows = [];
  const xc = (x0 + x1) / 2, hl = (x1 - x0) / 2;
  for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx;
    const k = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - xc) / hl, round)), 1 / round);
    const row = [];
    for (let j = 0; j <= ny; j++) {
      const y = yc + h * k * (j / ny - 0.5);
      const z = (hullZAt(tOf(x), y) + off) * side;
      row.push(new THREE.Vector3(x, y, z));
    }
    rows.push(row);
  }
  return new THREE.Mesh(loft(rows, { flip: side < 0 }), material);
}

export function buildHull() {
  const out = [];
  const N = 140, M = 30;
  const rows = [];
  for (let i = 0; i <= N; i++) {
    const t = Math.pow(i / N, 1.0);
    const row = [];
    for (let j = -M; j <= M; j++) { const p = hullPoint(t, Math.abs(j) / M); if (j < 0) p.z = -p.z; row.push(p); }
    rows.push(row);
  }
  const hullGeo = loft(rows, { flip: false });
  const hull = new THREE.Mesh(hullGeo, hullMaterial());

  // Transom: outline of the stern section closed along the deck, with the garage opening cut out.
  const outline = [];
  for (let j = M; j >= -M; j--) { const p = hullPoint(0, Math.abs(j) / M); outline.push(new THREE.Vector2(j < 0 ? -p.z : p.z, p.y)); }
  for (let k = 1; k < 10; k++) { const z = -halfBeam(0) + 2 * halfBeam(0) * k / 10; outline.push(new THREE.Vector2(z, deckY(0, z))); }
  const shape = new THREE.Shape(outline.reverse());
  const G = garageDims();
  const hole = new THREE.Path();
  hole.moveTo(-G.hw, G.y0); hole.lineTo(G.hw, G.y0); hole.lineTo(G.hw, G.y1); hole.lineTo(-G.hw, G.y1); hole.lineTo(-G.hw, G.y0);
  shape.holes.push(hole);
  const tg = new THREE.ShapeGeometry(shape, 8); tg.rotateY(-Math.PI / 2);
  const transom = new THREE.Mesh(tg, mat(COLORS.hull, { rough: 0.3, side: THREE.DoubleSide }));

  // The polished band across the transom with JEANNEAU YACHTS stamped in the middle (photo of the stern). The
  // name itself is on the garage door (buildGarageDoor), as on Kiltro.
  const bandM = mat(0xffffff, { metal: 0.85, rough: 0.22 }); bandM.map = bandTex();
  const band = box(0.03, 0.06, 2 * halfBeam(0) * 0.92, bandM, -0.02, G.y1 + 0.07, 0);
  // above it: the shore-power sockets with their yellow caps to port, two round lights to starboard (photo)
  const fit = [], grey = mat(0x9aa0a6, { metal: 0.6, rough: 0.35 }), yellow = mat(0xf2c230, { rough: 0.5 }), lens = mat(0xf4f1e6, { rough: 0.15 });
  for (const z of [-1.62, -1.5]) { const a = cyl(0.04, 0.04, 0.03, grey, 14), b = cyl(0.028, 0.028, 0.03, yellow, 12); a.rotation.z = b.rotation.z = Math.PI / 2; a.position.set(-0.01, 1.25, z); b.position.set(-0.03, 1.25, z); fit.push(a, b); }
  for (const z of [1.42, 1.54]) { const l = cyl(0.035, 0.035, 0.02, lens, 14); l.rotation.z = Math.PI / 2; l.position.set(-0.01, 1.25, z); fit.push(l); }

  out.push(part(group(hull, transom, band, bake(group(...fit))), {
    id: 'casco', name: 'Casco', layer: 'casco', src: 'estimado',
    info: 'Casco de fibra de vidrio diseñado por Philippe Briand. 17,28 m de casco y 5,00 m de manga. La forma está modelada a partir de las medidas de fábrica; las curvas finas son estimadas.',
    label: [9, 1.9, 2.7] }));

  // Hull windows (count and size from the photos: one long saloon window per side, smaller ones fore and aft).
  const glass = mat(COLORS.glass, { rough: 0.08, metal: 0.4 });
  const wins = [];
  for (const side of [-1, 1]) {
    wins.push(hullStrip(7.3, 10.6, 1.08, 0.2, side, glass, { round: 8 }));
    wins.push(hullStrip(12.6, 13.6, 1.18, 0.16, side, glass, { round: 8 }));
    wins.push(hullStrip(13.9, 14.7, 1.24, 0.15, side, glass, { round: 8 }));
  }
  out.push(part(group(...wins), { id: 'ventanas-casco', name: 'Ventanas del casco', layer: 'casco', src: 'fotos',
    info: 'Ventanas pegadas por fuera del casco. Dan luz al salón y a la cabina de proa. Ubicación tomada de las fotos de Kiltro; el tamaño es aproximado.' }));

  return out;
}

export function garageDims() { return { hw: 1.4, y0: 0.3, y1: 1.12, depth: 1.95 }; }

// "Kiltro" in the real boat's hand lettering (textures.js), to starboard of the steps on the garage door.
function namePlate() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), new THREE.MeshStandardMaterial({ map: nameTex(), transparent: true,
    roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.y = -Math.PI / 2;
  return m;
}

// ---- Garage door (folds down into a swim platform) and its steps ----
// Photo 2: a shallow, light, moulded panel (rounded rectangle, recessed a couple of cm) with three lens-shaped teak treads
// bowed out in plan, each with a thin white nosing and a soft shade line under it. A fourth, shorter lens set into the deck
// edge above the polished band is the top step. The fixed platform is only a thin teak lip at the foot of the transom.
function lens(len, d, th, m) { // flat lens-shaped slab: straight edge at x = 0, bowed aft (-x), base at y = 0, th thick
  const g = new THREE.ExtrudeGeometry(treadShape(len, d), { depth: th, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2);
  return new THREE.Mesh(vertexUV(g, 1.0), m);
}
function lensTread(len, d, x, yTop, teakM, rimM) {
  const g = new THREE.Group();
  const top = lens(len, d, 0.02, teakM); top.position.set(x, yTop - 0.02, 0);
  const rim = lens(len + 0.03, d + 0.012, 0.03, rimM); rim.position.set(x + 0.004, yTop - 0.034, 0);
  g.add(top, rim);
  return g;
}
export function buildGarageDoor() {
  const G = garageDims();
  const h = G.y1 - G.y0, T = 0.16, face = -0.07; // slab spans x = face .. face + T (into the garage)
  const door = new THREE.Group();
  const teak = mat(0xffffff, { rough: 0.8 }); teak.map = teakDeckTex(); teak.userData.tile = 1.0;
  const hullM = mat(COLORS.hull, { rough: 0.3 });
  const pw = 1.15, pb = 0.06, pt = 0.72, rec = 0.025, tops = [0.17, 0.37, 0.57]; // panel width, bottom/top (door-local y), recess depth
  // slab outline with the rounded panel as a hole; shape x -> boat z, shape y -> up, extrusion -> aft to fore
  const sh = new THREE.Shape([new THREE.Vector2(-G.hw, 0), new THREE.Vector2(G.hw, 0), new THREE.Vector2(G.hw, h), new THREE.Vector2(-G.hw, h)]);
  const p = new THREE.Path(), r = 0.08, x0 = -pw / 2, x1 = pw / 2;
  p.moveTo(x0 + r, pb); p.lineTo(x1 - r, pb); p.absarc(x1 - r, pb + r, r, -Math.PI / 2, 0); p.lineTo(x1, pt - r);
  p.absarc(x1 - r, pt - r, r, 0, Math.PI / 2); p.lineTo(x0 + r, pt); p.absarc(x0 + r, pt - r, r, Math.PI / 2, Math.PI);
  p.lineTo(x0, pb + r); p.absarc(x0 + r, pb + r, r, Math.PI, Math.PI * 1.5);
  sh.holes.push(p);
  const sg = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 6 });
  sg.rotateY(-Math.PI / 2); sg.translate(face + T, 0, 0); // the extrusion runs from x=0 to x=-T: now face..face+T
  door.add(new THREE.Mesh(sg, hullM));
  // the panel back: off-white with the soft shade lines under each tread painted in (pocketTex)
  const back = new THREE.MeshStandardMaterial({ map: pocketTex(), roughness: 0.4 });
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(pw, pt - pb), back); bp.rotation.y = -Math.PI / 2;
  bp.position.set(face + rec, (pb + pt) / 2, 0); door.add(bp);
  for (const yt of tops) door.add(lensTread(0.95, 0.12, face + rec, yt, teak, hullM));
  // the inner face is teak too: lowered, the door is a teak platform
  door.add(box(0.02, h - 0.04, 2 * G.hw - 0.04, teak, face + T + 0.01, h / 2, 0));
  const name = namePlate(); name.position.set(-0.072, 0.55, 0.98); door.add(name);
  const baked = bake(door); door.clear(); baked.children.slice().forEach(c => door.add(c));
  const pivot = new THREE.Group(); pivot.position.set(0, G.y0, 0); pivot.add(door);
  pivot.userData.open = 0;
  pivot.userData.setOpen = (f) => { pivot.userData.open = f; door.rotation.z = f * Math.PI / 2; };
  // fixed platform: just the folded-up door's bottom edge (a thin white skirt at the transom foot) and a thin teak lip
  const skirt = box(0.06, G.y0 - 0.025, 2 * G.hw + 0.08, hullM, -0.045, (G.y0 - 0.025) / 2, 0);
  const step = box(0.11, 0.025, 2 * G.hw + 0.06, teak, -0.105, G.y0 - 0.0125, 0); vertexUV(step.geometry, 1.0);
  // the top step: a short teak lens set into the deck edge, just above the polished band, between the gate posts
  const topStep = lensTread(0.7, 0.1, 0.07, deckY(0, 0) + 0.008, teak, hullM);
  return part(group(pivot, bake(group(skirt, step, topStep))), { id: 'porton', name: 'Portón de popa / plataforma de baño', layer: 'cubierta', src: 'fotos',
    info: 'El espejo de popa baja con un motor eléctrico: queda como plataforma de baño y abre el garaje donde va el bote auxiliar. En las fotos de Kiltro se ven sus tres escalones de teca, metidos en el espejo. Prueba el botón "Abrir garaje".',
    label: [-0.4, 0.9, 0], door: pivot });
}

// ---- Deck ----
function deckPatch(x0, x1, zA, zB, material, nx = 40, nz = 10) {
  const rows = [];
  for (let i = 0; i <= nx; i++) {
    const x = lerp(x0, x1, i / nx), row = [];
    const a = zA(x), b = zB(x);
    for (let j = 0; j <= nz; j++) { const z = lerp(a, b, j / nz); row.push(new THREE.Vector3(x, deckY(x, z) + 0.004, z)); }
    rows.push(row);
  }
  return new THREE.Mesh(loft(rows, { flip: true }), material);
}

export function buildDeck() {
  const out = [];
  // Laid teak with black caulking, planks fore and aft (photos 3-5); the white is moulded non-skid.
  const teakM = () => Object.assign(texMat(teakDeckTex(), 0xffffff, 1.0, { rough: 0.82, shade: 1 }), { bumpMap: teakDeckTex(), bumpScale: 0.25 });
  const teak = teakM();
  const white = texMat(nonSkidTex(), COLORS.nonSkid, 0.3, { rough: 0.9, shade: 1 });
  const cw = S.cockpitHalfWidth;
  const hb = (x) => halfBeam(tOf(x));
  const inboard = 0.62; // teak strip width on the side decks forward of the cockpit

  const pieces = [
    // aft deck over the garage, teak
    deckPatch(0, S.cockpitFrom, x => -hb(x), x => hb(x), teak, 8, 14),
    // side decks along the cockpit, teak
    deckPatch(S.cockpitFrom, S.cockpitTo, x => cw, x => hb(x), teak, 20, 4),
    deckPatch(S.cockpitFrom, S.cockpitTo, x => -hb(x), x => -cw, teak, 20, 4),
    // side decks forward: teak outboard, white non-skid inboard (photos)
    deckPatch(S.cockpitTo, 15.2, x => hb(x) - Math.min(inboard, hb(x)), x => hb(x), teak, 40, 3),
    deckPatch(S.cockpitTo, 15.2, x => -hb(x), x => -hb(x) + Math.min(inboard, hb(x)), teak, 40, 3),
    deckPatch(S.cockpitTo, 15.2, x => -hb(x) + Math.min(inboard, hb(x)), x => hb(x) - Math.min(inboard, hb(x)), white, 40, 10),
    // the bow is teak again (photo of the windlass area)
    deckPatch(15.2, L, x => -hb(x), x => hb(x), teak, 14, 8),
  ];
  // toe rail
  const railM = mat(0xdddddd, { rough: 0.4 });
  const rail = [];
  for (const side of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 60; i++) { const x = L * i / 60; pts.push(new THREE.Vector3(x, sheerY(tOf(x)) + 0.03, side * hb(x))); }
    rail.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.022, 5), railM));
  }
  out.push(part(bake(group(...pieces, ...rail)), { id: 'cubierta', name: 'Cubierta', layer: 'cubierta', src: 'fotos',
    info: 'Pasillos laterales, popa y proa en teca, con sus juntas negras de calafateo, y el centro de la cubierta de proa en blanco antideslizante, como en las fotos de Kiltro.', label: [13.5, 2.1, 0] }));

  // Cockpit well: floor, sides, coamings, benches with their cushions and backrests (photos 13-15).
  const floorY = 0.88;
  const yTop = (x, z) => deckY(x, z);
  const nx = 16;
  const gel = mat(0xf4f4f2, { rough: 0.4, side: THREE.DoubleSide, shade: 1 }); gel.emissive = new THREE.Color(0x3a3833); gel.envMapIntensity = 0.45; // warm, not sky-blue, in the shade
  const sideWall = (sgn) => {
    const rows = [];
    for (let i = 0; i <= nx; i++) { const x = lerp(S.cockpitFrom, S.cockpitTo, i / nx); rows.push([new THREE.Vector3(x, floorY, sgn * cw), new THREE.Vector3(x, yTop(x, cw), sgn * cw)]); }
    return new THREE.Mesh(loft(rows, { flip: sgn > 0 }), gel);
  };
  const floorTeak = teakM(); floorTeak.emissive = new THREE.Color(0x5e4730); floorTeak.envMapIntensity = 0.4; // warm bounce in the bimini's shade
  const floor = box(S.cockpitTo - S.cockpitFrom, 0.04, 2 * cw, floorTeak, (S.cockpitFrom + S.cockpitTo) / 2, floorY - 0.02, 0);
  const aftWall = box(0.04, yTop(S.cockpitFrom, 0) - floorY, 2 * cw, gel, S.cockpitFrom, (floorY + yTop(S.cockpitFrom, 0)) / 2, 0);
  const cushion = mat(0x766e61, { rough: 0.95, shade: 1 }); cushion.emissive = new THREE.Color(0x5a5245); cushion.envMapIntensity = 0.25; // warm taupe even in the shade (the sky light alone turns it blue)
  const benchW = mat(0xf2f2ef, { rough: 0.45, shade: 1 }); benchW.emissive = new THREE.Color(0x34322e); benchW.envMapIntensity = 0.5;
  const benches = [];
  const CO = coaming();
  for (const s of [-1, 1]) {
    // the coaming: a white moulding that rises above the side deck, the primary winches on top (photo 14)
    const c = rbox(CO.x1 - CO.x0, CO.h + 0.02, CO.w, 0.05, benchW, (CO.x0 + CO.x1) / 2, CO.yAt((CO.x0 + CO.x1) / 2) - (CO.h + 0.02) / 2, s * CO.z);
    c.rotation.z = CO.slope; benches.push(c);
    benches.push(rbox(2.6, 0.42, 0.55, 0.03, benchW, 4.85, floorY + 0.21, s * (cw - 0.28)));
    benches.push(rbox(0.7, 0.42, 0.9, 0.03, benchW, 5.85, floorY + 0.21, s * (cw - 0.45)));
    // seat cushions in segments, the forward corner one wrapping round the L
    // 10 cm thick, rounded all round, touching so they read as one continuous U round the table
    for (const x of [4.06, 5.02]) benches.push(rbox(0.96, 0.1, 0.5, 0.045, cushion, x, floorY + 0.47, s * (cw - 0.3), 3));
    benches.push(rbox(0.66, 0.1, 0.88, 0.045, cushion, 5.82, floorY + 0.47, s * (cw - 0.46), 3));
    // backrests leaning on the coaming and on the aft face of the coachroof
    for (const x of [4.06, 5.02]) { const b = rbox(0.96, 0.32, 0.1, 0.045, cushion, x, floorY + 0.66, s * (CO.z - CO.w / 2 - 0.065), 3); b.rotation.x = s * 0.2; benches.push(b); }
    const fb = rbox(0.1, 0.32, 0.8, 0.045, cushion, S.cockpitTo - 0.12, floorY + 0.67, s * (cw - 0.46), 3); fb.rotation.z = -0.2; benches.push(fb);
    // small windows of the aft cabins in the cockpit sides (photo), in a grey surround
    benches.push(rbox(0.36, 0.22, 0.012, 0.03, mat(0x8a8f94, { rough: 0.4 }), 3.9, floorY + 0.25, s * (cw - 0.552)));
    benches.push(box(0.02, 0.17, 0.31, mat(COLORS.glass, { rough: 0.1 }), 3.9, floorY + 0.25, s * (cw - 0.565)).rotateY(Math.PI / 2));
  }
  out.push(part(bake(group(floor, sideWall(-1), sideWall(1), aftWall, ...benches)), { id: 'cockpit', name: 'Cockpit', layer: 'cubierta', src: 'fotos',
    info: 'Cockpit grande con bancas en L a los dos lados, cojines y respaldos color topo, y piso de teca. Las brazolas (los bordes altos de los costados) llevan los winches. Atrás van las dos ruedas y al medio la mesa. Por las ventanitas de los costados entra luz a las cabinas de popa.', label: [4.4, 1.6, 0] }));
  out.push(buildCockpitTable(floorY));

  out.push(buildCoachroof());
  return out;
}

// The cockpit coamings: x range, centre line (|z|), width, height above the deck, and the height of their top.
export function coaming() {
  const cw = S.cockpitHalfWidth, x0 = 2.9, x1 = S.cockpitTo, w = 0.16, h = 0.26, z = cw + 0.07;
  const y0 = deckY(x0, z) + h, y1 = deckY(x1, z) + h;
  return { x0, x1, w, h, z, slope: Math.atan2(y1 - y0, x1 - x0), yAt: (x) => lerp(y0, y1, (x - x0) / (x1 - x0)) };
}

// The cockpit table (photos 13 and 15): light teak, a centre with two lids and lift rings, the leaves open, cup
// holders at the corners, a grab rail at each end, and the Raymarine plotter on its white pod facing the wheels.
function buildCockpitTable(floorY) {
  const wood = texMat(oakTex(), 0xf0e4d2, 0.8, { rough: 0.7, shade: 1 }); wood.emissive = new THREE.Color(0x4d4435); wood.envMapIntensity = 0.4; // one uniform pale teak, no darker panels
  const st = mat(COLORS.metal, { metal: 0.9, rough: 0.28, shade: 1 });
  const white = mat(0xf6f6f4, { rough: 0.3, shade: 1 });
  const x0 = 3.8, x1 = 5.7, xc = (x0 + x1) / 2, top = floorY + 0.72;
  const parts = [
    rbox(1.5, 0.68, 0.28, 0.04, wood, xc, floorY + 0.34, 0),
    rbox(x1 - x0, 0.045, 0.4, 0.012, wood, xc, top, 0),
    rbox(x1 - x0, 0.04, 0.27, 0.012, wood, xc, top - 0.002, -0.34),
    rbox(x1 - x0, 0.04, 0.27, 0.012, wood, xc, top - 0.002, 0.34),
  ];
  // Each half of the table is a hinged leaf with a raised teak border round a recessed panel, and the centre lid
  // inside its own frame, with a dark fold seam across the middle (photo 13). Flat strips, merged in this part.
  const seam = mat(0x3a2d20, { rough: 0.9, shade: 1 });
  const yL = top + 0.018, yC = top + 0.0225, xm = (x0 + x1) / 2, bw = 0.026;
  const frame = (xa, xb, za, zb, y, h) => { // four raised strips round the rectangle
    const w = xb - xa, d = zb - za, cx = (xa + xb) / 2, cz = (za + zb) / 2;
    parts.push(rbox(w, h, bw, 0.004, wood, cx, y + h / 2, za + bw / 2), rbox(w, h, bw, 0.004, wood, cx, y + h / 2, zb - bw / 2),
      rbox(bw, h, d - 2 * bw, 0.004, wood, xa + bw / 2, y + h / 2, cz), rbox(bw, h, d - 2 * bw, 0.004, wood, xb - bw / 2, y + h / 2, cz));
  };
  for (const [xa, xb] of [[x0 + 0.02, xm - 0.035], [xm + 0.035, x1 - 0.02]]) {
    for (const s of [-1, 1]) frame(xa, xb, s > 0 ? 0.215 : -0.465, s > 0 ? 0.465 : -0.215, yL, 0.011); // the leaf's border
    frame(xa + 0.03, xb - 0.03, -0.17, 0.17, yC, 0.008); // the centre lid's frame
    const cx = (xa + xb) / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 16), st); ring.rotation.x = Math.PI / 2; ring.position.set(cx, yC + 0.004, 0); parts.push(ring);
    for (const sg of [-1, 1]) { // small round flush fittings (a stainless disc) at the lid ends
      const dsc = cyl(0.018, 0.018, 0.004, st, 12); dsc.position.set(cx + sg * (xb - xa) * 0.4, yC + 0.002, 0); parts.push(dsc);
    }
  }
  parts.push(box(0.012, 0.004, 0.95, seam, xm, yC + 0.002, 0), box(0.006, 0.004, 0.26, seam, xm, yL - 0.002, 0.34), box(0.006, 0.004, 0.26, seam, xm, yL - 0.002, -0.34)); // the fold seam
  for (const sg of [-1, 1]) parts.push(box(x1 - x0 - 0.02, 0.004, 0.006, seam, xm, yC + 0.001, sg * 0.2)); // the leaf hinge lines
  // hinges where the leaves meet the centre
  for (const z of [-0.2, 0.2]) {
    for (const x of [x0 + 0.35, xc, x1 - 0.35]) parts.push(rbox(0.07, 0.01, 0.045, 0.004, st, x, top + 0.023, z));
  }
  for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [-0.43, 0.43]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 18), st); r.rotation.x = Math.PI / 2; r.position.set(x, top + 0.09, z); parts.push(r);
    parts.push(line3([x, top, z * 0.86], [x, top + 0.09, z * 0.92], 0.005, st));
  }
  // grab rails: an arch at each end (the aft one over the plotter)
  const arch = (x, h, w) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    [x, top, -w], [x, top + h * 0.8, -w * 0.98], [x, top + h, -w * 0.75], [x, top + h, w * 0.75], [x, top + h * 0.8, w * 0.98], [x, top, w]].map(p => new THREE.Vector3(...p))), 30, 0.016, 8), st);
  parts.push(arch(x1 - 0.04, 0.24, 0.2), arch(x0 + 0.05, 0.4, 0.28));
  // the plotter: a white pod, its screen facing aft to the helm
  const pod = rbox(0.12, 0.3, 0.46, 0.03, white, x0 + 0.12, top + 0.19, 0); pod.rotation.z = -0.12; parts.push(pod);
  const screen = mat(0xffffff, { rough: 0.25, shade: 1 }); screen.map = instrumentsTex();
  const [u0, v0, u1, v1] = ATLAS.plotter, pg = new THREE.PlaneGeometry(0.38, 0.22), uv = pg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? 1 - v0 : 1 - v1);
  const sc = new THREE.Mesh(pg, screen); sc.rotation.set(0, -Math.PI / 2, 0); sc.rotateX(-0.12);
  sc.position.set(x0 + 0.05, top + 0.2, 0); parts.push(sc);
  return part(bake(group(...parts)), { id: 'mesa-cockpit', name: 'Mesa del cockpit', layer: 'cubierta', src: 'fotos',
    info: 'Mesa de teca clara con las alas abiertas, tapas con argollas para guardar cosas, posavasos en las esquinas y una baranda en cada punta. En la punta de popa, mirando a las ruedas, el plotter Raymarine (en las fotos).' });
}
const line3 = (a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), c = cyl(r, r, A.distanceTo(B), m, 6); c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return c; };

// The coachroof at x: half widths at its base and at its top, and the height of the top on the centreline.
export function coachAt(x) {
  const s = (x - S.coachroofFrom) / (S.coachroofTo - S.coachroofFrom);
  const front = s < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2));
  const wb = Math.max(0.001, Math.min(1.82, halfBeam(tOf(x)) - 0.6) * front), wt = Math.max(0.001, wb - 0.16 * front);
  const h = S.coachroofHeight * (1 - 0.85 * Math.pow(smooth(0.5, 1, s), 0.9)) * (s > 0.97 ? 0.4 : 1);
  return { wb, wt, top: deckY(x, 0) + h, roofY: (z) => deckY(x, 0) + h + 0.05 * (1 - (z / wt) ** 2) };
}

function buildCoachroof() {
  const NS = 40;
  const rows = [];
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, x = lerp(S.coachroofFrom, S.coachroofTo, s);
    const { wb, wt, top: yTop } = coachAt(x), front = s < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2));
    const yb = deckY(x, wb);
    const row = [];
    const sideFr = [0, 0.22, 0.82, 1];
    const sideP = (sg, f) => new THREE.Vector3(x, lerp(yb, yTop - 0.04, f), sg * lerp(wb, wt, f));
    for (const f of sideFr) row.push(sideP(-1, f));
    for (let k = 1; k < 8; k++) { const z = -wt + 2 * wt * k / 8; row.push(new THREE.Vector3(x, yTop + 0.05 * (1 - (z / wt) ** 2), z)); }
    for (const f of [...sideFr].reverse()) row.push(sideP(1, f));
    rows.push(row);
  }
  const nc = rows[0].length;
  const geo = loft(rows, { flip: true, matOf: (i, j) => {
    const s = i / NS;
    const sideGlass = (j === 1 || j === nc - 3) && s > 0.06 && s < 0.86;
    const frontGlass = j >= 4 && j <= nc - 6 && s > 0.6 && s < 0.88;
    return sideGlass || frontGlass ? 1 : j >= 4 && j <= nc - 6 ? 2 : 0;
  } });
  vertexUV(geo, 0.3);
  // smooth white sides, non-skid on top (material 2), glass
  const roof = new THREE.Mesh(geo, [mat(COLORS.coachroof, { rough: 0.35, shade: 1 }), mat(COLORS.glass, { rough: 0.06, metal: 0.4 }),
    texMat(nonSkidTex(), COLORS.coachroof, 0.3, { rough: 0.85, shade: 1 })]);
  // aft face with the companionway opening
  const aft = new THREE.Mesh(fan(rows[0], false), mat(COLORS.coachroof, { rough: 0.35, side: THREE.DoubleSide, shade: 1 }));
  const comp = box(0.03, 0.9, 0.82, mat(0x2a2016, { rough: 0.3, opacity: 0.85 }), S.coachroofFrom - 0.02, 1.38, 0);
  // flush deck hatches: aluminium frames, smoked lenses, black handles (photos 3 and 4). Laid on the roof's
  // slope and crown, and on the foredeck's camber.
  const HM = { alu: mat(0xc3c8cc, { metal: 0.75, rough: 0.3 }), lens: mat(0x2c1f2b, { rough: 0.06, metal: 0.35 }), black: mat(0x1c1c1e, { rough: 0.6 }) };
  const hatches = [];
  const place = (h, x, y, z, yAt) => {
    const e = 0.05;
    h.rotation.order = 'ZXY';
    h.rotation.z = Math.atan2(yAt(x + e, z) - yAt(x - e, z), 2 * e);
    h.rotation.x = -Math.atan2(yAt(x, z + e) - yAt(x, z - e), 2 * e);
    h.position.set(x, y, z); hatches.push(h);
  };
  const roofAt = (x, z) => coachAt(x).roofY(z);
  const rh = (x, z, w, d) => place(hatch(w, d, HM), x, roofAt(x, z) + 0.004, z, roofAt);
  rh(7.6, 0, 1.0, 1.1); rh(8.9, -0.55, 0.7, 0.7); rh(8.9, 0.55, 0.7, 0.7); rh(10.0, -0.75, 0.6, 0.45); rh(10.0, 0.75, 0.6, 0.45);
  const fh = (x, z, w, o) => place(hatch(w, w, HM, o), x, deckY(x, z) + 0.006, z, deckY);
  fh(12.9, -0.45, 0.5); fh(12.9, 0.45, 0.5); fh(13.9, -0.4, 0.55); fh(13.9, 0.4, 0.55); fh(15.6, 0.15, 0.75, { strips: true });
  return part(group(roof, aft, comp, bake(group(...hatches))), { id: 'superestructura', name: 'Superestructura (techo de la cabina)', layer: 'cubierta', src: 'fotos',
    info: 'El techo del salón, con las ventanas largas que lo rodean (salón "elevado" con vista casi de 360°), antideslizante arriba, y escotillas planas con marco de aluminio y acrílico ahumado. La entrada a la cabina es por la escala del centro, con puertas de acrílico.',
    label: [9.5, 2.35, 0] });
}

// ---- Keel and rudder ----
export function buildAppendages() {
  const iron = mat(0x2c2f33, { rough: 0.55, metal: 0.3, side: THREE.DoubleSide });
  const tK = tOf(S.keelLE - S.keelChordRoot / 2);
  const yTop = keelY(tK) + 0.15;
  const bulbY = -S.draft + S.bulbDiameter / 2;
  const fin = new THREE.Mesh(foil({ xLE: S.keelLE, yTop, span: yTop - bulbY, rootChord: S.keelChordRoot, tipChord: S.keelChordTip, thick: 0.13, sweep: 0.35 }), iron);
  // bulb: a teardrop along x, extending aft (L-shaped keel)
  const pts = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24; const r = S.bulbDiameter / 2 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.8); pts.push(new THREE.Vector2(Math.max(r, 0.001), u * S.bulbLength)); }
  const bg = new THREE.LatheGeometry(pts, 24); bg.rotateZ(Math.PI / 2);
  const bulb = new THREE.Mesh(bg, iron);
  const tipLE = S.keelLE - 0.35;
  bulb.position.set(tipLE + 0.45, bulbY, 0);
  bulb.scale.set(1, 1, 0.82);
  const keel = part(group(fin, bulb), { id: 'quilla', name: 'Quilla con bulbo', layer: 'apendices', src: 'fábrica',
    info: 'Quilla en forma de L con un bulbo de fierro fundido abajo: 6.100 kg de lastre que mantienen el barco derecho. Calado 2,50 m (había una versión corta de 2,10 m). La forma exacta es estimada.',
    label: [S.keelLE - 1, -1.6, 0] });

  const tR = tOf(S.rudderX);
  const ryTop = keelY(tR) + 0.08;
  const rLE = S.rudderX + 0.25 * S.rudderChord;
  const blade = new THREE.Mesh(foil({ xLE: rLE, yTop: ryTop, span: ryTop + S.rudderDepth, rootChord: S.rudderChord, tipChord: 0.62, thick: 0.12, sweep: 0.18 }), mat(COLORS.bottom, { rough: 0.6, side: THREE.DoubleSide }));
  const stock = cyl(0.06, 0.06, 1.1, mat(COLORS.metal, { metal: 0.8, rough: 0.3 }));
  stock.position.set(S.rudderX, ryTop + 0.5, 0);
  const rudder = part(group(blade, stock), { id: 'timon', name: 'Pala del timón', layer: 'apendices', src: 'estimado',
    info: 'Una sola pala de timón colgada (tipo "spade"). La mueven las dos ruedas del cockpit a través de cables y un cuadrante en la mecha.', label: [S.rudderX, -1.2, 0] });
  return [keel, rudder];
}
