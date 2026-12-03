// Part registry and material factory. Every clickable piece is registered with what it is,
// which layer it belongs to and where its shape comes from.
import * as THREE from 'three';

export const PARTS = [];

// meta: { id, name, layer, info, src, label?: [x,y,z] anchor for the floating name }
export function part(obj, meta) {
  obj.userData.part = meta;
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  PARTS.push(obj);
  return obj;
}

export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0.0,
    side: o.side ?? THREE.FrontSide, transparent: o.opacity != null, opacity: o.opacity ?? 1, ...(o.extra || {}) });
}

export const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b;
};
export const cyl = (r1, r2, h, m, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);
export const group = (...objs) => { const g = new THREE.Group(); objs.forEach(o => o && g.add(o)); return g; };
