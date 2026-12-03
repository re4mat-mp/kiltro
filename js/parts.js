// Part registry and material factory. Every clickable piece is registered with what it is,
// which layer it belongs to and where its shape comes from.
import * as THREE from 'three';
import { metalEnvTex } from './textures.js';

export const PARTS = [];

// meta: { id, name, layer, info, src, label?: [x,y,z] anchor for the floating name }
export function part(obj, meta) {
  obj.userData.part = meta;
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  PARTS.push(obj);
  return obj;
}

export function mat(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.0,
    side: o.side ?? THREE.FrontSide, transparent: o.opacity != null, opacity: o.opacity ?? 1, ...(o.extra || {}) });
  // Stainless and chrome reflect a neutral grey studio with light and dark streaks, not the blue sky dome.
  if ((o.metal ?? 0) >= 0.5) m.envMap = metalEnvTex();
  if (o.shade) shade(m);
  return m;
}

// Soft shade under the bimini, for the exterior materials: no light, no shadow map. A fragment whose world
// position is inside the canopy's footprint (x 1.9-6.6, to the sprayhood, |z| < 1.95, below the canopy at y 2.9) gets its lit colour
// multiplied by `k`, with soft edges. Also a cheap ambient occlusion low in the cockpit well (the floor round the
// bench bases and the table foot) and where the cushions meet the benches (y 1.30). 0 draw calls, one shared program.
export function shade(m, k = 0.62) {
  if (m.userData.shaded) return m; m.userData.shaded = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', 'varying vec3 vShW;\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vShW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', 'varying vec3 vShW;\n#include <common>')
      .replace('#include <opaque_fragment>', `{
        float ax = smoothstep(1.85, 2.25, vShW.x) * (1.0 - smoothstep(6.6, 7.1, vShW.x));
        float az = 1.0 - smoothstep(1.5, 1.95, abs(vShW.z));
        float ay = 1.0 - smoothstep(2.35, 2.9, vShW.y);
        float inB = ax * az * ay;
        float well = step(abs(vShW.z), 1.6) * ax;
        float tf = max(abs(vShW.x - 4.75) - 0.75, abs(vShW.z) - 0.14);
        float ao = mix(0.72, 1.0, smoothstep(0.0, 0.3, tf)) * mix(0.85, 1.0, smoothstep(0.88, 1.2, vShW.y));
        float seat = 1.0 - step(0.9, abs(vShW.z)) * step(1.306, vShW.y) * 0.2 * (1.0 - smoothstep(1.306, 1.37, vShW.y));
        outgoingLight *= mix(vec3(1.0), vec3(${(k*1.07).toFixed(3)}, ${(k*0.97).toFixed(3)}, ${(k*0.86).toFixed(3)}), inB) * mix(1.0, ao, well * step(vShW.y, 1.25)) * mix(1.0, seat, well * step(vShW.y, 1.5));
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'bimshade';
  return m;
}
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b;
};
export const cyl = (r1, r2, h, m, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);
export const group = (...objs) => { const g = new THREE.Group(); objs.forEach(o => o && g.add(o)); return g; };

// A box with rounded edges and corners (r), centred like box(). seg = 1 for a chamfer-like bevel, 2 for cushions.
export function rboxGeo(w, h, d, r = 0.02, seg = 1) {
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const b = r * 0.6, iw = w - 2 * b, ih = h - 2 * b, cr = Math.max(1e-3, Math.min(r - b, iw / 2 - 1e-4, ih / 2 - 1e-4));
  const s = new THREE.Shape(), x = -iw / 2, y = -ih / 2;
  s.moveTo(x + cr, y); s.lineTo(x + iw - cr, y); s.absarc(x + iw - cr, y + cr, cr, -Math.PI / 2, 0);
  s.lineTo(x + iw, y + ih - cr); s.absarc(x + iw - cr, y + ih - cr, cr, 0, Math.PI / 2);
  s.lineTo(x + cr, y + ih); s.absarc(x + cr, y + ih - cr, cr, Math.PI / 2, Math.PI);
  s.lineTo(x, y + cr); s.absarc(x + cr, y + cr, cr, Math.PI, Math.PI * 1.5);
  const depth = Math.max(1e-3, d - 2 * b);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: seg + 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}
export const rbox = (w, h, d, r, m, x = 0, y = 0, z = 0, seg = 1) => {
  const b = new THREE.Mesh(rboxGeo(w, h, d, r, seg), m); b.position.set(x, y, z); return b;
};

// Box-mapped UVs in metres, chosen per triangle from its normal, so a wood grain or a plank pattern keeps the
// same scale on every piece and runs on across neighbouring pieces. Horizontal faces map (x, z), faces across
// the boat (z, y), fore-and-aft faces (x, y). geo must be non-indexed.
function worldUV(geo, tile) {
  const p = geo.attributes.position.array, uv = new Float32Array(p.length / 3 * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6);
    n.subVectors(c, b).cross(b.clone().sub(a)); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const x = p[i + 3 * k], y = p[i + 3 * k + 1], z = p[i + 3 * k + 2], o = (i / 3 + k) * 2;
      if (ay >= ax && ay >= az) { uv[o] = x / tile; uv[o + 1] = z / tile; }
      else if (ax >= az) { uv[o] = z / tile; uv[o + 1] = y / tile; }
      else { uv[o] = x / tile; uv[o + 1] = y / tile; }
    }
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// Merge every mesh under root into one mesh per material, in root's space: a cabin's worth of small pieces
// becomes a handful of draw calls. Materials with userData.tile get box-mapped UVs at that tile size (m).
// clamp(v): optional, moves a vertex (Vector3, root space) and returns true if it moved; the triangles it
// touched get a fresh flat normal.
export function bake(root, clamp = null) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [m, geos] of buckets) {
    const n = geos.reduce((s, g) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
      k += g.attributes.position.count; g.dispose();
    }
    if (clamp) {
      const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      for (let i = 0; i < pos.length; i += 9) {
        let moved = false;
        for (let k = 0; k < 9; k += 3) { v.fromArray(pos, i + k); if (clamp(v)) { v.toArray(pos, i + k); moved = true; } }
        if (!moved) continue;
        a.fromArray(pos, i); b.fromArray(pos, i + 3); c.fromArray(pos, i + 6);
        const n = c.sub(b).cross(a.sub(b)).normalize();
        if (n.lengthSq() > 0.5) for (let k = 0; k < 9; k += 3) n.toArray(nor, i + k);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (m.userData.tile) worldUV(geo, m.userData.tile);
    geo.computeBoundingSphere();
    out.add(new THREE.Mesh(geo, m));
  }
  return out;
}

// Box-mapped UVs in metres for an indexed geometry (a loft), chosen per vertex from its normal: the same
// projection as bake() uses, for surfaces that keep their own mesh.
export function vertexUV(geo, tile) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay >= ax && ay >= az) { uv[2 * i] = x / tile; uv[2 * i + 1] = z / tile; }
    else if (ax >= az) { uv[2 * i] = z / tile; uv[2 * i + 1] = y / tile; }
    else { uv[2 * i] = x / tile; uv[2 * i + 1] = y / tile; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
// A material with a procedural map, tiled in metres when the part is baked.
export function texMat(map, color, tile, o = {}) { const m = mat(color, o); m.map = map; m.userData.tile = tile; return m; }
