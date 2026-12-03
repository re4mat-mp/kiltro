// Scene, cameras, layers, exploded view, cuts, picking, labels and the guided tour.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { setupEnvironment } from './scene.js';
import { S, FACTS } from './specs.js';
import { L, fitInside, hullZAt, tOf } from './geom.js';
import { PARTS } from './parts.js';
import { buildHull, buildGarageDoor, buildDeck, buildAppendages } from './hull.js';
import { buildRig, buildSails, buildDeckGear } from './rig.js';
import { buildInterior } from './interior.js';
import { buildMachinery, buildRuns, buildTender } from './systems.js';
import { TOUR } from './tour.js';
import { createWalk } from './walk.js';

// ---------- Layers ----------
export const LAYERS = [
  { id: 'casco', name: 'Casco', on: true, lift: [0, 0, 0] },
  { id: 'apendices', name: 'Quilla y timón', on: true, lift: [0, -1.6, 0] },
  { id: 'cubierta', name: 'Cubierta', on: true, lift: [0, 3.2, 0] },
  { id: 'lonas', name: 'Bimini y capota', on: true, lift: [0, 5.4, 0] },
  { id: 'aparejo', name: 'Mástil y jarcia', on: true, lift: [0, 6.5, 0] },
  { id: 'velas', name: 'Velas', on: true, lift: [0, 6.5, 0] },
  { id: 'interior', name: 'Interior', on: true, lift: [0, 1.2, 0] },
  { id: 'motor', name: 'Motor y máquinas', on: true, lift: [0, 0.2, 0] },
  { id: 'electrico', name: 'Eléctrico', on: false, lift: [0, 0.4, 0] },
  { id: 'agua', name: 'Agua', on: false, lift: [0, 0.4, 0] },
  { id: 'combustible', name: 'Combustible', on: false, lift: [0, 0.4, 0] },
  { id: 'bote', name: 'Bote auxiliar', on: true, lift: [0, 0, 0] },
];
const INNER = new Set(['interior', 'motor', 'electrico', 'agua', 'combustible', 'bote']);
const COLOR_DOT = { electrico: '#d32f2f', agua: '#1e88e5', combustible: '#ef6c00' };

// ---------- Renderer ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(app.clientWidth, app.clientHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.localClippingEnabled = true;
app.appendChild(renderer.domElement);
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(app.clientWidth, app.clientHeight);
labelRenderer.domElement.className = 'labels';
app.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const env = setupEnvironment(scene, renderer);
const PAPER = new THREE.Color(0xf7f9fb);

const hemi = new THREE.HemisphereLight(0xdcebf7, 0x3d5566, 0.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffeed6, 3.0);
sun.position.copy(env.sunDir).multiplyScalar(40).add(new THREE.Vector3(L / 2, 0, 0)); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
sun.target.position.set(L / 2, 0, 0); scene.add(sun, sun.target);

// Water. The see-through sea gets a hole the shape of the hull at the waterline, so no water shows inside the boat.
{
  const ring = new THREE.Shape(); ring.absarc(L / 2, 0, 220, 0, Math.PI * 2, false);
  const hole = new THREE.Path(), N = 60, pts = [];
  for (let i = 0; i <= N; i++) { const x = 0.02 + (L - 0.04) * i / N, z = hullZAt(tOf(x), 0.02); if (z > 0.02) pts.push([x, z]); }
  pts.forEach(([x, z], i) => i ? hole.lineTo(x, z) : hole.moveTo(x, z));
  for (let i = pts.length - 1; i >= 0; i--) hole.lineTo(pts[i][0], -pts[i][1]);
  ring.holes.push(hole);
  env.glass.geometry.dispose(); env.glass.geometry = new THREE.ShapeGeometry(ring, 64); env.glass.position.set(0, 0, 0);
}
let waterOn = true;
function updateSea() {
  const inside = state.ghostHull || state.cutH != null || state.cutL || state.explode > 0.05 || camera.position.y < 0.3;
  env.setSea(!waterOn || state.plan ? 'none' : inside ? 'glass' : 'sea');
  // With the boat opened up, the low afternoon sun would leave the whole interior in the hull's shadow.
  const open = state.cutH != null || state.cutL || state.ghostHull;
  if (open !== hullShadowOff) {
    hullShadowOff = open;
    PARTS.filter(p => p.userData.part.id === 'casco').forEach(p => p.traverse(o => { if (o.isMesh) o.castShadow = !open; }));
  }
}
let hullShadowOff = false;

