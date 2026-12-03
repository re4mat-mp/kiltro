// Procedural textures for the interior, drawn once on small canvases and shared: light oak, the teak-and-holly
// sole, cream leather, bed linen, the nav-station instruments, and the hand-lettered name on the stern.
// Nothing is downloaded: every texture is a few milliseconds of drawing at load.
import * as THREE from 'three';

const cache = new Map();
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Tileable value noise on a periodic lattice (period px cells across the texture).
function noise2(seed, period) {
  const r = rng(seed), g = new Float32Array(period * period).map(() => r());
  const at = (i, j) => g[((j % period + period) % period) * period + ((i % period + period) % period)];
  return (u, v) => { // u, v in [0, 1)
    const x = u * period, y = v * period, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function toTexture(c, { srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  return t;
}

// Fill a canvas pixel by pixel: f(u, v, x, y) returns [r, g, b]. The texture is returned at once, filled with a
// flat base colour, and painted in slices of rows after the first frame: the boat shows up first and the grain
// fades in a moment later, without holding up the load on a phone.
const queue = [];
let running = false;
function step() {
  const job = queue[0];
  if (job && job.next().done) queue.shift();
  if (queue.length) setTimeout(step, 0); else running = false;
}
function paint(size, base, f, h = size, aniso = 4) {
  const c = canvas(size, h), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, h);
  const tex = toTexture(c, { aniso }), rows = 32;
  queue.push((function* () {
    const img = g.createImageData(size, rows), d = img.data;
    for (let y0 = 0; y0 < h; y0 += rows) {
      for (let y = y0; y < y0 + rows; y++) for (let x = 0; x < size; x++) {
        const [r, gg, b] = f(x / size, y / h, x, y), k = ((y - y0) * size + x) * 4;
        d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255;
      }
      g.putImageData(img, 0, y0);
      yield;
    }
    tex.needsUpdate = true;
  })());
  if (!running) { running = true; requestAnimationFrame(() => setTimeout(step, 0)); }
  return tex;
}
const mix = (a, b, t) => a + (b - a) * t;

// Light honey oak, the grain running along u. One tile = 0.8 m.
export const oakTex = () => memo('oak', () => {
  const warp = noise2(11, 6), fine = noise2(12, 64), fleck = noise2(13, 128), band = noise2(14, 4);
  return paint(512, '#c99a63', (u, v) => {
    const g = v + 0.008 * warp(u, v) + 0.002 * fine(u, v);
    const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (6 * g + 0.35 * band(u, v)));
    const line = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 52 * g), 12);
    const t = 0.24 * ring + 0.3 * line + 0.16 * fleck(u, v) - 0.04;
    return [mix(222, 176, t), mix(181, 128, t), mix(128, 80, t)];
  });
});

// Weathered cockpit-table teak: pale grey-white, fine grain along u, no plank lines. One tile = 0.6 m.
export const tableTeakTex = () => memo('tableTeak', () => {
  const warp = noise2(31, 6), fine = noise2(32, 96), fleck = noise2(33, 160), band = noise2(34, 5);
  return paint(256, '#c9a679', (u, v) => {
    const g = v + 0.01 * warp(u, v) + 0.002 * fine(u, v);
    const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (9 * g + 0.4 * band(u, v)));
    const line = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 64 * g), 10);
    const t = 0.18 * ring + 0.26 * line + 0.2 * fleck(u, v) - 0.05;
    return [mix(240, 200, t), mix(204, 160, t), mix(150, 104, t)]; // honey-teak, warm
  });
});

// Teak planks with light holly fillets, the planks running fore and aft along u. One tile = 1.2 m, 12 planks.
export const soleTex = () => memo('sole', () => {
  const warp = noise2(21, 8), fine = noise2(22, 96), tone = rng(23);
  const plank = Array.from({ length: 12 }, () => [tone() * 0.35, tone()]);
  return paint(512, '#a46c3e', (u, v, x, y) => {
    const pw = 512 / 12, p = Math.floor(y / pw), inP = y - p * pw;
    if (inP < 2.5) return [214, 200, 170]; // holly fillet
    const [shade, ph] = plank[p];
    const g = v * 12 + ph * 7 + 0.25 * warp(u, v);
    const line = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * (9 * g)), 10);
    const t = shade + 0.3 * line + 0.18 * fine(u, v) + (inP < 4 || inP > pw - 1.5 ? 0.18 : 0);
    return [mix(204, 140, t), mix(136, 86, t), mix(80, 44, t)];
  });
});

