// The setting: afloat off the Amalfi coast. Physical sky, a reflective sea with a procedural normal map,
// limestone cliffs with villages stacked up the slopes, haze, and a gentle swell that rocks the boat.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

// Tileable normal map for the sea, drawn in a canvas (sum of integer-frequency waves wraps cleanly).
function seaNormals(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const img = g.createImageData(size, size);
  const waves = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const kx = Math.round((rnd() - 0.5) * 24), ky = Math.round((rnd() - 0.5) * 24);
    if (!kx && !ky) continue;
    waves.push({ kx, ky, a: 1 / Math.hypot(kx, ky), p: rnd() * Math.PI * 2 });
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let dx = 0, dy = 0;
    for (const w of waves) { const ph = 2 * Math.PI * (w.kx * x + w.ky * y) / size + w.p; const c2 = Math.cos(ph) * w.a; dx += c2 * w.kx; dy += c2 * w.ky; }
    const n = new THREE.Vector3(-dx * 0.045, -dy * 0.045, 1).normalize();
    const i = (y * size + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Cheap value noise for the terrain.
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };

// The coast runs east–west to the north of the boat (negative z), with bays and headlands.
const coastZ = (X) => -980 + 180 * Math.sin(X / 520 + 0.6) + 60 * Math.sin(X / 170 + 2.0);
function terrainH(X, Z) {
  const d = coastZ(X) - Z; // distance inland
  if (d < 0) return -25 + d * 0.05;
  const ridge = 760 + 420 * fbm(X / 900 + 3, 1.7);
  const cliff = 26 * (1 - Math.exp(-d / 6));
  const mount = ridge * (1 - Math.exp(-d / 900));
  const rough = (fbm(X / 90, Z / 90) - 0.5) * 70 * Math.min(1, d / 120);
  const gully = -Math.pow(Math.abs(Math.sin(X / 140 + fbm(X / 400, Z / 400) * 3)), 6) * 60 * Math.min(1, d / 200);
  return cliff + mount + rough + gully;
}

function buildCoast() {
  const W = 7000, D = 3200, nx = 260, nz = 140;
  const g = new THREE.PlaneGeometry(W, D, nx, nz); g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -600 - D / 2);
  const pos = g.attributes.position, col = [];
  const rock = new THREE.Color(0xa89a82), pale = new THREE.Color(0xcfc2a6), green = new THREE.Color(0x4f6b2e), dark = new THREE.Color(0x34481f), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const X = pos.getX(i), Z = pos.getZ(i), h = terrainH(X, Z);
    pos.setY(i, h);
    const e = 3, slope = Math.hypot(terrainH(X + e, Z) - h, terrainH(X, Z + e) - h) / e;
    const veg = THREE.MathUtils.clamp(1.9 - slope * 0.75 + (fbm(X / 150, Z / 150) - 0.5), 0, 1) * THREE.MathUtils.clamp((h - 14) / 30, 0, 1);
    c.copy(h < 18 ? pale : rock).lerp(dark.clone().lerp(green, fbm(X / 40, Z / 40)), veg);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  m.receiveShadow = false;
  return m;
}

// Villages: pastel houses stacked on the slope, flat roofs, a church with a tiled dome.
function buildVillages() {
  const group = new THREE.Group();
  const palette = [0xe8d8bb, 0xe3bf98, 0xd9a088, 0xeee6d6, 0xe6c879, 0xdcae9f, 0xc98568, 0xf2ede2, 0xe2cca6, 0xf0ebe0];
  // Towns as dense stacks of houses in terraced rows, wide at the water and narrowing uphill, so from the boat
  // they read as one cascade of colour (Positano-style) rather than scattered boxes.
  const towns = [{ X: -60, n: 1100, spread: 165, up: 230 }, { X: 1250, n: 520, spread: 120, up: 170 }, { X: -1500, n: 420, spread: 100, up: 150 }];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const total = towns.reduce((s, t) => s + t.n, 0);
  const inst = new THREE.InstancedMesh(geo, mat, total);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let k = 0, seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const t of towns) {
    for (let i = 0; i < t.n; i++) {
      const row = Math.floor(Math.pow(rnd(), 1.15) * t.up / 9);
      const d = 14 + row * 9;
      const narrow = 1 - 0.7 * (d / (t.up + 14));
      const X = t.X + (rnd() - 0.5) * 2 * t.spread * narrow;
      const Z = coastZ(X) - d;
      const h = terrainH(X, Z);
      const w = 9 + rnd() * 8, hh = 7 + rnd() * 6;
      p.set(X, h + hh / 2 - 7, Z); s.set(w, hh + 14, 9 + rnd() * 6);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (rnd() - 0.5) * 0.18);
      m4.compose(p, q, s); inst.setMatrixAt(k, m4);
      inst.setColorAt(k, c.setHex(palette[Math.floor(rnd() * palette.length)])); k++;
    }
    // church and dome
    const X = t.X + 10, Z = coastZ(X) - 30, h = terrainH(X, Z);
    const nave = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 14), new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.8 }));
    nave.position.set(X, h + 7, Z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3f8f6b, roughness: 0.35, metalness: 0.1 }));
    dome.position.set(X, h + 15, Z);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(5, 26, 5), new THREE.MeshStandardMaterial({ color: 0xf0e4cc, roughness: 0.8 }));
    tower.position.set(X - 16, h + 12, Z + 2);
    group.add(nave, dome, tower);
  }
  inst.instanceMatrix.needsUpdate = true;
  group.add(inst);
  return group;
}