// ---------- Build the boat ----------
const floater = new THREE.Group(); floater.position.x = L / 2; scene.add(floater);
const boat = new THREE.Group(); boat.position.x = -L / 2; floater.add(boat);
const layerGroups = {};
for (const l of LAYERS) { const g = new THREE.Group(); g.name = l.id; g.visible = l.on; layerGroups[l.id] = g; boat.add(g); }

buildHull(); buildDeck(); buildAppendages(); buildRig(); buildDeckGear(); buildInterior(); buildMachinery(); buildRuns();
const door = buildGarageDoor();
const sails = buildSails();
const { tender } = buildTender();
for (const p of PARTS) layerGroups[p.userData.part.layer].add(p);
for (const id of ['interior', 'motor', 'agua', 'combustible', 'electrico']) fitInside(layerGroups[id]);
// Ink outlines for the drawings: shown only in plan mode, so the floor plan reads like a draughtsman's sheet.
const inkMat = new THREE.LineBasicMaterial({ color: 0x23313d });
const inkLines = [];
for (const id of ['interior', 'motor', 'bote', 'casco', 'apendices']) layerGroups[id].traverse(o => {
  if (!o.isMesh || o.geometry.type === 'TubeGeometry') return;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 35), inkMat);
  e.visible = false; e.raycast = () => {}; o.add(e); inkLines.push(e);
});

// Labels
const labelObjs = [];
for (const p of PARTS) {
  const m = p.userData.part;
  if (!m.label) continue;
  const el = document.createElement('div'); el.className = 'tag'; el.textContent = m.name;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); select(p); });
  const o = new CSS2DObject(el);
  // anchors are in boat coordinates; parts may be re-centred, so convert through the part's parent
  p.updateMatrixWorld(true);
  o.position.copy(p.worldToLocal(new THREE.Vector3(...m.label)));
  o.userData.layer = m.layer; o.userData.id = m.id;
  p.add(o);
  labelObjs.push(o);
}

// ---------- Cameras ----------
const persp = new THREE.PerspectiveCamera(42, app.clientWidth / app.clientHeight, 0.1, 12000);
const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, -200, 400);
let camera = persp;
let controls = makeControls(persp);
controls.target.set(L / 2 - 0.5, 3.6, 0); persp.position.copy(framed(new THREE.Vector3(L / 2 + 12, 3.4, 19), controls.target)); controls.update();

function makeControls(cam) {
  const c = new OrbitControls(cam, labelRenderer.domElement);
  c.enableDamping = true; c.dampingFactor = 0.08; c.maxDistance = 140; c.minDistance = 1.5;
  c.maxPolarAngle = Math.PI * 0.98;
  return c;
}

// ---------- State ----------
let tourIdx = -1;
const state = { explode: 0, cutH: null, cutL: false, sails: 'enrolladas', labels: true, garage: 0, plan: null, ghostHull: false };
const clipH = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
const clipL = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

function applyClipping() {
  const planes = [];
  if (state.cutH != null) { clipH.constant = state.cutH; planes.push(clipH); }
  if (state.cutL) planes.push(clipL);
  // Cut only the boat, never the coast or the sea.
  boat.traverse(o => {
    if (!o.material) return;
    for (const m of [].concat(o.material)) {
      const before = m.clippingPlanes ? m.clippingPlanes.length : 0;
      m.clippingPlanes = planes.length ? planes : null; m.clipShadows = true;
      if (before !== planes.length) m.needsUpdate = true;
    }
  });
  refreshLabels();
}

function applySails() {
  for (const p of PARTS) {
    if (p.userData.hoisted) p.visible = state.sails === 'izadas';
    if (p.userData.furled) p.visible = state.sails === 'enrolladas';
  }
  const boomPart = PARTS.find(p => p.userData.part.id === 'botavara');
  boomPart.userData.part.boom.rotation.y = state.sails === 'izadas' ? sails.boomAngle : 0;
}

