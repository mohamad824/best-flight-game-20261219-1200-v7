// The hero aircraft, built from shaped parts every frame: tapered
// fuselage, glass canopy, swept wings with ailerons that move with the
// stick, tail feathers, spinning prop disc, gear that folds, flaps,
// navigation lights and a smoke trail when the hull is hurt.
import { MeshBuilder, mixColor } from './render-webgl-core-shaders.js';

export function buildAircraftMesh(ac, input = {}, time = 0) {
  const b = new MeshBuilder();
  const body = ac.spec.color, accent = ac.spec.accent;
  const white = [0.97, 0.97, 0.98], dark = [0.1, 0.11, 0.14];
  // Fuselage: nose cone, cabin barrel, tapering tail boom. Forward = -Z.
  b.cylinder(0, 0, -13, 1.2, 3.4, 12, accent, 0, 'z', 12);
  b.cylinder(0, 0.4, -3, 3.5, 3.9, 10, body, 0, 'z', 14);
  b.cylinder(0, 0.9, 8, 3.9, 1.5, 13, body, 0, 'z', 12);
  b.box(0, -2.6, -4, 5.6, 2.2, 17, accent); // belly stripe / cargo keel
  // Glass canopy with a bright sky reflection.
  b.sphere(0, 3.1, -4.5, 3.1, [0.35, 0.8, 1], 0.65, 0.78, 12);
  b.box(0, 2.2, -8.6, 4.6, 2.6, 1.2, [0.2, 0.55, 0.85], 0.5);
  // Main wing: centre section plus tapered tips, accent leading edge.
  const wingY = -0.7;
  b.box(0, wingY, -1.5, 17, 1.15, 7.6, white);
  for (const side of [-1, 1]) {
    b.box(side * 13.5, wingY + 0.55, -0.6, 11, 0.95, 6.2, body, 0, side * -0.1);
    b.box(side * 19.6, wingY + 1.25, 0.5, 3.4, 0.8, 4.6, accent, 0, side * -0.16);
    b.box(side * 8.5, wingY + 0.1, -5.15, 17, 1.3, 1.1, accent); // leading edge
    // Aileron deflects with roll input; flap droops with flap setting.
    const ail = (input.roll || 0) * side * 1.7;
    b.box(side * 14.5, wingY + 0.5 - ail * 0.4, 2.9, 9.5, 0.55, 2.1, mixColor(white, accent, 0.45));
    b.box(side * 5.2, wingY - ac.flaps * 1.15, 2.8, 7.5, 0.55, 2.3, mixColor(white, body, 0.4));
    // Wingtip navigation light: red left, green right, strobing.
    const strobe = (time * 1.4 + (side > 0 ? 0.5 : 0)) % 1 < 0.12 ? 1.8 : 0.7;
    b.sphere(side * 21.1, wingY + 1.5, 0.7, 0.85, side < 0 ? [1, 0.12, 0.12] : [0.15, 1, 0.35], strobe, 1, 6);
  }
  // Tail: horizontal stabiliser, tall fin with accent flash, rudder.
  b.box(0, 2.2, 13.6, 13.5, 0.8, 4.4, white);
  b.box(0, 5.6, 13.2, 1.1, 7.6, 5.4, body);
  b.box(0, 7.6, 13.9, 1.25, 3.6, 3.4, accent, 0.25);
  b.box((input.rudder || 0) * 1.1, 4.6, 16.1, 0.8, 5.6, 1.7, mixColor(white, accent, 0.5));
  b.sphere(0, 9.6, 13.4, 0.8, [1, 0.2, 0.2], (time % 1 < 0.15 ? 1.8 : 0.6), 1, 6);
  // Propeller: spinner, two blurred blades and a translucent-feel disc rim.
  const pa = ac.propAngle;
  b.cone(0, 0, -20.5, 1.5, 3.4, accent, 0, 10);
  for (const k of [0, Math.PI]) {
    const bx = Math.cos(pa + k) * 5.6, by = Math.sin(pa + k) * 5.6;
    b.box(bx, by, -19.4, Math.abs(Math.cos(pa + k)) * 11 + 1.1, Math.abs(Math.sin(pa + k)) * 11 + 1.1, 0.42, dark);
  }
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    b.box(Math.cos(a) * 10.8, Math.sin(a) * 10.8, -19.4, 2.6, 2.6, 0.3, [0.75, 0.82, 0.9], 0.18);
  }
  // Landing gear: legs and wheels, folded away when retracted.
  if (ac.gear) {
    for (const side of [-1, 1]) {
      b.box(side * 4.6, -5.2, -1.5, 0.9, 5.4, 0.9, [0.75, 0.78, 0.82]);
      b.cylinder(side * 4.6, -8.1, -1.5, 2.1, 2.1, 1.5, dark, 0, 'z', 10);
      b.cylinder(side * 4.6, -8.1, -1.5, 0.9, 0.9, 1.7, white, 0, 'z', 8);
    }
    b.box(0, -5, -12.5, 0.8, 4.6, 0.8, [0.75, 0.78, 0.82]);
    b.cylinder(0, -7.6, -12.5, 1.6, 1.6, 1.2, dark, 0, 'z', 10);
  }
  // Cannon muzzles under the wings.
  for (const side of [-1, 1]) b.cylinder(side * 7.5, wingY - 1.1, -4.6, 0.55, 0.7, 5.5, dark, 0, 'z', 6);
  // Damage smoke puffs streaming from the cowling.
  if (ac.smoke > 0.05) {
    for (let i = 0; i < 7; i++) {
      const t = ((time * 1.6 + i / 7) % 1);
      b.sphere(Math.sin(i * 2.4) * t * 3, 1.5 + t * 7, -14 + t * 34, 1.6 + t * 4.6 * ac.smoke,
        mixColor([0.32, 0.3, 0.3], [0.75, 0.73, 0.72], t), 0, 0.85, 7);
    }
  }
  return b.build();
}
export function buildDroneMesh(drone, time) {
  const b = new MeshBuilder();
  const hull = drone.flash > 0.3 ? [1, 0.95, 0.8] : [0.22, 0.2, 0.34];
  b.cylinder(0, 0, 0, 2.2, 3.2, 15, hull, 0, 'z', 10);
  b.sphere(0, 1.4, -4, 2.3, [1, 0.25, 0.2], 1.1, 0.8, 9); // angry sensor eye
  b.box(0, 0.4, 1.5, 24, 0.8, 4.6, [0.85, 0.2, 0.28]);
  b.box(0, 3.4, 6.8, 0.9, 6, 3.6, [0.85, 0.2, 0.28]);
  for (const side of [-1, 1]) {
    b.cylinder(side * 8.5, -1.4, -2.5, 1.5, 1.9, 6, [0.3, 0.3, 0.38], 0, 'z', 8);
    b.sphere(side * 12.2, 0.8, 1.5, 0.8, [1, 0.3, 0.15], (time * 2 + drone.id) % 1 < 0.2 ? 1.8 : 0.5, 1, 6);
  }
  return b.build();
}
