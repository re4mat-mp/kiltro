# Kiltro · Jeanneau 57 in 3D

An interactive 3D model of *Kiltro*, a Jeanneau 57 sailboat, anchored off the Amalfi coast. Made for my dad
and the crew of next year's trip to explore the boat from a phone: outside, inside, rig, engine room and
systems. The page is in Spanish.

**Open it:** https://re4mat-mp.github.io/kiltro/

![Kiltro off the Amalfi coast](img/og.jpg)

## What you can do

- **Guided tour** (`Recorrido`): eleven steps, from the keel under water to the tender coming out of its garage.
- **Walk on board** (`Caminar`): stand in the cockpit and walk the deck (round the wheels, up the side decks, out
  to the bow), then go down the companionway (`Bajar`, or tap the steps) and walk the saloon, galley, nav station
  and the three cabins like a house tour; tap a cabin door to go through it. Tap the floor to walk there, drag to
  look around, pinch (or the mouse wheel) to see more or less; arrow keys work on a computer. Tapping something
  close by opens its card; tapping something farther off walks you to it.
- **Tap any part** to see what it is and where the information comes from.
- **Layers**: hull, keel, deck, canvas, rig, sails, interior, engine, and the electrical, water and fuel runs.
- **Look inside**: cut the boat at any height (dollhouse view), cut it in half, make the hull see-through, or
  explode it into layers.
- **Drawings**: plan, profile and section views with dimensions.
- **Sails** up or furled, and the transom garage opening to launch the tender.

## How true it is

Every part carries a source tag: factory data (the Jeanneau 57 specifications), *Kiltro*'s own photos (layout,
upholstery, deck finish), an estimate, or an illustration. The cable and pipe runs are illustrative: they show
what connects to what, not the exact path of each wire. This is not an official Jeanneau model.

## How it is built

Plain HTML and JavaScript with [Three.js](https://threejs.org) from a CDN: no build step, no assets to
download. The hull is generated from mathematical functions of length, height and beam; the sea, sky,
mountains and villages are procedural too. So are the interior textures (oak, the teak-and-holly sole,
leather, linen, the nav instruments) and the hand-lettered name on the stern: drawn on small canvases at load.
Each interior part is merged into one mesh per material, so the added detail costs few draw calls on a phone.
The walk mode builds everything it needs the first time you use it, so the page loads as before: a walkable map of
each level on a 5 cm grid (sampled from the furniture's and the deck gear's own triangles, with the bulkheads'
door openings, the coachroof, the cockpit's sides and the steps between floors), and, the first time you go below,
a lining under the deck and coachroof, the hull windows and hatches seen from inside, and five warm cabin lights
without shadows. On deck nothing is added: same lights, same draw calls as the outside view.

Review hooks for screenshots: `?step=7` opens that tour step, `?cam=px,py,pz,tx,ty,tz` places the camera,
`?shot` hides the interface, and `?walk` / `?deck` (or `?walk=x,z,yaw,pitch`, boat metres and radians) stand you
inside or on deck.

```
index.html        UI, styles, panel, tour box
js/specs.js       dimensions and the spec sheet
js/geom.js        hull shape functions, loft, foils
js/hull.js        hull, transom garage, deck, keel and rudder
js/rig.js         mast, boom, rigging, sails, deck gear, bimini and sprayhood
js/exterior.js    deck fittings: hatches, winches, clutches, cleats, fenders, lifebuoy
js/interior.js    cabins, saloon, galley, nav station
js/textures.js    procedural textures (interior, teak deck, non-skid, helm, band) and the stern lettering
js/systems.js     engine, tanks, cable and pipe runs, tender
js/scene.js       Amalfi coast: sea, sky, terrain, villages
js/tour.js        the guided tour steps
js/walk.js        walking on deck and inside: the walkable maps, paths, look and tap, the inner lining and lights
js/main.js        camera, layers, cuts, picking, labels
js/parts.js       part registry, materials, rounded boxes, merging
research/specs.md the sourced specification notes
```

Run it locally with any static server, for example `python3 -m http.server`, and open `http://localhost:8000`.