function applyExplode() {
  const e = state.explode;
  for (const l of LAYERS) layerGroups[l.id].position.set(l.lift[0] * e, l.lift[1] * e, l.lift[2] * e);
  refreshLabels();
}

// Hull see-through: makes the hull, deck and coachroof glassy to look inside without cutting.
function applyGhost() {
  for (const id of ['casco', 'cubierta', 'superestructura', 'cockpit', 'porton']) {
    const p = PARTS.find(q => q.userData.part.id === id); if (!p) continue;
    p.traverse(o => {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (m.userData.baseOpacity == null) m.userData.baseOpacity = m.opacity;
        m.transparent = state.ghostHull || m.userData.baseOpacity < 1;
        m.opacity = state.ghostHull ? 0.16 : m.userData.baseOpacity;
        m.depthWrite = !state.ghostHull;
        m.needsUpdate = true;
      }
    });
  }
  refreshLabels();
}

// Garage door and tender animation (0 = closed, 1 = open and tender out on the water).
let garageTarget = 0;
function applyGarage(f) {
  const d = door.userData.part.door;
  const a = Math.min(1, f * 2);
  d.userData.setOpen(a);
  const b = Math.max(0, f * 2 - 1);
  const h = tender.userData.home;
  tender.position.set(h.x - b * 3.8, h.y + Math.sin(b * Math.PI) * 0.25 - b * (h.y - 0.25), h.z);
}

// ---------- Selection ----------
const raycaster = new THREE.Raycaster();
const ptr = new THREE.Vector2();
let selected = null;
const card = document.getElementById('card');

function partOf(o) { while (o && !o.userData.part) o = o.parent; return o; }
function visibleDeep(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

function highlight(p, on) {
  p.traverse(o => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m.emissive) continue;
      if (on) { if (m.userData.em == null) { m.userData.em = m.emissive.getHex(); m.userData.ei = m.emissiveIntensity; } m.emissive.setHex(0xffb347); m.emissiveIntensity = 0.32; }
      else if (m.userData.em != null) { m.emissive.setHex(m.userData.em); m.emissiveIntensity = m.userData.ei; m.userData.em = null; }
    }
  });
}

const SRC = { 'fábrica': 'Dato de fábrica', 'fotos': 'Sacado de las fotos de Kiltro', 'estimado': 'Forma estimada', 'ilustrativo': 'Ilustrativo: muestra cómo funciona' };
export function select(p) {
  if (selected) highlight(selected, false);
  selected = p;
  if (!p) { card.hidden = true; return; }
  highlight(p, true);
  const m = p.userData.part;
  card.hidden = false;
  card.innerHTML = `<button class="x" aria-label="Cerrar">×</button><h3>${m.name}</h3><p>${m.info}</p>
    <div class="src src-${m.src}">${SRC[m.src] || ''}</div>
    <div class="row"><button data-act="focus">Acercar</button><button data-act="solo">Ver sola</button>${m.door ? '<button data-act="garage">Abrir garaje</button>' : ''}</div>`;
  card.querySelector('.x').onclick = () => select(null);
  card.querySelector('[data-act=focus]').onclick = () => focusOn(p);
  card.querySelector('[data-act=solo]').onclick = () => solo(p);
  const g = card.querySelector('[data-act=garage]'); if (g) g.onclick = () => toggleGarage();
}

let soloPart = null;
function solo(p) {
  soloPart = soloPart === p ? null : p;
  for (const q of PARTS) q.visible = soloPart ? (q === soloPart) : true;
  if (!soloPart) applySails();
  else { soloPart.visible = true; let o = soloPart.parent; while (o && o !== scene) { o.visible = true; o = o.parent; } }
  document.getElementById('soloBar').hidden = !soloPart;
  if (soloPart) { document.getElementById('soloName').textContent = soloPart.userData.part.name; focusOn(soloPart); }
  else syncLayerVisibility();
}

function focusOn(p) {
  const box = new THREE.Box3().setFromObject(p);
  const c = box.getCenter(new THREE.Vector3());
  const r = Math.max(1.5, box.getSize(new THREE.Vector3()).length() * 0.75);
  const dir = camera.position.clone().sub(controls.target).normalize();
  flyTo(c.clone().addScaledVector(dir, r * 1.6), c);
}