// A few boats anchored in the bay, far enough to be scenery.
function buildNeighbours() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.4 });
  const spots = [[-140, -260, 0.3], [90, -380, -0.6], [300, -220, 1.2], [-360, -180, 2.4], [520, -460, 0.1], [-60, -520, 1.9]];
  for (const [x, z, r] of spots) {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 9, 4, 8), white); hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 0.9); hull.position.y = 0.4;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 15, 6), white); mast.position.set(1, 8, 0);
    b.add(hull, mast); b.position.set(x, 0, z); b.rotation.y = r; g.add(b);
  }
  return g;
}

// A painted sky dome: deep Mediterranean blue overhead, pale at the horizon, a warm glow around the sun.
function skyDome(sunDir) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x1f5fa8) }, mid: { value: new THREE.Color(0x6fa6d6) }, bottom: { value: new THREE.Color(0xd9e7ef) }, sun: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sun;
      void main(){ float h = max(vDir.y, 0.0);
        vec3 c = mix(bottom, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.75, h));
        float s = max(dot(normalize(vDir), normalize(sun)), 0.0);
        c += vec3(1.0, 0.86, 0.62) * (pow(s, 48.0) * 0.28 + pow(s, 2600.0) * 2.5);
        if (vDir.y < 0.0) c = bottom;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m);
  mesh.scale.setScalar(9000); mesh.frustumCulled = false;
  return mesh;
}

export function setupEnvironment(scene, renderer) {
  const sunDir = new THREE.Vector3();
  const elevation = 17, azimuth = -128;
  sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));

  const sky = skyDome(sunDir); scene.add(sky);

  // Environment lighting from the sky, for realistic reflections on the gelcoat and stainless.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene(); const sky2 = skyDome(sunDir); sky2.scale.setScalar(50); skyScene.add(sky2);
  scene.environment = pmrem.fromScene(skyScene, 0).texture;

  const ocean = new Water(new THREE.PlaneGeometry(9000, 9000), {
    textureWidth: 512, textureHeight: 512, waterNormals: seaNormals(),
    sunDirection: sunDir.clone(), sunColor: 0xfff1dc, waterColor: 0x0a5d80, distortionScale: 0.9, fog: true,
  });
  ocean.rotation.x = -Math.PI / 2; ocean.material.uniforms.size.value = 6.0;
  scene.add(ocean);

  // A see-through sea for when you look inside the boat or under water.
  const glass = new THREE.Mesh(new THREE.CircleGeometry(220, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x1b7a93, roughness: 0.15, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  glass.rotation.x = -Math.PI / 2; glass.position.set(8.6, 0, 0); glass.visible = false; glass.renderOrder = 3;
  scene.add(glass);

  const coast = buildCoast(); scene.add(coast);
  const towns = buildVillages(); scene.add(towns);
  const others = buildNeighbours(); scene.add(others);
  scene.fog = new THREE.Fog(0xc6dbe8, 1600, 9000);

  return {
    sunDir, ocean, glass, coast, towns, others, sky,
    // mode: 'sea' (realistic), 'glass' (see-through), 'none'
    setSea(mode) { ocean.visible = mode === 'sea'; glass.visible = mode === 'glass'; },
    update(dt) { ocean.material.uniforms.time.value += dt * 0.6; },
    setScenery(on) { coast.visible = towns.visible = others.visible = sky.visible = on; },
    // under water: blue murk instead of the coast
    setUnder(on) {
      if (this._under === on) return; this._under = on;
      coast.visible = towns.visible = others.visible = !on;
      scene.fog.color.setHex(on ? 0x0f5a73 : 0xc6dbe8); scene.fog.near = on ? 1 : 1600; scene.fog.far = on ? 38 : 9000;
      scene.background = on ? new THREE.Color(0x0f5a73) : null; sky.visible = !on;
    },
  };
}
