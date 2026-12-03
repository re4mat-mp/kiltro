// Walking around inside Kiltro, like a house tour: tap the floor to walk there, drag to look around, pinch (or
// the mouse wheel) to see more or less. Tapping a piece of furniture still opens its card.
// Movement stays on a walkable map of the floors (a 5 cm grid) built from the furniture itself the first time you
// go in: the hull, the bulkheads and anything between ankle and shoulder height block it, door openings let it
// through, and the step up into the saloon is just a change of floor height.
// Everything here (the map, the inner skin of the hull and deck, the warm lights) is made on the first entry, so
// the page loads exactly as before.
import * as THREE from 'three';
import { S, COLORS } from './specs.js';
import { halfBeam, hullZAt, tOf, deckY, sheerY, smooth, lerp, loft, keelY } from './geom.js';
import { hullStrip } from './hull.js';
import { mat, box, group, bake } from './parts.js';
import { oakTex } from './textures.js';

const hz = (x, y) => hullZAt(tOf(x), y);
const hb = (x) => halfBeam(tOf(x));
const EYE = 1.6, RADIUS = 0.16, SPEED = 1.25; // RADIUS: how close you get to walls and furniture

// Floors, aft to forward: [x0, x1, sole height]. The saloon is one step up from the galley and the owner's cabin.
const FLOORS = [[2.35, 6.25, S.aftSoleY], [6.25, 8.75, S.lowSoleY], [8.75, 12.4, S.soleY], [12.4, 15.28, S.lowSoleY + 0.05]];
export const floorAt = (x) => (FLOORS.find(f => x < f[1]) || FLOORS[3])[2];
// Bulkheads with the door openings you can walk through: [z centre, width]. The low hatch under the steps
// (engine room) and the forepeak door are not for walking. The one at 2.35 closes the aft cabins off from the
// garage, and is only built for this mode.
const WALLS = [[2.35, []], [6.25, [[-0.78, 0.58], [0.78, 0.58]]], [12.4, [[0.38, 0.62]]], [15.3, []]];
const AFT_SPLIT = 0.47; // the engine room between the two aft cabins: walls at z = ±0.47 under the cockpit
const COCKPIT_CEIL = 0.83; // underside of the cockpit floor, over the aft cabins

// The coachroof at x (same formulas as hull.js): half widths at its base and top, and the height of its top.
function coach(x) {
  const s = (x - S.coachroofFrom) / (S.coachroofTo - S.coachroofFrom);
  if (s < 0 || s > 1) return null;
  const front = s < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2));
  const wb = Math.max(0.001, Math.min(1.82, hb(x) - 0.6) * front), wt = Math.max(0.001, wb - 0.16 * front);
  const h = S.coachroofHeight * (1 - 0.85 * Math.pow(smooth(0.5, 1, s), 0.9)) * (s > 0.97 ? 0.4 : 1);
  return { wb, wt, top: deckY(x, 0) + h };
}
export function ceilingAt(x, z) {
  if (x >= S.cockpitFrom && x < S.coachroofFrom && Math.abs(z) < S.cockpitHalfWidth) return COCKPIT_CEIL;
  const c = coach(x);
  if (c && Math.abs(z) < c.wt) return c.top - 0.04;
  return deckY(x, z) - 0.03;
}
// Eye height: 1.6 m over the sole, lower where the ceiling is lower (under the cockpit you go crouched).
const eyeAt = (x, z) => Math.min(floorAt(x) + EYE, ceilingAt(x, z) - 0.15);

export function roomAt(x, z) {
  if (x < 6.25) return [`Cabina de popa ${z < 0 ? 'babor' : 'estribor'}`, 'Con su baño · techo bajo: arriba está el cockpit'];
  if (x < 8.75) return [z < -0.5 ? 'Cocina' : z > 0.5 ? 'Mesa de navegación' : 'Al pie de la escala'];
  if (x < 12.4) return ['Salón'];
  return ['Cabina del armador', 'Con su baño a estribor, al lado de la puerta'];
}