labelRenderer.domElement.addEventListener('pointerdown', (e) => { ptr.downX = e.clientX; ptr.downY = e.clientY; });
labelRenderer.domElement.addEventListener('pointerup', (e) => {
  if (state.walking) return; // inside, walk.js decides between walking and opening a card
  if (Math.hypot(e.clientX - ptr.downX, e.clientY - ptr.downY) > 6) return;
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ptr, camera);
  const hits = raycaster.intersectObjects(boat.children, true).filter(h => visibleDeep(h.object) && !isClipped(h.point) && !(state.ghostHull && isGhost(h.object)));
  const p = hits.length ? partOf(hits[0].object) : null;
  select(p);
});
function isClipped(pt) { return renderer.clippingPlanes.some(pl => pl.distanceToPoint(pt) < 0); }
function isGhost(o) { const p = partOf(o); return p && ['casco', 'cubierta', 'superestructura', 'cockpit', 'porton'].includes(p.userData.part.id); }

// ---------- Camera moves ----------
let fly = null;
// On a tall phone screen the views are framed for width, so the camera steps back to keep the boat whole.
function framed(pos, target) {
  const aspect = app.clientWidth / app.clientHeight;
  const k = aspect >= 1 ? 1 : Math.min(2.2, Math.pow(1 / aspect, 0.85));
  return target.clone().add(pos.clone().sub(target).multiplyScalar(k));
}
function flyTo(pos, target, ms = 1100, frame = true) {
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: frame ? framed(pos, target) : pos.clone(), t1: target.clone(), start: performance.now(), ms };
}
// Phone in portrait: the inside views look from the stern toward the bow, so the boat runs up the screen.
const TALL_VIEWS = {
  salon: { p: [2.6, 14.5, 0.8], t: [10.0, -0.2, 0] },
  maquinas: { p: [-0.8, 11.5, 0.8], t: [6.2, -0.3, 0] },
  sistemas: { p: [-5, 15, 1.5], t: [8.8, -0.3, 0] },
  arriba: { p: [L / 2 - 14, 34, 0.01], t: [L / 2, 0, 0] },
};

const VIEWS = {
  general: { p: [L / 2 + 12, 3.4, 19], t: [L / 2 - 0.5, 3.6, 0] },
  perfil: { p: [L / 2, 1.9, 33], t: [L / 2, 5.5, 0] },
  proa: { p: [L + 21, 2.6, 9], t: [L / 2, 4.5, 0] },
  popa: { p: [-15, 2.2, 5], t: [2.5, 1.8, 0] },
  arriba: { p: [L / 2, 40, 0.01], t: [L / 2, 0, 0] },
  aparejo: { p: [S.mastX + 16, 2.5, 22], t: [S.mastX - 1, 10.5, 0] },
  cockpit: { p: [-1.5, 4.2, 2.6], t: [6, 1.4, 0] },
  salon: { p: [8.6, 8.2, 7.4], t: [10.2, 0, 0] },
  maquinas: { p: [3.2, 6.4, 6.2], t: [6.0, -0.3, 0] },
  bajo: { p: [5.5, -1.9, 13], t: [7.5, -1.1, 0] },
  sistemas: { p: [L / 2 - 1, 13, 9.5], t: [L / 2 - 0.5, -0.3, 0] },
};
let underMode = false;
export function view(name) {
  setPlan(null);
  underMode = name === 'bajo';
  const tall = app.clientWidth / app.clientHeight < 0.8 && TALL_VIEWS[name];
  const v = tall || VIEWS[name]; flyTo(new THREE.Vector3(...v.p), new THREE.Vector3(...v.t), 1100, !tall);
}

