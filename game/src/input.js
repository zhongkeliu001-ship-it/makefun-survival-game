// Keyboard and pointer input. Held keys give a movement vector; one-shot presses
// (gather, attack, build, eat, pause) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
// A mouse click sets a walk target in field coordinates; the loop steers toward it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_ATTACK = 8;
export const ACTION_BUILD = 16;
export const ACTION_CYCLE = 32;
export const ACTION_COOK = 64;
export const ACTION_REST = 128;
export const ACTION_EAT_BERRY = 256;
export const ACTION_EAT_COCONUT = 512;
export const ACTION_EAT_FISH = 1024;
export const ACTION_EAT_COOKED = 2048;
export const ACTION_EAT_MEAT = 4096;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let clickTarget = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (event.code === 'Space') { if (!event.repeat) actions |= ACTION_ATTACK | ACTION_CONFIRM; }
    else if (event.code === 'Enter') { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (event.code === 'KeyE') { if (!event.repeat) actions |= ACTION_GATHER; }
    else if (event.code === 'KeyB') { if (!event.repeat) actions |= ACTION_BUILD; }
    else if (event.code === 'KeyQ') { if (!event.repeat) actions |= ACTION_CYCLE; }
    else if (event.code === 'KeyC') { if (!event.repeat) actions |= ACTION_COOK; }
    else if (event.code === 'KeyR') { if (!event.repeat) actions |= ACTION_REST; }
    else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACTION_EAT_BERRY; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACTION_EAT_COCONUT; }
    else if (event.code === 'Digit3') { if (!event.repeat) actions |= ACTION_EAT_FISH; }
    else if (event.code === 'Digit4') { if (!event.repeat) actions |= ACTION_EAT_COOKED; }
    else if (event.code === 'Digit5') { if (!event.repeat) actions |= ACTION_EAT_MEAT; }
    else if (event.code === 'KeyP' || event.code === 'Escape') { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false; right = false; up = false; down = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    // The canvas fills the window; the field is scaled to fit it.
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    clickTarget = {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Movement vector from held keys, each component in -1..1. */
    keys() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click's field coordinates, or null; cleared when taken. */
    takeClick() {
      const taken = clickTarget;
      clickTarget = null;
      return taken;
    },
    clearClick() { clickTarget = null; },
  };
}