// ---------- The walkable map ----------
const G = { x0: 2.3, z0: -2.6, res: 0.05 };
G.nx = Math.ceil((15.35 - G.x0) / G.res); G.nz = Math.ceil(5.2 / G.res);
const cellX = (i) => G.x0 + (i + 0.5) * G.res, cellZ = (k) => G.z0 + (k + 0.5) * G.res;
const toI = (x) => Math.floor((x - G.x0) / G.res), toK = (z) => Math.floor((z - G.z0) / G.res);
const inGrid = (i, k) => i >= 0 && k >= 0 && i < G.nx && k < G.nz;

function buildGrid(parts, boat) {
  const { nx, nz } = G, block = new Uint8Array(nx * nz);
  const mark = (x0, x1, z0, z1) => {
    const i0 = Math.max(0, toI(x0)), i1 = Math.min(nx - 1, toI(x1)), k0 = Math.max(0, toK(z0)), k1 = Math.min(nz - 1, toK(z1));
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) block[i * nz + k] = 1;
  };
  // the hull, a little above the sole (it narrows toward the bottom), and the ends of the floors
  for (let i = 0; i < nx; i++) {
    const x = cellX(i), f = floorAt(x), wall = x < 2.35 || x > 15.28 ? 0 : hz(x, f + 0.05) - 0.03;
    for (let k = 0; k < nz; k++) if (Math.abs(cellZ(k)) > wall) block[i * nz + k] = 1;
  }
  // bulkheads, except their door openings
  for (const [x, doors] of WALLS) for (let k = 0; k < nz; k++) {
    const z = cellZ(k);
    if (doors.some(([zc, w]) => Math.abs(z - zc) < w / 2)) continue;
    mark(x - 0.03, x + 0.03, z, z);
  }
  mark(2.3, 6.25, -AFT_SPLIT, AFT_SPLIT);
  mark(S.mastX - 0.12, S.mastX + 0.12, -0.1, 0.1); // the keel-stepped mast comes down through the saloon
  // furniture: every triangle between ankle and shoulder height blocks the cells under it
  boat.updateMatrixWorld(true);
  const inv = boat.matrixWorld.clone().invert(), m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const p of parts) {
    const meta = p.userData.part;
    if (meta.layer !== 'interior' || meta.id === 'pisos' || meta.id === 'mamparos') continue;
    p.traverse(o => {
      if (!o.isMesh) return;
      m.multiplyMatrices(inv, o.matrixWorld);
      const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
      for (let t = 0; t < n; t += 3) {
        const v = (j) => idx ? idx.getX(t + j) : t + j;
        a.fromBufferAttribute(pos, v(0)).applyMatrix4(m); b.fromBufferAttribute(pos, v(1)).applyMatrix4(m); c.fromBufferAttribute(pos, v(2)).applyMatrix4(m);
        const f = floorAt((a.x + b.x + c.x) / 3);
        if (Math.min(a.y, b.y, c.y) > f + 1.15 || Math.max(a.y, b.y, c.y) < f + 0.06) continue;
        mark(Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x), Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z));
      }
    });
  }
  // keep a body's width away from all of it
  const free = new Uint8Array(nx * nz).fill(1), r = Math.round(RADIUS / G.res), offs = [];
  for (let di = -r; di <= r; di++) for (let dk = -r; dk <= r; dk++) if (di * di + dk * dk <= r * r) offs.push([di, dk]);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    if (!block[i * nz + k]) continue;
    for (const [di, dk] of offs) { const ii = i + di, kk = k + dk; if (inGrid(ii, kk)) free[ii * nz + kk] = 0; }
  }
  // only what you can reach from the foot of the companionway counts
  const reach = new Uint8Array(nx * nz), start = toI(ENTRY.x) * nz + toK(ENTRY.z), q = [start];
  reach[start] = 1;
  while (q.length) {
    const c0 = q.pop(), i = Math.floor(c0 / nz), k = c0 % nz;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, kk = k + dk, cc = ii * nz + kk;
      if (inGrid(ii, kk) && free[cc] && !reach[cc]) { reach[cc] = 1; q.push(cc); }
    }
  }
  return reach;
}