// Cream leather with a soft pebbled grain. One tile = 0.5 m.
export const leatherTex = () => memo('leather', () => {
  const big = noise2(31, 6), mid = noise2(32, 40), peb = noise2(33, 160);
  return paint(256, '#ebe2d0', (u, v) => {
    const t = 0.35 * big(u, v) + 0.3 * mid(u, v) + 0.35 * Math.pow(peb(u, v), 2);
    return [mix(244, 222, t), mix(238, 214, t), mix(224, 196, t)];
  });
});

// Bed linen: a fine weave. One tile = 0.25 m.
export const linenTex = () => memo('linen', () => {
  const slub = noise2(41, 32), n = noise2(42, 128);
  return paint(256, '#f2efe6', (u, v, x, y) => {
    const warpT = 0.5 + 0.5 * Math.sin(2 * Math.PI * 96 * u), weftT = 0.5 + 0.5 * Math.sin(2 * Math.PI * 96 * v);
    const over = ((x >> 1) + (y >> 1)) & 1 ? warpT : weftT;
    const t = 0.35 * over + 0.25 * slub(u * 0.5, v) + 0.2 * n(u, v);
    return [mix(250, 226, t), mix(248, 222, t), mix(242, 212, t)];
  });
});

// The nav-station panel as one small atlas: breaker panel (left), chart plotter (top right), VHF radio (bottom right).
export const ATLAS = { panel: [0, 0, 0.5, 1], plotter: [0.5, 0, 1, 0.62], vhf: [0.5, 0.62, 1, 1] };
export const instrumentsTex = () => memo('instruments', () => {
  const c = canvas(512, 256), g = c.getContext('2d');
  // breaker panel
  g.fillStyle = '#2b2f34'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#3a3f45'; g.fillRect(8, 8, 240, 240);
  for (let r = 0; r < 7; r++) for (let k = 0; k < 6; k++) {
    const x = 22 + k * 37, y = 60 + r * 26;
    g.fillStyle = '#111'; g.fillRect(x, y, 16, 18);
    g.fillStyle = '#e8e8e8'; g.fillRect(x + 3, y + ((r + k) % 3 ? 3 : 9), 10, 6);
    g.fillStyle = (r * 6 + k) % 5 ? '#c62828' : '#2e7d32'; g.fillRect(x + 20, y + 6, 5, 5);
    g.fillStyle = '#9aa0a6'; g.fillRect(x - 2, y + 20, 22, 2);
  }
  for (const [x, y] of [[70, 32], [186, 32]]) { // voltmeter and ammeter
    g.fillStyle = '#f3f1ea'; g.beginPath(); g.arc(x, y, 20, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + 12, y - 10); g.stroke();
  }
  // chart plotter
  g.fillStyle = '#121416'; g.fillRect(256, 0, 256, 158);
  const sea = g.createLinearGradient(0, 10, 0, 150); sea.addColorStop(0, '#9fd3f2'); sea.addColorStop(1, '#5aa6dc');
  g.fillStyle = sea; g.fillRect(268, 10, 232, 138);
  g.fillStyle = '#f2dc9b'; g.beginPath(); g.moveTo(268, 10); g.lineTo(420, 10); g.bezierCurveTo(390, 40, 360, 30, 340, 62);
  g.bezierCurveTo(320, 90, 300, 70, 268, 96); g.closePath(); g.fill();
  g.strokeStyle = '#d81b60'; g.lineWidth = 2; g.beginPath(); g.moveTo(470, 136); g.lineTo(420, 96); g.lineTo(372, 84); g.stroke();
  g.fillStyle = '#111'; g.beginPath(); g.moveTo(470, 128); g.lineTo(476, 140); g.lineTo(464, 140); g.fill();
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(268, 132, 232, 16);
  // VHF radio
  g.fillStyle = '#16181a'; g.fillRect(256, 160, 256, 96);
  g.fillStyle = '#9ccf6a'; g.fillRect(300, 180, 120, 46);
  g.fillStyle = '#20301a'; g.font = 'bold 34px monospace'; g.fillText('16', 318, 216);
  g.fillStyle = '#555'; for (const x of [458, 488]) { g.beginPath(); g.arc(x, 204, 12, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
});

// "Kiltro" as it is lettered on the real stern: hand-drawn capitals, a tall K and smaller even letters,
// a thin even brush stroke in black. Drawn as strokes, so it needs no font.
export const nameTex = () => memo('name', () => {
  const c = canvas(512, 128), g = c.getContext('2d');
  const h = 78, x0 = (512 - 5.8 * h) / 2, base = 116;
  const P = (x, y) => [x0 + x * h, base + y * h];
  g.strokeStyle = '#141414'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 0.115 * h;
  const line = (...pts) => { g.beginPath(); g.moveTo(...P(...pts[0])); for (const p of pts.slice(1)) g.lineTo(...P(...p)); g.stroke(); };
  const curve = (a, ctrl, b) => { g.beginPath(); g.moveTo(...P(...a)); g.quadraticCurveTo(...P(...ctrl), ...P(...b)); g.stroke(); };
  // K: tall stem, a short upper arm and a long leg
  curve([0.12, -1.36], [0.06, -0.7], [0.1, 0.02]);
  curve([0.16, -0.56], [0.55, -0.85], [0.86, -1.22]);
  curve([0.2, -0.66], [0.75, -0.3], [1.38, 0.0]);
  // I
  curve([1.78, -0.98], [1.74, -0.5], [1.77, 0.0]);
  // L
  curve([2.1, -1.0], [2.05, -0.5], [2.08, -0.02]);
  curve([2.08, -0.02], [2.4, 0.0], [2.78, -0.08]);
  // T: a slightly arched bar
  curve([2.96, -0.92], [3.4, -1.04], [3.92, -0.96]);
  curve([3.42, -0.98], [3.4, -0.5], [3.44, 0.02]);
  // R
  curve([4.16, -0.98], [4.13, -0.5], [4.16, 0.02]);
  g.beginPath(); g.moveTo(...P(4.16, -0.98)); g.bezierCurveTo(...P(4.9, -1.08), ...P(4.95, -0.5), ...P(4.2, -0.5)); g.stroke();
  curve([4.36, -0.52], [4.66, -0.28], [4.96, 0.02]);
  // O
  g.beginPath(); g.moveTo(...P(5.42, -1.0));
  g.bezierCurveTo(...P(5.0, -0.98), ...P(5.0, 0.04), ...P(5.42, 0.03));
  g.bezierCurveTo(...P(5.86, 0.02), ...P(5.88, -1.0), ...P(5.4, -1.0)); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
});

// ---- Exterior ----

// Laid teak deck: weathered silver-brown planks with black caulking, running fore and aft along u, the odd butt
// joint across a plank. One tile = 1.0 m, 18 planks of about 5.5 cm.
export const teakDeckTex = () => memo('teakDeck', () => {
  const warp = noise2(51, 8), fine = noise2(52, 128), streak = noise2(53, 16), tone = rng(54);
  const N = 18, plank = Array.from({ length: N }, () => [tone() * 0.4, tone(), tone()]);
  return paint(512, '#c2ae8e', (u, v, x, y) => {
    const pw = 512 / N, p = Math.floor(y / pw), inP = y - p * pw;
    if (inP < 1.7) return [46, 41, 36]; // thin black caulking between planks
    const [shade, ph, joint] = plank[p];
    const ju = (u + joint) % 1;
    if (ju < 0.004) return [46, 41, 36]; // butt joint, one per plank per tile
    const g = v * N + ph * 5 + 0.3 * warp(u, v);
    const line = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * (7 * g + 2 * streak(u, v))), 8);
    const t = shade + 0.22 * line + 0.22 * fine(u, v) + (inP < 4.2 ? 0.12 : 0) - 0.05;
    return [mix(222, 168, t), mix(204, 148, t), mix(172, 118, t)]; // pale weathered silver-honey
  });
});

