// Machinery and systems: engine, shaft and propeller, generator, tanks, batteries, bow thruster, steering,
// and the runs of cable and pipe between them. Positions follow the owner's manual and reviews where they say
// where something is; the cable and pipe routes are illustrative (they show how it works, not the real path).
import * as THREE from 'three';
import { S, COLORS } from './specs.js';
import { L, halfBeam, keelY, hullZAt, tOf, deckY, tube } from './geom.js';
import { part, mat, box, cyl, group } from './parts.js';
import { garageDims } from './hull.js';

const hz = (x, y) => hullZAt(tOf(x), y);
const lbl = (o, meta) => part(o, meta);

export function buildMachinery() {
  const out = [];
  const lo = S.lowSoleY;

  // Engine: VW Marine TDI 140-5, low under the companionway.
  const ex = S.engineX, ey = -0.18;
  const blockM = mat(0x3d4b5c, { rough: 0.45, metal: 0.3 });
  const eng = group(
    box(0.95, 0.55, 0.62, blockM, ex, ey, 0),
    box(0.8, 0.14, 0.4, mat(0xb5bcc4, { metal: 0.7, rough: 0.3 }), ex + 0.05, ey + 0.34, 0),
    box(0.35, 0.4, 0.45, mat(0x22262b, { rough: 0.5 }), ex - 0.62, ey - 0.06, 0), // gearbox
    cyl(0.09, 0.09, 0.08, mat(0x222222), 16),
  );
  eng.children[3].rotation.z = Math.PI / 2; eng.children[3].position.set(ex + 0.52, ey + 0.1, 0.2);
  out.push(lbl(eng, { id: 'motor', name: 'Motor', layer: 'motor', src: 'fábrica',
    info: 'Motor diésel VW Marine TDI 140-5 de 140 hp, abajo de la escala de entrada (se llega levantando los escalones y por puertas laterales). Tiene dos alternadores: uno de 12 V y otro de 24 V.',
    label: [ex, 0.45, 0] }));

  // Shaft, strut and folding propeller.
  const shaftStart = new THREE.Vector3(ex - 0.82, ey - 0.12, 0);
  const prop = new THREE.Vector3(S.propX, keelY(tOf(S.propX)) - 0.42, 0);
  const shaft = tube([shaftStart, prop], 0.03, 0, () => mat(COLORS.metal, { metal: 0.9, rough: 0.25 }));
  const hub = cyl(0.07, 0.05, 0.22, mat(0xc9a646, { metal: 0.9, rough: 0.3 }), 16);
  hub.rotation.z = Math.PI / 2; hub.position.copy(prop).add(new THREE.Vector3(-0.08, 0, 0));
  const blades = [];
  for (let k = 0; k < 3; k++) {
    const a = k * 2 * Math.PI / 3;
    const bl = box(0.05, 0.26, 0.09, mat(0xc9a646, { metal: 0.9, rough: 0.3 }));
    bl.position.set(prop.x - 0.1, prop.y + 0.15 * Math.cos(a), 0.15 * Math.sin(a)); bl.rotation.x = -a;
    blades.push(bl);
  }
  const strut = box(0.12, 0.4, 0.05, mat(COLORS.metal, { metal: 0.8, rough: 0.3 }), prop.x + 0.35, prop.y + 0.2, 0);
  out.push(lbl(group(shaft, hub, ...blades, strut), { id: 'helice', name: 'Eje y hélice', layer: 'motor', src: 'fábrica',
    info: 'El motor mueve la hélice con un eje largo (no con "saildrive"). La hélice es plegable de 3 palas: cuando se navega a vela se cierra para no frenar el barco.',
    label: [S.propX, -1.0, 0] }));

  // Generator in the bilge under the saloon.
  const gen = group(box(0.75, 0.5, 0.5, mat(0xe8e8e4, { rough: 0.5 }), 9.1, -0.32, 0), box(0.2, 0.08, 0.3, mat(0x2e7d32), 9.1, -0.11, 0)); // stays under the saloon sole
  out.push(lbl(gen, { id: 'generador', name: 'Generador', layer: 'motor', src: 'fábrica',
    info: 'Generador Onan de 9,5 kVA (opcional), metido en la sentina debajo del piso del salón, dentro de una caja insonorizada. Da 230 V en el puerto o fondeado: aire acondicionado, microondas, cargadores.',
    label: [9.1, 0.35, 0] }));

  // Tanks: fuel under the saloon sole, three water tanks, black water by the port aft head.
  const fuel = box(0.9, 0.45, 0.85, mat(0xd9822b, { rough: 0.5, opacity: 0.88 }), 8.05, -0.33, 0);
  const water = [box(0.9, 0.45, 0.7, mat(0x2f7fd1, { rough: 0.4, opacity: 0.85 }), 10.15, -0.36, 0),
    box(0.9, 0.4, 0.55, mat(0x2f7fd1, { rough: 0.4, opacity: 0.85 }), 11.2, -0.33, -0.42),
    box(0.9, 0.4, 0.55, mat(0x2f7fd1, { rough: 0.4, opacity: 0.85 }), 11.2, -0.33, 0.42)];
  const black = box(0.5, 0.4, 0.4, mat(0x6b5a45, { rough: 0.6 }), 4.95, 0.05, -1.55);
  out.push(lbl(fuel, { id: 'estanque-combustible', name: 'Estanque de combustible', layer: 'combustible', src: 'fábrica',
    info: 'Petróleo diésel: 420 L. Va debajo del piso del salón, cerca del centro del barco para que el peso no lo desequilibre. Alimenta el motor y el generador. Ubicación exacta estimada.', label: [8.05, 0.2, 0.6] }));
  out.push(lbl(group(...water), { id: 'estanques-agua', name: 'Estanques de agua', layer: 'agua', src: 'fábrica',
    info: 'Agua dulce: 930 L en tres estanques de 310 L, bajo el piso del salón. Uno se puede convertir en estanque extra de combustible.', label: [10.7, 0.2, 0] }));
  out.push(lbl(black, { id: 'aguas-negras', name: 'Estanque de aguas negras', layer: 'agua', src: 'fábrica',
    info: 'Junta lo de los baños para no botarlo en el puerto. Según el manual, va en el baño de popa de babor.' }));

  // Water heater in the engine room.
  const heater = cyl(0.17, 0.17, 0.5, mat(0xd8d8d8, { metal: 0.5, rough: 0.3 }), 16);
  heater.rotation.z = Math.PI / 2; heater.position.set(5.75, -0.05, 0.62);
  out.push(lbl(heater, { id: 'calentador', name: 'Calentador de agua', layer: 'agua', src: 'ilustrativo',
    info: 'Calienta el agua con el calor del motor cuando anda, o con 230 V cuando está enchufado al muelle.' }));

  // Batteries: 24 V house bank and chargers under the companionway step, 12 V engine battery, 24 V forward bank.
  const bat = (x, y, z, n) => { const g = group(); for (let k = 0; k < n; k++) g.add(box(0.33, 0.24, 0.18, mat(0x26282b, { rough: 0.5 }), x, y, z + k * 0.2)); return g; };
  const house = bat(7.15, lo - 0.18, 0.25, 4);
  const start = bat(5.95, -0.2, -0.55, 1);
  const fwdBat = bat(15.7, lo - 0.05, -0.2, 2);
  const charger = box(0.3, 0.25, 0.08, mat(0x3a5f8f), 7.25, lo + 0.25, 1.0);
  out.push(lbl(group(house, start, fwdBat, charger), { id: 'baterias', name: 'Baterías', layer: 'electrico', src: 'fábrica',
    info: 'Tres bancos según el manual: el de servicio de 24 V con los cargadores bajo el escalón de la entrada, una batería de 12 V para partir el motor, y uno de 24 V bajo la cama de proa para el molinete y el bow thruster.',
    label: [7.2, 0.05, 0.6] }));

  // Bow thruster tunnel and motor.
  const tx = 15.85, ty = -0.12;
  const tw = hz(tx, ty);
  const tunnel = cyl(0.14, 0.14, 2 * tw + 0.02, mat(0x1e1e1e, { rough: 0.6, side: THREE.DoubleSide }), 20);
  tunnel.rotation.x = Math.PI / 2; tunnel.position.set(tx, ty, 0);
  const tmotor = cyl(0.1, 0.1, 0.35, mat(0x2b4c7e, { rough: 0.4 }), 16); tmotor.position.set(tx, ty + 0.3, 0);
  out.push(lbl(group(tunnel, tmotor), { id: 'bow-thruster', name: 'Hélice de proa (bow thruster)', layer: 'motor', src: 'fábrica',
    info: 'Un túnel que atraviesa el casco con una hélice adentro: empuja la proa hacia un lado o al otro para atracar. Max Power, se maneja desde la consola de la rueda.',
    label: [tx, 0.6, 0] }));

  // Steering: quadrant on the rudder stock, cables to the wheels.
  const qy = 0.55;
  const quad = box(0.3, 0.06, 0.7, mat(COLORS.metal, { metal: 0.8, rough: 0.3 }), S.rudderX + 0.1, qy, 0);
  const steer = [];
  for (const s of [-1, 1]) steer.push(tube([[2.83, 1.0, s * 0.92], [2.7, 0.75, s * 0.7], [S.rudderX + 0.2, qy, s * 0.35]], 0.008, 0, () => mat(0x666666)));
  out.push(lbl(group(quad, ...steer), { id: 'gobierno', name: 'Sistema de gobierno', layer: 'motor', src: 'ilustrativo',
    info: 'Las dos ruedas tiran cables que mueven un cuadrante montado arriba de la mecha del timón. Ahí mismo se conecta el piloto automático.' }));

  // Electrical panel at the nav station.
  const panel = box(0.04, 0.5, 0.55, mat(0x1b1d20, { rough: 0.3 }), 8.42, lo + 1.25, hz(7.6, lo + 0.75) - 0.32);
  out.push(lbl(panel, { id: 'tablero', name: 'Tablero eléctrico', layer: 'electrico', src: 'fábrica',
    info: 'En la mesa de navegación: los interruptores de todo el barco (luces, bombas, instrumentos, refrigerador) y los voltímetros de las baterías.', label: [8.4, 1.3, 1.4] }));
  return out;
}

