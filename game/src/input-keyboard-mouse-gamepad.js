// Keyboard + mouse-drag + gamepad input. Axes are smoothed so the stick
// feels like a stick; discrete presses queue for menus and toggles.
export function createInput(canvas) {
  const keys = new Set(), pressed = [];
  const mouse = { down: false, x: 0, y: 0, dx: 0, dy: 0 };
  const axis = { pitch: 0, roll: 0 };
  addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; });
  addEventListener('pointerup', () => { mouse.down = false; mouse.dx = 0; mouse.dy = 0; });
  addEventListener('pointermove', (e) => {
    if (!mouse.down) return;
    mouse.dx = (e.clientX - mouse.x) / 160; mouse.dy = (e.clientY - mouse.y) / 160;
  });
  const held = (...codes) => codes.some((c) => keys.has(c));
  return {
    keys, pressed, mouse,
    takePressed() { return pressed.splice(0, pressed.length); },
    sample(dt) {
      let pitch = (held('KeyW', 'ArrowUp') ? 1 : 0) - (held('KeyS', 'ArrowDown') ? 1 : 0);
      let roll = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
      let rudder = (held('KeyE') ? 1 : 0) - (held('KeyQ') ? 1 : 0);
      let throttleDelta = (held('ShiftLeft', 'ShiftRight') ? 1 : 0) - (held('ControlLeft', 'ControlRight') ? 1 : 0);
      let fire = held('Space'), brake = held('KeyB');
      if (mouse.down) { roll += Math.max(-1, Math.min(1, mouse.dx)); pitch += Math.max(-1, Math.min(1, -mouse.dy)); }
      // Gamepad: left stick flies, triggers throttle, A fire, Y autopilot.
      const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
      if (pad) {
        const dead = (v) => Math.abs(v) < 0.14 ? 0 : v;
        roll += dead(pad.axes[0] || 0);
        pitch += -dead(pad.axes[1] || 0);
        rudder += dead(pad.axes[2] || 0);
        throttleDelta += (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0);
        fire = fire || !!pad.buttons[0]?.pressed;
        brake = brake || !!pad.buttons[1]?.pressed;
        if (pad.buttons[3]?.pressed && !this._padY) pressed.push('KeyT');
        if (pad.buttons[9]?.pressed && !this._padStart) pressed.push('Enter');
        this._padY = !!pad.buttons[3]?.pressed; this._padStart = !!pad.buttons[9]?.pressed;
      }
      const smooth = (cur, target) => cur + (Math.max(-1, Math.min(1, target)) - cur) * Math.min(1, dt * 7);
      axis.pitch = smooth(axis.pitch, pitch); axis.roll = smooth(axis.roll, roll);
      return { pitch: axis.pitch, roll: axis.roll, rudder: Math.max(-1, Math.min(1, rudder)),
        throttleDelta, fire, brake, gamepad: !!pad };
    },
  };
}
export const CONTROLS_TEXT = 'W/S pitch · A/D roll · Q/E rudder · SHIFT/CTRL throttle · SPACE fire · T autopilot · G gear · F flaps · B brake · C camera · P pause · M mute';