// A* over the grid, 8 neighbours, then string-pulled into a few straight legs.
function findPath(ok, from, to) {
  const { nz } = G, s = toI(from.x) * nz + toK(from.z), e = toI(to.x) * nz + toK(to.z);
  if (s === e) return [to];
  const gScore = new Float32Array(G.nx * nz).fill(Infinity), came = new Int32Array(G.nx * nz).fill(-1), closed = new Uint8Array(G.nx * nz);
  const ei = Math.floor(e / nz), ek = e % nz, h = (c) => Math.hypot(Math.floor(c / nz) - ei, (c % nz) - ek);
  const heap = [[h(s), s]]; gScore[s] = 0;
  const push = (it) => { heap.push(it); let n = heap.length - 1; while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = 2 * n + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
  while (heap.length) {
    const [, c] = pop();
    if (c === e) break;
    if (closed[c]) continue; closed[c] = 1;
    const i = Math.floor(c / nz), k = c % nz;
    for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
      if (!di && !dk) continue;
      const ii = i + di, kk = k + dk, cc = ii * nz + kk;
      if (!inGrid(ii, kk) || !ok[cc] || closed[cc]) continue;
      if (di && dk && (!ok[ii * nz + k] || !ok[i * nz + kk])) continue; // no corner cutting
      const g = gScore[c] + (di && dk ? Math.SQRT2 : 1);
      if (g < gScore[cc]) { gScore[cc] = g; came[cc] = c; push([g + h(cc), cc]); }
    }
  }
  if (came[e] < 0) return null;
  const cells = [];
  for (let c = e; c !== s && c >= 0; c = came[c]) cells.push(new THREE.Vector2(cellX(Math.floor(c / nz)), cellZ(c % nz)));
  cells.reverse(); cells[cells.length - 1] = new THREE.Vector2(to.x, to.z);
  // string pulling: from where we stand, jump to the farthest point still in a straight line of sight
  const out = []; let cur = new THREE.Vector2(from.x, from.z), j = 0;
  while (j < cells.length) {
    let far = j;
    for (let t = cells.length - 1; t > j; t--) if (sight(ok, cur, cells[t])) { far = t; break; }
    out.push(cells[far]); cur = cells[far]; j = far + 1;
  }
  return out;
}
function sight(ok, a, b) {
  const n = Math.ceil(a.distanceTo(b) / (G.res * 0.5));
  for (let s = 0; s <= n; s++) {
    const x = lerp(a.x, b.x, s / n), z = lerp(a.y, b.y, s / n), i = toI(x), k = toK(z);
    if (!inGrid(i, k) || !ok[i * G.nz + k]) return false;
  }
  return true;
}
function nearestOk(ok, x, z, maxR = 1.0) {
  const i0 = toI(x), k0 = toK(z), r = Math.round(maxR / G.res);
  let best = null, bd = Infinity;
  for (let i = i0 - r; i <= i0 + r; i++) for (let k = k0 - r; k <= k0 + r; k++) {
    if (!inGrid(i, k) || !ok[i * G.nz + k]) continue;
    const d = (i - i0) ** 2 + (k - k0) ** 2;
    if (d < bd) { bd = d; best = { x: cellX(i), z: cellZ(k) }; }
  }
  return bd <= r * r ? best : null;
}

// Where you land: the foot of the companionway, looking forward into the saloon.
const ENTRY = { x: 7.85, z: 0, yaw: 0, pitch: -0.12 };
const TOP = { x: 4.7, y: 2.3, z: 0 }; // in the cockpit, facing the companionway
const STEPS = { x: 7.0, y: 1.75, z: 0 }; // halfway down the steps

