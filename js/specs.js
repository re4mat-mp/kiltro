// Every number the model is shaped from. Units: metres.
// Axes: x runs from the transom (0) to the bow, y is up (0 = waterline), z is starboard (+) / port (-).
// Sources: research/specs.md (S1 = jeanneau.com, S4/S5/S9/S10/S12 = reviews and the owner's manual).
// Each fact in FACTS carries `src`: 'fábrica' (builder or review data), 'fotos' (the real boat's photos),
// 'estimado' (shaped to look right, to verify) or 'ilustrativo' (placed to explain how it works).

export const S = {
  name: 'Jeanneau 57',

  // Hull (S1)
  loa: 17.78,
  hullLength: 17.28,
  lwl: 15.30,
  beam: 5.00,
  freeboardAft: 1.30,   // estimated
  freeboardBow: 1.74,   // estimated
  transomBottom: 0.16,
  canoeDepth: 0.66,
  transomBeamRatio: 0.88,
  stemRake: 0.26,
  bowForefoot: -0.30,

  // Keel and rudder: L-shaped fin with a cast-iron bulb, single spade rudder (S5, S9)
  draft: 2.50,          // standard; shoal 2.10 (S1)
  keelLE: 9.20,         // leading edge at the hull, from the transom (estimated)
  keelChordRoot: 2.00,
  keelChordTip: 1.30,
  bulbLength: 3.10,
  bulbDiameter: 0.52,
  rudderX: 1.95,        // stock position (estimated)
  rudderDepth: 2.05,
  rudderChord: 0.95,

  // Rig: fractional sloop, keel-stepped Sparcraft mast, 3 swept spreaders (S4, S5)
  I: 21.0, J: 6.68, P: 19.59, E: 6.40,
  mastAboveWL: 24.2,
  forestayX: 17.12,
  boomHeight: 2.55,     // gooseneck above deck (estimated)
  spreaders: 3,

  // Deck (estimated from photos of sister ships)
  cockpitFrom: 1.95,
  cockpitTo: 6.30,
  cockpitHalfWidth: 1.58,
  coachroofFrom: 6.30,
  coachroofTo: 12.55,
  coachroofHeight: 0.60,

  // Interior
  soleY: -0.05,         // raised saloon sole
  lowSoleY: -0.22,      // galley and forward cabin, one step down
  aftSoleY: -0.05,      // aft cabins, under the cockpit

  // Machinery (S7, S9, S10, S12)
  engineX: 6.35,        // engine centre (estimated)
  propX: 4.35,
};
S.mastX = S.forestayX - S.J;

export const FACTS = [
  ['Eslora total', '17,78 m', 'fábrica'],
  ['Eslora de casco', '17,28 m', 'fábrica'],
  ['Eslora de flotación', '15,30 m', 'fábrica'],
  ['Manga', '5,00 m', 'fábrica'],
  ['Calado', '2,50 m (quilla corta: 2,10 m)', 'fábrica'],
  ['Desplazamiento en vacío', '20.600 – 21.450 kg', 'fábrica'],
  ['Lastre', '6.100 kg, fierro fundido', 'fábrica'],
  ['Altura del mástil sobre el agua', '24,2 m', 'fábrica'],
  ['Mayor (enrollable en el mástil)', '58 m²', 'fábrica'],
  ['Génova 135 %', '88 m²', 'fábrica'],
  ['Gennaker', '202 m²', 'fábrica'],
  ['Motor', 'VW Marine TDI 140-5, 140 hp, eje y hélice plegable de 3 palas', 'fábrica'],
  ['Generador (opcional)', 'Onan 9,5 kVA, en la sentina', 'fábrica'],
  ['Combustible', '420 L', 'fábrica'],
  ['Agua dulce', '930 L (3 estanques de 310 L)', 'fábrica'],
  ['Diseño', 'Philippe Briand (casco) · Garroni Design (interior y exterior)', 'fábrica'],
  ['Años de fabricación', '2009 – 2015 aprox.', 'fábrica'],
];

export const COLORS = {
  hull: 0xf3f3f0,
  bottom: 0x1e2733,
  bootStripe: 0x23354f,
  deck: 0xb99566,
  nonSkid: 0xe9e7e0,
  coachroof: 0xf2f2ef,
  glass: 0x1a2128,
  metal: 0xc9ced3,
  mast: 0xd5d8db,
  sail: 0xf6f4ec,
  wood: 0xa57a4f,
  woodDark: 0x6e4a2e,
  fabric: 0xd9cfbc,
  sole: 0xc7a06a,
  engine: 0x3b4a5a,
};
