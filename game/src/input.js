// Keyboard and mouse, read as intent: a move direction, and one-shot actions the
// game consumes (pass, shoot, tackle, confirm, pause, mute). Holding shoot charges
// a shot; releasing it lets fly. Clicking a teammate passes to them; clicking open
// grass passes into that space.
export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_TACKLE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;
export const ACTION_MUTE = 32;

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let shootHeld = false;
  let shootStart = 0;
  let click = null;
  let shootReleased = 0;
  let shootCharge = 0;

  function keyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'KeyX' || event.code === 'KeyJ') queued |= ACTION_PASS;
    if (event.code === 'KeyC' || event.code === 'KeyL') {
      shootHeld = true;
      shootStart = performance.now();
    }
    if (event.code === 'Space') queued |= ACTION_TACKLE;
    if (event.code === 'Enter') queued |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
    if (event.code === 'KeyM') queued |= ACTION_MUTE;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function keyUp(event) {
    held.delete(event.code);
    if ((event.code === 'KeyC' || event.code === 'KeyL') && shootHeld) {
      shootHeld = false;
      shootCharge = Math.min(1, (performance.now() - shootStart) / 650);
      shootReleased = performance.now();
      queued |= ACTION_SHOOT;
    }
  }
  function mouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    queued |= ACTION_PASS;
  }
  function blur() {
    held.clear();
    shootHeld = false;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('blur', blur);

  return {
    // Normalised move direction from whatever movement keys are held.
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    shootChargeNow() {
      if (!shootHeld) return 0;
      return Math.min(1, (performance.now() - shootStart) / 650);
    },
    takeActions() {
      const out = queued;
      queued = 0;
      return out;
    },
    // The charge of the shot that was just released (0 when the action was a click).
    takeShootCharge() {
      const charge = shootCharge;
      shootCharge = 0;
      return charge;
    },
    takeClick() {
      const at = click;
      click = null;
      return at;
    },
    // True while the shoot key is still down (for the power bar).
    shootHeldNow() {
      return shootHeld;
    },
  };
}

// A scripted stand-in for the keyboard, used by the screenshot staging: the
// autopilot steers through it instead of real keys.
export function createScriptedInput() {
  let dir = { x: 0, y: 0 };
  let sprint = false;
  let queued = 0;
  let charge = 0;
  return {
    steer(d, run) {
      dir = d;
      sprint = !!run;
    },
    press(action, shotCharge = 0) {
      queued |= action;
      if (action & ACTION_SHOOT) charge = shotCharge;
    },
    direction: () => dir,
    sprinting: () => sprint,
    shootChargeNow: () => 0,
    takeActions() {
      const out = queued;
      queued = 0;
      return out;
    },
    takeShootCharge() {
      const c = charge;
      charge = 0;
      return c;
    },
    takeClick: () => null,
    shootHeldNow: () => false,
  };
}
