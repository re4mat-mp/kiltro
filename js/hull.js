// Hull, transom with the garage door, deck, cockpit, coachroof, keel and rudder.
import * as THREE from 'three';
import { S, COLORS } from './specs.js';
import { L, halfBeam, keelY, sheerY, hullPoint, hullZAt, tOf, deckY, loft, fan, foil, mergeGeos, smooth, lerp } from './geom.js';
import { part, mat, box, cyl, group } from './parts.js';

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

  // Name on the transom, the steel band with the builder's name.
  const band = box(0.03, 0.05, 2 * halfBeam(0) * 0.92, mat(COLORS.metal, { metal: 0.9, rough: 0.25 }), -0.02, G.y1 + 0.07, 0);
  const name = namePlate('Kiltro'); name.position.set(-0.03, G.y1 - 0.18, 0.75);

  out.push(part(group(hull, transom, band, name), {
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

export function garageDims() { return { hw: 1.12, y0: 0.34, y1: 1.12, depth: 1.95 }; }

function namePlate(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#111'; g.font = 'italic 600 78px Georgia, serif'; g.textBaseline = 'middle';
  g.fillText(text, 10, 66);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.rotation.y = -Math.PI / 2;
  return m;
}

// ---- Garage door (folds down into a swim platform) and its steps ----
export function buildGarageDoor() {
  const G = garageDims();
  const h = G.y1 - G.y0;
  const door = new THREE.Group();
  const panel = box(0.07, h, 2 * G.hw, mat(COLORS.hull, { rough: 0.3 }), -0.035, h / 2, 0);
  door.add(panel);
  const teak = mat(COLORS.deck, { rough: 0.8 });
  for (let k = 0; k < 3; k++) door.add(box(0.16, 0.03, 1.1, teak, -0.11, 0.14 + k * 0.25, 0));
  const pivot = new THREE.Group(); pivot.position.set(0, G.y0, 0); pivot.add(door);
  pivot.userData.open = 0;
  pivot.userData.setOpen = (f) => { pivot.userData.open = f; door.rotation.z = f * Math.PI / 2; };
  // fixed teak strip at the very bottom of the transom
  const step = box(0.35, 0.04, 2 * G.hw + 0.2, teak, -0.12, G.y0 - 0.02, 0);
  return part(group(pivot, step), { id: 'porton', name: 'Portón de popa / plataforma de baño', layer: 'cubierta', src: 'fotos',
    info: 'El espejo de popa baja con un motor eléctrico: queda como plataforma de baño y abre el garaje donde va el bote auxiliar. En las fotos de Kiltro se ven sus tres escalones de teca. Prueba el botón "Abrir garaje".',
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
  const teak = mat(COLORS.deck, { rough: 0.85 });
  const white = mat(COLORS.nonSkid, { rough: 0.9 });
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
  const rail = [];
  for (const side of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 60; i++) { const x = L * i / 60; pts.push(new THREE.Vector3(x, sheerY(tOf(x)) + 0.03, side * hb(x))); }
    rail.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.022, 5), mat(0xdddddd, { rough: 0.4 })));
  }
  out.push(part(group(...pieces, ...rail), { id: 'cubierta', name: 'Cubierta', layer: 'cubierta', src: 'fotos',
    info: 'Pasillos laterales y proa en teca, y el centro de la cubierta de proa en blanco antideslizante, como en las fotos de Kiltro.', label: [13.5, 2.1, 0] }));

  // Cockpit well: floor, sides, benches, table.
  const floorY = 0.88;
  const yTop = (x, z) => deckY(x, z);
  const wellRows = [];
  const nx = 16;
  const sideWall = (sgn) => {
    const rows = [];
    for (let i = 0; i <= nx; i++) { const x = lerp(S.cockpitFrom, S.cockpitTo, i / nx); rows.push([new THREE.Vector3(x, floorY, sgn * cw), new THREE.Vector3(x, yTop(x, cw), sgn * cw)]); }
    return new THREE.Mesh(loft(rows, { flip: sgn > 0 }), mat(0xf4f4f2, { rough: 0.4, side: THREE.DoubleSide }));
  };
  const floor = box(S.cockpitTo - S.cockpitFrom, 0.04, 2 * cw, teak, (S.cockpitFrom + S.cockpitTo) / 2, floorY - 0.02, 0);
  const aftWall = box(0.04, yTop(S.cockpitFrom, 0) - floorY, 2 * cw, mat(0xf4f4f2), S.cockpitFrom, (floorY + yTop(S.cockpitFrom, 0)) / 2, 0);
  const cushion = mat(0x8c8273, { rough: 0.95 });
  const benchW = mat(0xf2f2ef, { rough: 0.5 });
  const benches = [];
  for (const s of [-1, 1]) {
    benches.push(box(2.6, 0.42, 0.55, benchW, 4.85, floorY + 0.21, s * (cw - 0.28)));
    benches.push(box(2.6, 0.07, 0.55, cushion, 4.85, floorY + 0.455, s * (cw - 0.28)));
    benches.push(box(0.7, 0.42, 0.9, benchW, 5.85, floorY + 0.21, s * (cw - 0.45)));
    benches.push(box(0.7, 0.07, 0.9, cushion, 5.85, floorY + 0.455, s * (cw - 0.45)));
    // small windows of the aft cabins in the cockpit sides (photo)
    benches.push(box(0.02, 0.18, 0.32, mat(COLORS.glass, { rough: 0.1 }), 3.9, floorY + 0.25, s * (cw - 0.565)).rotateY(Math.PI / 2));
  }
  const table = group(
    box(1.9, 0.05, 0.62, mat(0xb8a083, { rough: 0.7 }), 4.75, floorY + 0.72, 0),
    box(1.6, 0.66, 0.3, mat(0xb8a083, { rough: 0.7 }), 4.75, floorY + 0.36, 0),
  );
  out.push(part(group(floor, sideWall(-1), sideWall(1), aftWall, ...benches), { id: 'cockpit', name: 'Cockpit', layer: 'cubierta', src: 'fotos',
    info: 'Cockpit grande con bancas a los dos lados (cojines color topo), dos ruedas de timón atrás y la mesa de teca al medio. Por las ventanitas de los costados entra luz a las cabinas de popa.', label: [4.4, 1.6, 0] }));
  out.push(part(table, { id: 'mesa-cockpit', name: 'Mesa del cockpit', layer: 'cubierta', src: 'fotos',
    info: 'Mesa de teca con alas que se abren, y en su extremo de popa el plotter Raymarine (en las fotos).' }));

  out.push(buildCoachroof());
  return out;
}

function buildCoachroof() {
  const NS = 40, H = S.coachroofHeight;
  const rows = [];
  const glassRows = [];
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, x = lerp(S.coachroofFrom, S.coachroofTo, s);
    const front = s < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2));
    const wb = Math.max(0.001, Math.min(1.82, halfBeam(tOf(x)) - 0.6) * front);
    const wt = Math.max(0.001, wb - 0.16 * front);
    const h = H * (1 - 0.85 * Math.pow(smooth(0.5, 1, s), 0.9)) * (s > 0.97 ? 0.4 : 1);
    const yb = deckY(x, wb), yTop = deckY(x, 0) + h;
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
    return sideGlass || frontGlass ? 1 : 0;
  } });
  const roof = new THREE.Mesh(geo, [mat(COLORS.coachroof, { rough: 0.35 }), mat(COLORS.glass, { rough: 0.06, metal: 0.4 })]);
  // aft face with the companionway opening
  const aft = new THREE.Mesh(fan(rows[0], false), mat(COLORS.coachroof, { rough: 0.35, side: THREE.DoubleSide }));
  const comp = box(0.03, 0.9, 0.82, mat(0x2a2016, { rough: 0.3, opacity: 0.85 }), S.coachroofFrom - 0.02, 1.38, 0);
  // flush deck hatches (dark tinted, from the photos)
  const tint = mat(0x2b1f2a, { rough: 0.05, metal: 0.3 });
  const hatches = [];
  const hatch = (x, z, w, d) => { const y = deckY(x, 0) + H * (1 - 0.85 * Math.pow(smooth(0.5, 1, (x - S.coachroofFrom) / (S.coachroofTo - S.coachroofFrom)), 0.9)) + 0.06; const b = box(d, 0.025, w, tint, x, y, z); hatches.push(b); };
  hatch(7.6, 0, 1.0, 1.1); hatch(8.9, -0.55, 0.7, 0.7); hatch(8.9, 0.55, 0.7, 0.7); hatch(10.0, -0.75, 0.6, 0.45); hatch(10.0, 0.75, 0.6, 0.45);
  // foredeck hatches (two pairs + forepeak)
  const fhatch = (x, z, w) => { const b = box(w, 0.03, w, tint, x, deckY(x, z) + 0.03, z); hatches.push(b); };
  fhatch(12.9, -0.45, 0.5); fhatch(12.9, 0.45, 0.5); fhatch(13.9, -0.4, 0.55); fhatch(13.9, 0.4, 0.55); fhatch(15.6, 0.15, 0.75);
  return part(group(roof, aft, comp, ...hatches), { id: 'superestructura', name: 'Superestructura (techo de la cabina)', layer: 'cubierta', src: 'fotos',
    info: 'El techo del salón, con las ventanas largas que lo rodean (salón "elevado" con vista casi de 360°) y escotillas planas en el techo. La entrada a la cabina es por la escala del centro, con puertas de acrílico.',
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
