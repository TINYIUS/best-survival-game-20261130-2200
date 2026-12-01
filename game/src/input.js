// Keyboard and mouse: WASD or arrows to walk, mouse to aim, click to swing the axe,
// E to gather, 1/2/7 to build, 3/5/6 to eat, 4 to cook at a fire. Edge-triggered actions
// are handed out once through takeActions(), held keys through direction() and gatherHeld.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD_FIRE = 4;
export const ACTION_BUILD_SHELTER = 8;
export const ACTION_EAT_BERRY = 16;
export const ACTION_COOK = 32;
export const ACTION_EAT_COOKED = 64;
export const ACTION_MUTE = 128;
export const ACTION_BUILD_TRAP = 256;
export const ACTION_EAT_MUSHROOM = 512;
export const ACTION_CRAFT_TORCH = 1024;
export const ACTION_CRAFT_BANDAGE = 2048;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  Digit1: ACTION_BUILD_FIRE,
  Digit2: ACTION_BUILD_SHELTER,
  Digit3: ACTION_EAT_BERRY,
  Digit4: ACTION_COOK,
  Digit5: ACTION_EAT_COOKED,
  Digit6: ACTION_EAT_MUSHROOM,
  Digit7: ACTION_BUILD_TRAP,
  Digit8: ACTION_CRAFT_TORCH,
  Digit9: ACTION_CRAFT_BANDAGE,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const keys = new Set();
  let pending = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let attackQueued = false;

  function onKeyDown(e) {
    if (e.repeat) return;
    keys.add(e.code);
    const action = KEY_ACTIONS[e.code];
    if (action) pending |= action;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
  }
  function onMouseDown(e) {
    if (e.button !== 0) return;
    onMouseMove(e);
    mouseDown = true;
    attackQueued = true;
    pending |= ACTION_CONFIRM;
  }
  function onMouseUp(e) {
    if (e.button === 0) mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      return { x, y };
    },
    gatherHeld() {
      return keys.has('KeyE');
    },
    mouse() {
      return { x: mouseX, y: mouseY, down: mouseDown };
    },
    takeAttack() {
      const queued = attackQueued;
      attackQueued = false;
      return queued;
    },
    takeActions() {
      const actions = pending;
      pending = 0;
      return actions;
    },
  };
}