// ---------- Drawings (orthographic plans) ----------
const dims = new THREE.Group(); scene.add(dims); dims.visible = false;
function setPlan(kind) {
  const was = state.plan;
  state.plan = kind;
  document.body.classList.toggle('planmode', !!kind);
  for (const e of inkLines) e.visible = !!kind;
  if (!kind) {
    if (camera !== persp) { camera = persp; controls.dispose(); controls = makeControls(persp); controls.target.set(L / 2 - 0.5, 3.6, 0); persp.position.copy(framed(new THREE.Vector3(L / 2 + 12, 3.4, 19), controls.target)); }
    dims.traverse(o => { if (o.isCSS2DObject) o.element.remove(); }); dims.clear();
    dims.visible = false; scene.background = null; scene.fog.far = 9000; env.setScenery(true);
    if (was) { state.cutH = state.cutHUser ?? null; state.cutL = state.cutLUser ?? false; applyClipping(); }
    return;
  }
  camera = ortho; underMode = false; controls.dispose(); controls = makeControls(ortho); controls.enableRotate = false;
  const aspect = app.clientWidth / app.clientHeight;
  let w, h;
  if (kind === 'perfil') { h = 15; w = h * aspect; if (w < 11.5) { w = 11.5; h = w / aspect; } }
  else if (kind === 'corte') { w = 9.8; h = Math.max(w / aspect, 4.6); w = Math.max(w, h * aspect); }
  else { w = 9.8; h = w / aspect; if (h < 3.6) { h = 3.6; w = h * aspect; } }
  Object.assign(ortho, { left: -w, right: w, top: h, bottom: -h }); ortho.zoom = 1; ortho.updateProjectionMatrix();
  scene.background = PAPER; scene.fog.far = 1e6; env.setScenery(false); floater.rotation.set(0, 0, 0); floater.position.y = 0;
  if (kind === 'planta') {
    ortho.up.set(0, 0, -1); ortho.position.set(L / 2, 60, 0); controls.target.set(L / 2, 0, 0);
    state.cutH = 0.8; state.cutL = false;
  } else if (kind === 'perfil') {
    ortho.up.set(0, 1, 0); ortho.position.set(L / 2, 8, 60); controls.target.set(L / 2, 8, 0);
    state.cutH = null; state.cutL = false;
  } else if (kind === 'corte') {
    ortho.up.set(0, 1, 0); ortho.position.set(L / 2, 0.3, 60); controls.target.set(L / 2, 0.3, 0);
    state.cutH = null; state.cutL = true;
  }
  controls.update(); applyClipping(); buildDims(kind);
}

function dimLine(a, b, text, off) {
  const mat = new THREE.LineBasicMaterial({ color: 0x0d2a44 });
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), O = new THREE.Vector3(...off);
  const g = new THREE.BufferGeometry().setFromPoints([A, A.clone().add(O), A.clone().add(O), B.clone().add(O), B.clone().add(O), B]);
  const ln = new THREE.LineSegments(g, mat);
  const el = document.createElement('div'); el.className = 'dim'; el.textContent = text;
  const lab = new CSS2DObject(el); lab.position.copy(A.clone().add(B).multiplyScalar(0.5).add(O));
  const grp = new THREE.Group(); grp.add(ln, lab); return grp;
}
function buildDims(kind) {
  dims.traverse(o => { if (o.isCSS2DObject) o.element.remove(); });
  dims.clear(); dims.visible = true;
  if (kind === 'planta') {
    dims.add(dimLine([0, 3, -2.5], [L, 3, -2.5], 'Eslora de casco 17,28 m', [0, 0, -0.9]));
    dims.add(dimLine([-0.9, 3, -2.5], [-0.9, 3, 2.5], 'Manga 5,00 m', [0, 0, 0]));
    for (const [x, z, t] of [[14.0, 0, 'Cabina del armador'], [10.8, 0, 'Salón'], [7.7, -1.3, 'Cocina'], [7.8, 1.4, 'Navegación'], [3.6, -1.4, 'Cabina popa babor'], [3.6, 1.4, 'Cabina popa estribor'], [16.3, 0, 'Pique'], [1.0, 0, 'Garaje']]) {
      const el = document.createElement('div'); el.className = 'room'; el.textContent = t; const o = new CSS2DObject(el); o.position.set(x, 1.2, z); dims.add(o);
    }
  } else if (kind === 'perfil') {
    dims.add(dimLine([0, -3.2, 0], [L, -3.2, 0], 'Eslora de casco 17,28 m', [0, -0.4, 0]));
    dims.add(dimLine([-1.2, 0, 0], [-1.2, S.mastAboveWL, 0], 'Mástil 24,2 m sobre el agua', [-0.6, 0, 0]));
    dims.add(dimLine([L + 1, 0, 0], [L + 1, -S.draft, 0], 'Calado 2,50 m', [0.5, 0, 0]));
  } else if (kind === 'corte') {
    dims.add(dimLine([0, -2.9, 0], [L, -2.9, 0], '17,28 m', [0, -0.3, 0]));
  }
}