// ---- Cable and pipe runs (illustrative) ----
export function buildRuns() {
  const out = [];
  const lo = S.lowSoleY;
  // Drawn thicker than life so they read from across the boat.
  const run = (pts, r, color) => tube(pts, r * 1.8, color, (c) => mat(c, { rough: 0.5 }));
  const sideZ = (x, y, s, inset = 0.12) => s * (hullZAt(tOf(x), y) - inset);
  const navZ = hullZAt(tOf(7.6), lo + 0.75) - 0.32;

  // DC power (red): house bank → panel → windlass/thruster bank forward, mast wiring, engine.
  const dc = [];
  dc.push(run([[7.2, lo - 0.05, 0.6], [7.6, lo + 0.3, 0.95], [8.38, lo + 1.0, navZ]], 0.02, 0xd32f2f));
  const fwdRun = [[7.3, lo - 0.05, 0.9]];
  for (const x of [8.5, 10, 11.5, 13, 14.5]) fwdRun.push([x, -0.15, sideZ(x, -0.15, 1, 0.35)]);
  fwdRun.push([15.7, lo + 0.1, 0.1]);
  dc.push(run(fwdRun, 0.018, 0xd32f2f));
  dc.push(run([[15.7, lo + 0.2, 0.0], [15.9, 0.6, 0.05], [16.2, deckY(16.2, 0.1) - 0.05, 0.12]], 0.015, 0xd32f2f));
  dc.push(run([[15.75, lo + 0.1, -0.1], [15.85, ty(), 0]], 0.015, 0xd32f2f));
  dc.push(run([[8.38, lo + 1.0, navZ - 0.1], [9.5, 1.5, 0.6], [S.mastX, 1.2, 0.08], [S.mastX, 6, 0.08]], 0.012, 0x222222));
  dc.push(run([[7.1, lo - 0.1, 0.25], [6.6, -0.25, 0.2], [S.engineX, -0.05, 0.3]], 0.02, 0xd32f2f));
  out.push(part(group(...dc), { id: 'cables-dc', name: 'Cables de 12/24 V', layer: 'electrico', src: 'ilustrativo',
    info: 'Rojo: corriente continua de las baterías. Van al tablero, al motor, adelante hasta el molinete y el bow thruster, y suben por adentro del mástil (negro) para las luces, el radar y los instrumentos. El recorrido es ilustrativo.',
    label: [12, 0.2, 1.4] }));

  // Shore power (yellow): socket on the transom (port, photo) → breakers in the garage → charger.
  const G = garageDims();
  const ac = run([[0.05, 1.25, -1.5], [0.6, 1.15, -1.45], [1.2, 0.9, -1.4], [3.5, 0.2, sideZ(3.5, 0.2, -1, 0.3)], [6.2, -0.1, -0.9], [7.0, lo + 0.1, 0.4], [7.25, lo + 0.2, 0.95]], 0.016, 0xf2c200);
  const inlet = box(0.04, 0.12, 0.25, mat(0xf2c200), -0.01, 1.25, -1.5);
  const genLine = run([[9.1, -0.2, 0.3], [8.0, -0.1, 0.7], [7.25, lo + 0.2, 1.0]], 0.014, 0xf2c200);
  out.push(part(group(ac, inlet, genLine), { id: 'cables-ac', name: 'Corriente de 230 V', layer: 'electrico', src: 'ilustrativo',
    info: 'Amarillo: 230 V. Entra por el enchufe del espejo de popa (a babor, se ve en la foto con los cables azules), pasa por los automáticos que el manual ubica en el garaje, y llega a los cargadores. El generador también alimenta esta red.' }));

  // Fresh water (blue): tanks → pump → galley, heads, heater, transom shower.
  const fw = [];
  fw.push(run([[10.15, -0.15, 0], [9.3, -0.12, -0.4], [8.6, lo + 0.3, -0.9], [8.45, lo + 0.85, -0.95]], 0.016, 0x1e88e5));
  fw.push(run([[9.5, -0.15, -0.2], [7.5, -0.2, -0.5], [6.0, -0.15, 0.4], [5.75, -0.05, 0.55]], 0.016, 0x1e88e5));
  fw.push(run([[5.75, -0.05, 0.7], [5.2, lo + 0.3, 1.2], [5.0, lo + 0.6, 1.5]], 0.014, 0xe53935));
  fw.push(run([[6.0, -0.15, -0.3], [5.2, lo + 0.3, -1.2], [5.0, lo + 0.6, -1.5]], 0.014, 0x1e88e5));
  fw.push(run([[11.2, -0.15, 0.42], [12.6, lo + 0.3, 0.9], [12.9, lo + 0.8, 1.2]], 0.014, 0x1e88e5));
  fw.push(run([[5.6, -0.1, 0.0], [3.0, 0.3, 0.0], [0.8, 0.9, 0.9], [0.1, 1.1, 1.3]], 0.012, 0x1e88e5));
  out.push(part(group(...fw), { id: 'canerias-agua', name: 'Cañerías de agua', layer: 'agua', src: 'ilustrativo',
    info: 'Azul: agua fría desde los estanques a la cocina, los baños, el calentador y la ducha de popa. Rojo delgado: agua caliente que sale del calentador. Recorridos ilustrativos.',
    label: [8.6, 0.1, -1.0] }));

  // Fuel (orange): tank → engine and generator; filler on the side deck.
  const fu = [];
  fu.push(run([[8.05, -0.12, 0.2], [7.3, -0.25, 0.25], [S.engineX + 0.3, -0.25, 0.3]], 0.014, 0xef6c00));
  fu.push(run([[8.4, -0.12, -0.2], [8.8, -0.25, -0.15], [9.1, -0.3, -0.25]], 0.012, 0xef6c00));
  fu.push(run([[8.05, -0.1, 0.4], [8.0, 0.4, 1.4], [8.0, deckY(8.0, 2.2), 2.25]], 0.025, 0xef6c00));
  out.push(part(group(...fu), { id: 'canerias-combustible', name: 'Cañerías de combustible', layer: 'combustible', src: 'ilustrativo',
    info: 'Naranja: el petróleo va del estanque al motor y al generador. La boca de carga está en el pasillo lateral de la cubierta. Recorrido ilustrativo.' }));

  // Exhaust.
  const exh = run([[S.engineX + 0.2, 0.15, -0.3], [5.4, 0.3, -0.5], [3.0, 0.45, -0.9], [0.6, 0.5, -1.0], [0.02, 0.45, -1.0]], 0.045, 0x5d5d5d);
  out.push(part(exh, { id: 'escape', name: 'Escape del motor', layer: 'motor', src: 'ilustrativo',
    info: 'Los gases del motor, enfriados con agua de mar, salen por la popa.' }));
  return out;
}
const ty = () => -0.12;