// ---------- The inside of the shell: headliner, inner skin of the coachroof, windows and hatches from inside ----------
function buildSkin(parts) {
  const lining = mat(0xefebe3, { rough: 0.9, side: THREE.DoubleSide });
  const glow = mat(0xdcecf6, { rough: 0.1, side: THREE.DoubleSide, extra: { emissive: 0xcfe4f2, emissiveIntensity: 0.55 } });
  const oak = mat(0xffffff, { rough: 0.5, side: THREE.DoubleSide }); oak.map = oakTex(); oak.userData.tile = 0.8;
  const patch = (x0, x1, zA, zB, yOf, nx = 30, nzz = 8) => {
    const rows = [];
    for (let i = 0; i <= nx; i++) {
      const x = lerp(x0, x1, i / nx), a = zA(x), b = zB(x), row = [];
      for (let j = 0; j <= nzz; j++) { const z = lerp(a, b, j / nzz); row.push(new THREE.Vector3(x, yOf(x, z), z)); }
      rows.push(row);
    }
    return new THREE.Mesh(loft(rows), lining);
  };
  const under = (x, z) => deckY(x, z) - 0.025;
  const wbOf = (x) => coach(Math.min(Math.max(x, S.coachroofFrom), S.coachroofTo)).wb;
  const cw = S.cockpitHalfWidth;
  const ceil = group(
    // over the aft cabins: the side decks, and a flat panel under the cockpit floor
    patch(2.35, S.cockpitTo, x => cw, x => hb(x), under, 12, 4), patch(2.35, S.cockpitTo, x => -hb(x), x => -cw, under, 12, 4),
    patch(2.35, S.cockpitTo, () => -cw, () => cw, () => COCKPIT_CEIL, 2, 2),
    // along the coachroof: the side decks outboard of it
    patch(S.cockpitTo, S.coachroofTo, x => wbOf(x), x => hb(x), under, 40, 4), patch(S.cockpitTo, S.coachroofTo, x => -hb(x), x => -wbOf(x), under, 40, 4),
    // forward: the whole foredeck
    patch(S.coachroofTo, 16.9, x => -hb(x), x => hb(x), under, 24, 12),
  );
  // the coachroof from inside: its own shape, lining where it is solid and a light tint where it is glass
  const roofPart = parts.find(p => p.userData.part.id === 'superestructura');
  const roof = roofPart.children[0];
  const liningIn = Object.assign(lining.clone(), { side: THREE.BackSide });
  // material groups as on the roof: solid sides, glass, the non-skid top (solid from inside)
  const roofIn = new THREE.Mesh(roof.geometry, [liningIn,
    mat(0xd6ecf7, { rough: 0.05, opacity: 0.1, side: THREE.BackSide, extra: { depthWrite: false } }), liningIn]);
  // hull windows: from inside they read as bright panes; deck hatches as skylights
  const panes = [];
  for (const side of [-1, 1]) {
    panes.push(hullStrip(7.3, 10.6, 1.08, 0.2, side, glow, { round: 8, off: -0.03 }));
    panes.push(hullStrip(12.6, 13.6, 1.18, 0.16, side, glow, { round: 8, off: -0.03 }));
    panes.push(hullStrip(13.9, 14.7, 1.24, 0.15, side, glow, { round: 8, off: -0.03 }));
  }
  for (const [x, z, w, d] of [[7.6, 0, 1.0, 1.1], [8.9, -0.55, 0.7, 0.7], [8.9, 0.55, 0.7, 0.7], [10.0, -0.75, 0.6, 0.45], [10.0, 0.75, 0.6, 0.45]]) {
    const c = coach(x);
    panes.push(box(d * 0.9, 0.01, w * 0.9, glow, x, c.top + 0.05 * (1 - (z / c.wt) ** 2) - 0.02, z));
  }
  for (const [x, z, w] of [[12.9, -0.45, 0.5], [12.9, 0.45, 0.5], [13.9, -0.4, 0.55], [13.9, 0.4, 0.55], [15.6, 0.15, 0.75]]) {
    panes.push(box(w * 0.85, 0.01, w * 0.85, glow, x, under(x, z) - 0.012, z));
  }
  // the bulkhead between the aft cabins and the garage, and the engine room walls between the two aft cabins
  const x = 2.35, pts = [], y0 = keelY(tOf(x)) + 0.02, sh = sheerY(tOf(x)) - 0.02;
  for (let i = 0; i <= 14; i++) { const y = lerp(sh, y0, i / 14); pts.push(new THREE.Vector2(-Math.max(0.02, hz(x, y) - 0.01), y)); }
  for (let i = 0; i <= 14; i++) { const y = lerp(y0, sh, i / 14); pts.push(new THREE.Vector2(Math.max(0.02, hz(x, y) - 0.01), y)); }
  pts.push(new THREE.Vector2(0, deckY(x, 0) - 0.03));
  const wg = new THREE.ShapeGeometry(new THREE.Shape(pts)); wg.rotateY(-Math.PI / 2);
  const aftWall = new THREE.Mesh(wg, oak); aftWall.position.x = x;
  const split = [];
  for (const s of [-1, 1]) split.push(box(6.25 - 2.35, COCKPIT_CEIL - S.aftSoleY, 0.03, oak, (2.35 + 6.25) / 2, (COCKPIT_CEIL + S.aftSoleY) / 2, s * AFT_SPLIT));
  // risers where the floors change height: the saloon step, the sill into the owner's cabin, the aft cabins' floor
  const risers = [[8.745, S.lowSoleY, S.soleY], [12.41, S.lowSoleY + 0.05, S.soleY], [6.25, S.lowSoleY, S.aftSoleY]]
    .map(([rx, y0, y1]) => box(0.02, y1 - y0, 2 * (hz(rx, y0) - 0.03), oak, rx, (y0 + y1) / 2, 0));
  const lid = bake(ceil), panesM = bake(group(...panes)), walls = bake(group(aftWall, ...split, ...risers));
  const skin = group(lid, roofIn, panesM, walls);
  skin.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.walkThrough = true; } });
  // the deck and the coachroof are one-sided, so the low sun shines straight through them into the cabins: the
  // lining throws the shade the real deck would (only while you are inside, so outside nothing changes)
  for (const o of [lid, roofIn, walls]) o.traverse(m => { if (m.isMesh) m.castShadow = true; });
  skin.name = 'walk-skin';
  return skin;
}