// ---------- UI wiring ----------
function syncLayerVisibility() {
  for (const l of LAYERS) layerGroups[l.id].visible = l.on;
  refreshLabels();
  applySails();
}
function refreshLabels() {
  const inside = state.ghostHull || state.cutH != null || state.cutL || state.explode > 0.25 || !!state.plan;
  // In an outside step of the tour, only the part being explained keeps its label.
  const focus = !inside && state.focusLabel;
  const show = state.labels || tourIdx >= 0;
  // walking inside, the names would float through the walls: tapping a piece shows its card instead
  for (const o of labelObjs) o.visible = show && (!INNER.has(o.userData.layer) || inside) && !(state.plan) && !state.walking && (!focus || o.userData.id === focus);
}

function buildUI() {
  const box = document.getElementById('layers');
  box.innerHTML = '';
  for (const l of LAYERS) {
    const id = 'ly-' + l.id;
    const lab = document.createElement('label');
    lab.innerHTML = `<input type="checkbox" id="${id}" ${l.on ? 'checked' : ''}><span class="dot" style="background:${COLOR_DOT[l.id] || 'transparent'}"></span>${l.name}`;
    lab.querySelector('input').onchange = (e) => { l.on = e.target.checked; syncLayerVisibility(); };
    box.appendChild(lab);
  }
  const facts = document.getElementById('facts');
  facts.innerHTML = FACTS.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('');

  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => view(b.dataset.view));
  document.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => setPlan(state.plan === b.dataset.plan ? null : b.dataset.plan));
  const ex = document.getElementById('explode');
  ex.oninput = () => { state.explode = +ex.value; applyExplode(); };
  const cut = document.getElementById('cut');
  cut.oninput = () => { const v = +cut.value; state.cutHUser = v >= 3.9 ? null : v; if (!state.plan) { state.cutH = state.cutHUser; applyClipping(); } };
  document.getElementById('cutL').onchange = (e) => { state.cutLUser = e.target.checked; if (!state.plan) { state.cutL = e.target.checked; applyClipping(); } };
  document.getElementById('ghost').onchange = (e) => { state.ghostHull = e.target.checked; applyGhost(); };
  document.getElementById('labelsOn').onchange = (e) => { state.labels = e.target.checked; syncLayerVisibility(); };
  document.getElementById('sailsOn').onchange = (e) => { state.sails = e.target.checked ? 'izadas' : 'enrolladas'; applySails(); };
  document.getElementById('waterOn').onchange = (e) => { waterOn = e.target.checked; };
  document.getElementById('garageBtn').onclick = toggleGarage;
  document.getElementById('soloExit').onclick = () => solo(soloPart);
  document.getElementById('panelToggle').onclick = () => document.body.classList.toggle('panel-open');
  document.getElementById('tourBtn').onclick = () => startTour();
  document.getElementById('helpBtn').onclick = () => document.getElementById('help').hidden = false;
  document.querySelectorAll('[data-walk]').forEach(b => b.onclick = () => enterWalk({ deck: b.dataset.walk === 'deck' }));
  document.getElementById('walkExit').onclick = exitWalk;
  document.getElementById('walkSwitch').onclick = () => walk.toggle();
  document.getElementById('helpClose').onclick = () => document.getElementById('help').hidden = true;
  syncLayerVisibility();
}

function toggleGarage() { garageTarget = garageTarget > 0.5 ? 0 : 1; }