// Moulded non-skid: an off-white field of fine raised dots. Light, so the material colour still reads as it is.
// One tile = 0.3 m.
export const nonSkidTex = () => memo('nonSkid', () => {
  const big = noise2(61, 4), peb = noise2(62, 64);
  return paint(256, '#f2f0ea', (u, v, x, y) => {
    const dot = ((x % 8) < 4) !== ((y % 8) < 4) ? 1 : 0; // 4 px checker of fine moulded diamonds: 0.005 m cells
    const t = 0.3 * big(u, v) + 0.5 * Math.pow(peb(u, v), 2) + 0.4 * dot;
    return [mix(252, 212, t), mix(251, 211, t), mix(247, 203, t)];
  });
});

// The helm console face (white moulding): two Raymarine displays, switch panels, the bow-thruster joystick
// pad and the compass ring. Drawn once with canvas shapes.
export const helmTex = () => memo('helm', () => {
  const c = canvas(512, 256), g = c.getContext('2d');
  g.fillStyle = '#f3f3f0'; g.fillRect(0, 0, 512, 256);
  const disp = (x, y, w, h, txt) => {
    g.fillStyle = '#0d0f11'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1b2a33'; g.fillRect(x + 6, y + 6, w - 12, h - 22);
    g.fillStyle = '#e8eef2'; g.font = `bold ${Math.round(h * 0.34)}px sans-serif`; g.textAlign = 'center';
    g.fillText(txt, x + w / 2, y + h * 0.58);
    g.fillStyle = '#555'; for (let k = 0; k < 4; k++) g.fillRect(x + 10 + k * (w - 20) / 4, y + h - 12, (w - 20) / 4 - 6, 6);
  };
  disp(20, 30, 110, 96, '6.4'); disp(140, 30, 110, 96, '12°');
  for (const [x, y] of [[268, 36], [268, 96], [330, 36]]) { // rocker switch panels
    g.fillStyle = '#1a1b1d'; g.fillRect(x, y, 52, 50);
    g.fillStyle = '#3a3c40'; for (let k = 0; k < 3; k++) g.fillRect(x + 6 + k * 15, y + 8, 11, 34);
  }
  g.fillStyle = '#16171a'; g.fillRect(20, 150, 230, 80); // autopilot head
  g.fillStyle = '#28414e'; g.fillRect(30, 160, 120, 60);
  g.fillStyle = '#d8dde0'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('AUTO', 90, 202);
  g.fillStyle = '#c62828'; g.fillRect(166, 166, 30, 22); g.fillStyle = '#2e7d32'; g.fillRect(206, 166, 30, 22);
  // compass: black dome seen from above, white card
  g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(420, 128, 74, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ece9df'; g.beginPath(); g.arc(420, 128, 56, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 2;
  for (let k = 0; k < 36; k++) { const a = k * Math.PI / 18, r0 = k % 9 ? 48 : 38; g.beginPath(); g.moveTo(420 + r0 * Math.cos(a), 128 + r0 * Math.sin(a)); g.lineTo(420 + 56 * Math.cos(a), 128 + 56 * Math.sin(a)); g.stroke(); }
  g.fillStyle = '#c62828'; g.beginPath(); g.moveTo(420, 76); g.lineTo(412, 96); g.lineTo(428, 96); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
});

// The moulded panel the transom treads sit on (panel 1.15 x 0.66 m, treads' tops at 0.17/0.37/0.57 above the door foot):
// off-white, a faint rim of the recess, and a soft shade line under each tread.
export const pocketTex = () => memo('pocket', () => {
  const c = canvas(128, 64), g = c.getContext('2d');
  g.fillStyle = '#eceeee'; g.fillRect(0, 0, 128, 64);
  for (const yt of [0.57, 0.37, 0.17]) { // canvas y = (panelTop 0.72 - y) / 0.66 * 64
    const y = (0.72 - yt) / 0.66 * 64, v = g.createLinearGradient(0, y, 0, y + 9);
    v.addColorStop(0, 'rgba(60,70,80,0.30)'); v.addColorStop(1, 'rgba(60,70,80,0)');
    g.fillStyle = v; g.fillRect(10, y, 108, 9);
  }
  g.fillStyle = 'rgba(60,70,80,0.12)'; g.fillRect(0, 0, 128, 1.5); g.fillRect(0, 0, 1.5, 64); g.fillRect(126.5, 0, 1.5, 64); g.fillRect(0, 62.5, 128, 1.5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

// The open companionway seen from the cockpit: dark warm-brown cabin behind a thin stainless frame, a hint of the
// varnished side panels, the top step and a dull glow from the saloon. Unlit (basic material), 0.82 x 0.9 m.
export const companionTex = () => memo('companion', () => {
  const c = canvas(64, 64), g = c.getContext('2d');
  g.fillStyle = '#17100a'; g.fillRect(0, 0, 64, 64);
  const side = g.createLinearGradient(0, 0, 64, 0); // varnished jambs, a touch lighter than the void
  side.addColorStop(0, 'rgba(92,52,28,0.9)'); side.addColorStop(0.2, 'rgba(40,24,14,0)'); side.addColorStop(0.8, 'rgba(40,24,14,0)'); side.addColorStop(1, 'rgba(92,52,28,0.9)');
  g.fillStyle = side; g.fillRect(3, 3, 58, 58);
  const glow = g.createRadialGradient(32, 26, 2, 32, 26, 26); glow.addColorStop(0, 'rgba(110,70,40,0.55)'); glow.addColorStop(1, 'rgba(110,70,40,0)');
  g.fillStyle = glow; g.fillRect(3, 3, 58, 58);
  g.fillStyle = '#4a2c18'; g.fillRect(6, 52, 52, 4); g.fillStyle = '#25160c'; g.fillRect(6, 56, 52, 5); // top step and riser
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(3, 3, 58, 6); // the sprayhood's shadow across the top
  g.strokeStyle = '#8d9296'; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62); // stainless frame
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});

// The polished band across the transom with the builder's name stamped in the middle.
export const bandTex = () => memo('band', () => {
  const c = canvas(2048, 32), g = c.getContext('2d');
  const s = g.createLinearGradient(0, 0, 0, 32); s.addColorStop(0, '#f4f6f8'); s.addColorStop(0.5, '#9aa3ab'); s.addColorStop(1, '#dfe3e7');
  g.fillStyle = s; g.fillRect(0, 0, 2048, 32);
  g.fillStyle = '#4a5157'; g.fillRect(0, 0, 2048, 2); g.fillRect(0, 30, 2048, 2); // dark edges of the strip
  g.fillStyle = '#c9ced3'; g.fillRect(780, 4, 488, 24); g.strokeStyle = '#6b737a'; g.lineWidth = 1; g.strokeRect(780.5, 4.5, 487, 23); // inset name plate
  g.fillStyle = '#3d444a'; g.font = '600 14px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('J E A N N E A U   Y A C H T S', 1024, 17);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
});

// Taupe canvas for the bimini and the sprayhood: a matte dark mocha-taupe, soft and taut, no visible weave. The
// left half of the texture (u < 0.5) is the outside, the right half the underside (the same plus a zip panel);
// the material picks the half by which face you see. Inside each half u runs fore and aft (the 4 m of canvas
// from the aft edge to the sprayhood, 0 to 1), v across. Seams and stitching are drawn as soft anti-aliased lines
// (a smooth falloff a couple of pixels wide), never hard steps, so they survive mipmaps and sharp viewing angles.
// Each half fades to its mean tone at its borders so the mip chain does not bleed one half into the other.
// The furled genoa: cream sailcloth with a dark UV strip spiralling up it (u = round, v = along; 9 turns, seamless).
export const furledTex = () => memo('furled', () => {
  const crease = noise2(71, 24);
  return paint(128, '#e9e2cf', (u, v) => {
    const q = (u + 8 * v) % 1, d = Math.min(q, 1 - q), band = d < 0.09 ? 1 : d < 0.12 ? (0.12 - d) / 0.03 : 0;
    const tone = 0.93 + 0.1 * (crease(u, v * 3) - 0.5) - 0.06 * Math.abs(Math.sin(u * Math.PI * 2 * 3));
    const k = tone * (1 - 0.3 * band);
    return [233 * k, 226 * k, 207 * k - band * 14];
  }, 512);
});

export const biminiTex = () => memo('bimini', () => {
  const big = noise2(61, 5), fold = noise2(62, 14), fine = noise2(63, 128);
  const soft = (d, w) => { const t = Math.min(1, Math.max(0, 1 - d / w)); return t * t * (3 - 2 * t); }; // 1 on the line, 0 at distance w
  const bows = [0.0425, 0.4925, 0.9675], panelSeams = [0.27, 0.74];
  return paint(512, '#58514a', (U, v, x, y) => {
    const under = U >= 0.5, u = (U * 2) % 1;
    const tone = 0.5 + 0.55 * (big(u, v) - 0.5) + (under ? 0.3 : 0.08) * (fold(u, v) - 0.5) + 0.07 * (fine(u, v) - 0.5);
    let dark = 0, light = 0;
    if (under) {
      for (const su of panelSeams) { const d = Math.abs(u - su) * 256; dark = Math.max(dark, soft(d, 1.6)); light = Math.max(light, soft(Math.abs(d - 3.2), 2) * 0.4); }
      for (const bu of bows) { const d = Math.abs(u - bu) * 256; light = Math.max(light, soft(d, 7) * 0.5); dark = Math.max(dark, soft(Math.abs(d - 7), 1.3) * 0.6); }
    } else { // the sunlit top is one taut sheet of canvas: a single faint seam down the middle, nothing else
      dark = soft(Math.abs(u - 0.5) * 256, 1.2) * 0.22;
    }
    if (under) { // the zip panel: a rectangle on the aft part, outlined with a soft stitched line, a zip down its middle
      const zu0 = 0.1, zu1 = 0.3, zv0 = 0.3, zv1 = 0.7, inU = u > zu0 - 0.01 && u < zu1 + 0.01, inV = v > zv0 - 0.01 && v < zv1 + 0.01;
      const eu = Math.min(Math.abs(u - zu0), Math.abs(u - zu1)) * 256, ev = Math.min(Math.abs(v - zv0), Math.abs(v - zv1)) * 256;
      if (inU && inV) dark = Math.max(dark, soft(Math.min(eu, ev), 1.3) * 0.55, soft(Math.abs(v - 0.5) * 256, 1.5) * 0.7);
    }
    const edge = Math.min(1, Math.min(u, 1 - u) / 0.05); // fade to the mean tone at the half's borders
    const t = 0.5 + (tone - 0.5) * edge;
    const k = (1 - dark * 0.55 + light * 0.14) * (under ? 1 : 1.85) + (under ? 0 : (dark * 0.38 - light * 0.1)); // the sunlit top is a lighter taupe with only faint seams
    const r = mix(128, 90, t) * k, g = mix(119, 83, t) * k, b = mix(106, 74, t) * k;
    // the two small clear skylight panels on the aft half, in a taupe frame: pale and lit, as they are in the photos
    const wu = (u - 0.34) / 0.12, wv0 = (v - 0.21) / 0.13, wv1 = (v - 0.66) / 0.13, wv = wu >= 0 && wu <= 1 ? (wv0 >= 0 && wv0 <= 1 ? wv0 : wv1 >= 0 && wv1 <= 1 ? wv1 : -1) : -1;
    if (wv >= 0) {
      const e = Math.min(wu, 1 - wu, wv, 1 - wv), glow = 0.9 + 0.1 * Math.sin(wv * 6 + wu * 3);
      if (e < 0.07) return [r * 0.8, g * 0.8, b * 0.8];
      return under ? [212 * glow, 216 * glow, 210 * glow] : [200 * glow, 206 * glow, 208 * glow];
    }
    return [r, g, b];
  }, 256, 8);
});

// A neutral grey "studio" for stainless and chrome to reflect (an equirect, so three prefilters it itself): a light
// overhead, a mid-grey horizon, a dark underside and a few vertical streaks, so metal reads silver with dark and
// bright bands like the real fittings, never the blue of the sky dome.
export const metalEnvTex = () => memo('metalEnv', () => {
  const W = 128, H = 64, c = canvas(W, H), g = c.getContext('2d'), r = rng(7);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f2f2f0'); sky.addColorStop(0.42, '#d9d9d6'); sky.addColorStop(0.5, '#9c9c99'); sky.addColorStop(0.62, '#7a7977'); sky.addColorStop(1, '#6a6967');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 22; i++) { // vertical streaks: window frames, masts, bright patches
    const x = r() * W, w = 2 + r() * 7, y0 = r() * H * 0.45, y1 = H * (0.45 + r() * 0.4), l = r() < 0.5 ? 250 : 40;
    g.fillStyle = `rgba(${l},${l},${l - 2},${0.25 + r() * 0.35})`; g.fillRect(x, y0, w, y1 - y0);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
});