// ---------- The walk itself ----------
export function createWalk(ctx) {
  const { scene, boat, renderer, dom, PARTS, partOf, visibleDeep, select, hemi } = ctx;
  const cam = ctx.camera;
  const chip = document.getElementById('walkChip');
  const W = { active: false, busy: false };
  let ok = null, skin = null, lights = null, ring = null, floorPart = null, underRoof = [];
  const pos = new THREE.Vector3(ENTRY.x, 0, ENTRY.z); // boat coordinates; y is the eye
  let yaw = ENTRY.yaw, pitch = ENTRY.pitch, fov = 60, path = null, tween = null, room = '';
  const saved = {};

  function prepare() {
    if (ok) return;
    const t0 = performance.now();
    ok = buildGrid(PARTS, boat);
    skin = buildSkin(PARTS); boat.add(skin);
    // warm cabin lights, no shadows; they stay in the scene afterwards at zero, so going in again recompiles nothing
    lights = [[10.6, 1.75, 0], [7.7, 1.6, 0.2], [14.0, 1.35, 0], [4.6, 0.7, 1.15], [4.6, 0.7, -1.15]].map(([x, y, z]) => {
      const l = new THREE.PointLight(0xffd7a3, 0, 6, 2); l.position.set(x, y, z); boat.add(l); return l;
    });
    ring = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.2, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }));
    ring.visible = false; ring.renderOrder = 2; ring.raycast = () => {}; boat.add(ring);
    floorPart = PARTS.find(p => p.userData.part.id === 'pisos');
    // the white non-skid patch of the deck runs on under the coachroof, at the saloon's eye height: hidden while
    // inside (from the windows, the lining outboard of the coachroof is the same off-white)
    PARTS.find(p => p.userData.part.id === 'cubierta').traverse(o => { if (o.isMesh && o.material.color && o.material.color.getHex() === COLORS.nonSkid) underRoof.push(o); });
    W.buildMs = Math.round(performance.now() - t0);
  }

  function setLights(on) {
    for (const l of lights) l.intensity = on ? 3.2 : 0;
    // inside, the open sky no longer lights everything: less sky reflection, a warm fill from the cabin lights
    if (on) {
      Object.assign(saved, { sky: hemi.color.getHex(), ground: hemi.groundColor.getHex(), hi: hemi.intensity, exp: renderer.toneMappingExposure, env: scene.environmentIntensity });
      hemi.color.setHex(0xfff0dc); hemi.groundColor.setHex(0x7a6048); hemi.intensity = 0.7;
      renderer.toneMappingExposure = 1.0; scene.environmentIntensity = 0.35;
    } else if (saved.sky != null) {
      hemi.color.setHex(saved.sky); hemi.groundColor.setHex(saved.ground); hemi.intensity = saved.hi;
      renderer.toneMappingExposure = saved.exp; scene.environmentIntensity = saved.env;
    }
    skin.visible = on;
    for (const o of underRoof) o.visible = !on;
  }

  const qOf = (y, p) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p, -y - Math.PI / 2, 0, 'YXZ'));
  const boatQ = new THREE.Quaternion();
  function place(p, q) {
    boat.updateMatrixWorld(true);
    cam.position.copy(boat.localToWorld(p.clone()));
    boat.getWorldQuaternion(boatQ);
    cam.quaternion.copy(boatQ).multiply(q);
  }
  function camLocal() {
    boat.updateMatrixWorld(true);
    const p = boat.worldToLocal(cam.position.clone());
    boat.getWorldQuaternion(boatQ);
    return { p, q: boatQ.clone().invert().multiply(cam.quaternion.clone()) };
  }
  // tween in boat coordinates through a list of [position, yaw, pitch] stops
  function tweenTo(stops, ms, then) {
    const from = camLocal();
    tween = { from, stops, ms, start: performance.now(), then };
  }

  W.enter = async (opts = {}) => {
    if (W.active || W.busy) return;
    W.busy = true;
    showChip('Entrando…');
    prepare();
    pos.set(opts.x ?? ENTRY.x, 0, opts.z ?? ENTRY.z); pos.y = eyeAt(pos.x, pos.z);
    yaw = opts.yaw ?? ENTRY.yaw; pitch = opts.pitch ?? ENTRY.pitch;
    const wide = dom.clientWidth / dom.clientHeight < 1;
    fov = wide ? 80 : 62;
    setLights(true);
    // compile the shaders for the lights first (in parallel where the browser can), so the walk in does not stutter
    if (renderer.compileAsync) { try { await renderer.compileAsync(scene, cam); } catch (e) { /* fall back to compiling on the first frame */ } }
    W.active = true; W.busy = false; path = null;
    cam.near = 0.05; cam.fov = fov; cam.updateProjectionMatrix();
    if (opts.instant) { tween = null; place(pos, qOf(yaw, pitch)); }
    else tweenTo([[new THREE.Vector3(TOP.x, TOP.y, TOP.z), 0, -0.3, 1.0], [new THREE.Vector3(STEPS.x, STEPS.y, STEPS.z), 0, -0.3, 0.8], [pos.clone(), yaw, pitch, 0.7]], 0, null);
    room = ''; updateRoom(true);
  };

  W.exit = (then) => {
    if (!W.active || tween) return;
    path = null; ring.visible = false; select(null);
    tweenTo([[new THREE.Vector3(STEPS.x, STEPS.y, STEPS.z), Math.PI, 0.15, 0.8], [new THREE.Vector3(TOP.x, TOP.y, TOP.z), Math.PI, -0.1, 0.8]], 0, () => {
      W.active = false; setLights(false); chip.hidden = true;
      cam.near = 0.1; cam.fov = 42; cam.updateProjectionMatrix();
      then && then();
    });
  };

  function showChip(text, sub) {
    chip.hidden = false;
    chip.innerHTML = sub ? `${text}<small>${sub}</small>` : text;
  }
  let hintUntil = 0;
  function updateRoom(first) {
    const [name, sub] = roomAt(pos.x, pos.z);
    if (first) hintUntil = performance.now() + 6000;
    const hint = performance.now() < hintUntil ? 'Toca el piso para caminar · arrastra para mirar' : sub;
    const key = name + '|' + hint;
    if (key !== room) { room = key; showChip(name, hint); }
  }

  // ---------- Input ----------
  const pointers = new Map();
  let down = null, pinch0 = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const PASS = new Set(['pisos', 'mamparos', 'casco', 'ventanas-casco', 'cubierta', 'superestructura', 'cockpit']);
  function castAt(x, y, objects) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    return ray.intersectObjects(objects, true).filter(h => visibleDeep(h.object));
  }
  const local = (v) => { boat.updateMatrixWorld(true); return boat.worldToLocal(v.clone()); };
  function walkTo(x, z, maxR = 0.8) {
    const t = nearestOk(ok, x, z, maxR);
    if (!t) return false;
    const from = nearestOk(ok, pos.x, pos.z, 1.5) || { x: pos.x, z: pos.z };
    const p = findPath(ok, from, t);
    if (!p) return false;
    if (Math.hypot(from.x - pos.x, from.z - pos.z) > 0.02) p.unshift(new THREE.Vector2(from.x, from.z));
    path = p;
    ring.position.set(t.x, floorAt(t.x) + 0.012, t.z); ring.visible = true; ring.material.opacity = 0.9;
    return true;
  }
  function tap(x, y) {
    const hits = castAt(x, y, boat.children);
    if (!hits.length) return;
    const h = hits[0], p = partOf(h.object), id = p && p.userData.part.id;
    if (p && !PASS.has(id)) { select(p); return; }
    select(null);
    const l = local(h.point);
    if (id === 'pisos') { walkTo(l.x, l.z); return; }
    // a wall, a window or the ceiling: walk toward it, stopping short
    const me = new THREE.Vector2(pos.x, pos.z), d = new THREE.Vector2(l.x, l.z).sub(me), len = d.length();
    if (len < 0.3) return;
    const stop = me.addScaledVector(d.normalize(), Math.max(0, len - 0.45));
    walkTo(stop.x, stop.y, 1.0);
  }
  dom.addEventListener('pointerdown', (e) => {
    if (!W.active) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, yaw, pitch };
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), fov }; down && (down.moved = true); }
  });
  dom.addEventListener('pointermove', (e) => {
    if (!W.active) return;
    if (!pointers.has(e.pointerId)) { hover(e); return; }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2 && pinch0) {
      const [a, b] = [...pointers.values()];
      fov = THREE.MathUtils.clamp(pinch0.fov * pinch0.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 35, 90);
      cam.fov = fov; cam.updateProjectionMatrix(); return;
    }
    if (!down || tween) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 6) down.moved = true;
    if (!down.moved) return;
    // grab the view: the room follows the finger
    const k = THREE.MathUtils.degToRad(fov) / dom.clientHeight;
    yaw = down.yaw - dx * k; pitch = THREE.MathUtils.clamp(down.pitch + dy * k, -1.25, 1.15);
    W.looking = performance.now();
  });
  const up = (e) => {
    if (!W.active) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch0 = null;
    if (e.type === 'pointerup' && down && !down.moved && pointers.size === 0 && performance.now() - down.t < 700 && !tween) tap(e.clientX, e.clientY);
    if (pointers.size === 0) down = null;
  };
  dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up);
  dom.addEventListener('wheel', (e) => {
    if (!W.active) return;
    e.preventDefault();
    fov = THREE.MathUtils.clamp(fov * Math.exp(e.deltaY * 0.001), 35, 90); cam.fov = fov; cam.updateProjectionMatrix();
  }, { passive: false });
  // With a mouse, a ring on the floor shows where a click would take you.
  let lastHover = 0;
  function hover(e) {
    if (e.pointerType !== 'mouse' || tween || path || performance.now() - lastHover < 50) return;
    lastHover = performance.now();
    const h = castAt(e.clientX, e.clientY, [floorPart])[0];
    const l = h && local(h.point), c = l && nearestOk(ok, l.x, l.z, 0.15);
    ring.visible = !!c;
    if (c) { ring.position.set(l.x, floorAt(l.x) + 0.012, l.z); ring.material.opacity = 0.55; }
  }
  // Keyboard on a computer: arrows or WASD to walk and turn.
  const keys = new Set();
  window.addEventListener('keydown', (e) => { if (W.active && /^(Arrow|Key[WASD])/.test(e.code)) { keys.add(e.code); e.preventDefault(); } });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  const isOk = (x, z) => { const i = toI(x), k = toK(z); return inGrid(i, k) && ok[i * G.nz + k]; };

  // ---------- Every frame ----------
  W.update = (dt) => {
    if (tween) {
      const T = tween, el = performance.now() - T.start;
      let acc = 0, a = { p: T.from.p, q: T.from.q };
      for (let s = 0; s < T.stops.length; s++) {
        const [p, y, pt, sec] = T.stops[s], ms = sec * 1000, q = qOf(y, pt);
        if (el < acc + ms) {
          const k = (el - acc) / ms, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          place(a.p.clone().lerp(p, e), a.q.clone().slerp(q, e)); return;
        }
        acc += ms; a = { p, q };
      }
      place(a.p, a.q); tween = null;
      if (T.then) T.then();
      return;
    }
    if (!W.active) return;
    if (keys.size) {
      const turn = (keys.has('ArrowLeft') || keys.has('KeyA') ? -1 : 0) + (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0);
      const go = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
      yaw += turn * dt * 1.6;
      if (go) {
        path = null; ring.visible = false;
        const nx = pos.x + Math.cos(yaw) * go * SPEED * dt, nzz = pos.z + Math.sin(yaw) * go * SPEED * dt;
        if (isOk(nx, nzz)) { pos.x = nx; pos.z = nzz; } else if (isOk(nx, pos.z)) pos.x = nx; else if (isOk(pos.x, nzz)) pos.z = nzz;
      }
    }
    if (path) {
      const tgt = path[0], dx = tgt.x - pos.x, dz = tgt.y - pos.z, d = Math.hypot(dx, dz);
      let left = d; for (let i = 1; i < path.length; i++) left += path[i].distanceTo(path[i - 1]);
      const step = Math.min(d, Math.min(SPEED, 0.35 + left * 1.6) * dt);
      if (d > 1e-4) {
        pos.x += dx / d * step; pos.z += dz / d * step;
        // turn gently toward where you are going, unless you are looking around yourself
        if (d > 0.05 && (!W.looking || performance.now() - W.looking > 600)) {
          let da = Math.atan2(dz, dx) - yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
          yaw += da * Math.min(1, dt * 3.2);
        }
      }
      if (d - step < 1e-3) { path.shift(); if (!path.length) path = null; }
    }
    if (ring.visible && !path && ring.material.opacity > 0.6) ring.material.opacity -= dt * 0.8;
    if (ring.visible && ring.material.opacity <= 0.05) ring.visible = false;
    // eye height eases over the step and under the low ceilings
    const target = eyeAt(pos.x, pos.z);
    pos.y += (target - pos.y) * Math.min(1, dt * 7);
    place(pos, qOf(yaw, pitch));
    updateRoom();
  };

  W.state = () => ({ x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), z: +pos.z.toFixed(2), yaw: +yaw.toFixed(2), pitch: +pitch.toFixed(2), fov, room, path: path && path.length });
  W.walkTo = (x, z) => walkTo(x, z);
  W.tap = tap;
  // what is under a screen point (for checking a view): part id or 'skin', and where, in boat metres
  W.pick = (x, y) => castAt(x, y, boat.children).slice(0, 3).map(h => {
    const p = partOf(h.object), l = local(h.point);
    return [p ? p.userData.part.id : h.object.userData.walkThrough ? 'skin' : '?', +l.x.toFixed(2), +l.y.toFixed(2), +l.z.toFixed(2)].join(' ');
  });
  W.grid = () => ({ ok, G });
  return W;
}