// ---------- Tour ----------
const tourBox = document.getElementById('tour');
function startTour() { tourIdx = 0; document.body.classList.add('touring'); showStep(); }
function showStep() {
  const st = TOUR[tourIdx];
  if (!st) { tourBox.hidden = true; return; }
  tourBox.hidden = false;
  setPlan(st.plan || null);
  // layers
  for (const l of LAYERS) l.on = st.layers ? st.layers.includes(l.id) : l.on;
  document.querySelectorAll('#layers input').forEach((inp, i) => inp.checked = LAYERS[i].on);
  state.explode = st.explode ?? 0; document.getElementById('explode').value = state.explode; applyExplode();
  state.ghostHull = !!st.ghost; document.getElementById('ghost').checked = state.ghostHull; applyGhost();
  if (st.sails) { state.sails = st.sails; document.getElementById('sailsOn').checked = st.sails === 'izadas'; }
  if (!st.plan) { state.cutH = st.cutH ?? null; state.cutL = !!st.cutL; applyClipping(); }
  garageTarget = st.garage ?? 0;
  syncLayerVisibility();
  if (st.view) view(st.view);
  if (st.cam) flyTo(new THREE.Vector3(...st.cam.p), new THREE.Vector3(...st.cam.t));
  select(st.select ? PARTS.find(p => p.userData.part.id === st.select) : null);
  state.focusLabel = st.select || null; refreshLabels();
  tourBox.innerHTML = `<div class="step">${tourIdx + 1} / ${TOUR.length}</div><h3>${st.title}</h3><p>${st.text}</p>
    <div class="row"><button id="tPrev" ${tourIdx === 0 ? 'disabled' : ''}>← Atrás</button><button id="tExit">Salir</button><button id="tNext" class="primary">${tourIdx === TOUR.length - 1 ? 'Terminar' : 'Siguiente →'}</button></div>`;
  document.getElementById('tPrev').onclick = () => { tourIdx--; showStep(); };
  document.getElementById('tNext').onclick = () => { tourIdx++; if (tourIdx >= TOUR.length) endTour(); else showStep(); };
  document.getElementById('tExit').onclick = endTour;
}
function endTour() {
  tourIdx = -1; document.body.classList.remove('touring'); tourBox.hidden = true; select(null); setPlan(null); state.focusLabel = null;
  for (const l of LAYERS) l.on = !['electrico', 'agua', 'combustible'].includes(l.id);
  document.querySelectorAll('#layers input').forEach((inp, i) => inp.checked = LAYERS[i].on);
  state.explode = 0; document.getElementById('explode').value = 0; applyExplode();
  state.ghostHull = false; document.getElementById('ghost').checked = false; applyGhost();
  state.cutH = null; state.cutL = false; applyClipping(); garageTarget = 0; syncLayerVisibility(); view('general');
}

// ---------- Walking on deck and inside ----------
const walk = createWalk({ scene, boat, renderer, dom: labelRenderer.domElement, PARTS, partOf, visibleDeep, select, hemi, camera: persp, ocean: env.ocean });
let panelWasOpen = false;
function enterWalk(opts = {}) {
  if (walk.active || walk.busy) return;
  // leave whatever was going on: the tour, a part on its own, a drawing, cuts, the exploded view
  if (tourIdx >= 0) { tourIdx = -1; document.body.classList.remove('touring'); tourBox.hidden = true; }
  if (soloPart) solo(soloPart);
  select(null); setPlan(null); fly = null; underMode = false;
  for (const l of LAYERS) l.on = !['electrico', 'agua', 'combustible'].includes(l.id);
  document.querySelectorAll('#layers input').forEach((inp, i) => inp.checked = LAYERS[i].on);
  state.explode = 0; document.getElementById('explode').value = 0; applyExplode();
  state.ghostHull = false; document.getElementById('ghost').checked = false; applyGhost();
  state.cutH = state.cutHUser = null; state.cutL = state.cutLUser = false;
  document.getElementById('cut').value = 4; document.getElementById('cutL').checked = false; applyClipping();
  garageTarget = 0; state.focusLabel = null; state.walking = true; syncLayerVisibility();
  panelWasOpen = document.body.classList.contains('panel-open');
  document.body.classList.add('walking'); document.body.classList.remove('panel-open');
  controls.enabled = false;
  walk.enter(opts);
}
function exitWalk() {
  walk.exit(() => {
    state.walking = false; document.body.classList.remove('walking'); env.ocean.position.y = 0;
    if (panelWasOpen) document.body.classList.add('panel-open');
    // hand the camera back to the orbit controls where it stands (at the hatch), then step out to the cockpit
    controls.enabled = true;
    controls.target.copy(camera.position).add(new THREE.Vector3(0, 0, -3).applyQuaternion(camera.quaternion));
    refreshLabels(); view('cockpit');
  });
}