// ---- Tender in the garage ----
export function buildTender() {
  const G = garageDims();
  const grey = mat(0x5f6368, { rough: 0.85 });
  const tender = new THREE.Group();
  const len = 2.6, wid = 1.4, r = 0.2;
  const pts = [];
  // U-shaped tube: bow at -z end, open (transom board) at +z
  for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; pts.push(new THREE.Vector3(Math.cos(a) * (wid / 2 - r), 0, -(len / 2 - wid / 2) - Math.sin(a) * (wid / 2 - r))); }
  pts.reverse();
  const side = [new THREE.Vector3(wid / 2 - r, 0, len / 2 - 0.1), ...pts.map(p => p.clone()).reverse().map(p => p), new THREE.Vector3(-(wid / 2 - r), 0, len / 2 - 0.1)];
  const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(wid / 2 - r, 0, len / 2 - 0.1), new THREE.Vector3(wid / 2 - r, 0, -(len / 2 - wid / 2)), ...pts.slice(1, -1).reverse(), new THREE.Vector3(-(wid / 2 - r), 0, -(len / 2 - wid / 2)), new THREE.Vector3(-(wid / 2 - r), 0, len / 2 - 0.1)
  ]), 80, r, 12);
  tender.add(new THREE.Mesh(tubeGeo, grey));
  tender.add(box(wid - 2 * r, 0.04, len - 0.4, mat(0xe0e0dc, { rough: 0.7 }), 0, -0.15, 0.05));
  tender.add(box(wid - 0.1, 0.35, 0.05, mat(0x2b2b2b), 0, 0, len / 2 - 0.08));
  tender.add(box(0.9, 0.04, 0.25, mat(0xb08a5a), 0, 0.05, 0.1));
  tender.rotation.y = 0;
  const home = new THREE.Vector3(1.0, G.y0 + 0.22, 0);
  tender.position.copy(home);
  // garage box (dark interior)
  const inside = mat(0x2a2d31, { rough: 0.9, side: THREE.BackSide });
  const garage = box(G.depth, G.y1 - G.y0, 2 * G.hw + 0.4, inside, G.depth / 2, (G.y0 + G.y1) / 2, 0);
  const tp = part(tender, { id: 'bote', name: 'Bote auxiliar (dinghy)', layer: 'bote', src: 'fábrica',
    info: 'El bote inflable va atravesado adentro del garaje de popa (hasta 2,70 m inflado, sin el motor fuera de borda). Se saca bajando el portón: prueba "Abrir garaje".',
    label: [1.0, 1.0, 0] });
  tp.userData.home = home.clone();
  const gp = part(garage, { id: 'garaje', name: 'Garaje del bote', layer: 'bote', src: 'fábrica',
    info: 'Un garaje bajo el cockpit, detrás del portón de popa, con un rodillo y un winche para sacar el bote. Ahí también están los automáticos de la corriente de muelle.' });
  return { tender: tp, garage: gp };
}