// ---------- Loop ----------
const clock = new THREE.Clock();
let garageF = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (fly && !walk.active) {
    const k = Math.min(1, (performance.now() - fly.start) / fly.ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e);
    if (k >= 1) fly = null;
  }
  if (Math.abs(garageF - garageTarget) > 1e-3) { garageF += Math.sign(garageTarget - garageF) * Math.min(Math.abs(garageTarget - garageF), dt * 0.35); applyGarage(garageF); }
  document.getElementById('garageBtn').textContent = garageTarget > 0.5 ? 'Cerrar garaje' : 'Abrir garaje';
  updateSea(); env.update(dt);
  if (!state.plan) env.setUnder(camera.position.y < -0.05);
  if (!state.plan) {
    // gentle swell: heave, roll and pitch about the middle of the boat
    // (inside, a softer roll: the view moves with the boat)
    const t = clock.elapsedTime, k = state.explode > 0.05 || state.cutH != null || state.cutL || walk.active ? 0.3 : 1;
    floater.position.y = 0.05 * Math.sin(t * 0.7) * k;
    floater.rotation.x = 0.016 * Math.sin(t * 0.55) * k;
    floater.rotation.z = 0.006 * Math.sin(t * 0.8 + 1) * k;
  }
  if (walk.active) walk.update(dt);
  else {
    // stay above the sea, except when you chose to look under water
    if (camera === persp && !underMode && camera.position.y < 0.6) camera.position.y = 0.6;
    controls.update();
  }
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  const w = app.clientWidth, h = app.clientHeight;
  persp.aspect = w / h; persp.updateProjectionMatrix();
  renderer.setSize(w, h); labelRenderer.setSize(w, h);
  if (state.plan) setPlan(state.plan);
});

function skyTexture() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#3f7fc4'); gr.addColorStop(0.55, '#a9d0ee'); gr.addColorStop(1, '#e8f2f8');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

if (new URLSearchParams(location.search).has('shot')) document.body.classList.add('shot');
if (window.innerWidth < 700) {
  // A phone: the panel starts closed and the part names start hidden, so the boat is not buried in labels.
  document.body.classList.remove('panel-open');
  state.labels = false; document.getElementById('labelsOn').checked = false; refreshLabels();
}
buildUI();
applySails();
frame();
if (location.hash === '#tour') startTour();
{
  // Review hooks for screenshots: ?step=7 opens that tour step, ?cam=px,py,pz,tx,ty,tz places the camera.
  const q = new URLSearchParams(location.search);
  if (q.has('step')) { startTour(); tourIdx = Math.min(TOUR.length, +q.get('step')) - 1; showStep(); }
  if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); fly = null; camera.position.set(c[0], c[1], c[2]); controls.target.set(c[3], c[4], c[5]); controls.update(); }
  if (q.has('fov')) { persp.fov = +q.get('fov'); persp.updateProjectionMatrix(); } // ?fov=70 to match a phone photo
  if (q.has('shot') && q.has('step')) select(null);
  // ?walk goes straight inside, ?deck onto the deck; =x,z,yaw,pitch stands you at that spot (boat metres, radians)
  for (const key of ['walk', 'deck']) if (q.has(key)) {
    const w = (q.get(key) || '').split(',').filter(Boolean).map(Number);
    enterWalk(Object.assign({ instant: true, deck: key === 'deck' }, w.length ? { x: w[0], z: w[1], yaw: w[2], pitch: w[3] } : {}));
  }
}
window.__boat = { walk, enterWalk, exitWalk, PARTS, view, setPlan, select, state, scene, camera: () => camera, layerGroups, applyGarage, toggleGarage, startTour, renderer, ready: performance.now() };
document.getElementById('loading').remove();
