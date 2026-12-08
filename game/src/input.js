// Keyboard and mouse state for Tendangan Senja. The game reads this module
// each fixed step; it never reads the DOM events itself.
//
// Keys: WASD / arrows move, Space shoot (hold to charge), X pass,
// Shift sprint, Tab switch player, P pause, M mute, R restart, Enter start.
// Mouse: click the grass to run there, click a teammate to pass to them.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootHeld: false,
    /** A click-to-move target in logical pitch coordinates, or null. */
    clickTarget: null,
    /** The teammate a click asked to pass to, or null. */
    passTarget: null,
    pressed: new Set(),
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function recomputeMove() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      state.moveX = x / len;
      state.moveY = y / len;
    } else {
      state.moveX = 0;
      state.moveY = 0;
    }
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.shootHeld = keys.has('Space');
  }

  function onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.code === 'Tab') event.preventDefault();
    const action = KEYMAP[event.code];
    if (action) keys.add(action);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.add(event.code);
    if (event.code === 'Space') keys.add('Space');
    if (!event.repeat) {
      if (event.code === 'KeyX') state.pressed.add('pass');
      if (event.code === 'Tab') state.pressed.add('switch');
      if (event.code === 'KeyP') state.pressed.add('pause');
      if (event.code === 'KeyM') state.pressed.add('mute');
      if (event.code === 'KeyR') state.pressed.add('restart');
      if (event.code === 'Enter') state.pressed.add('confirm');
    }
    recomputeMove();
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.delete(event.code);
    if (event.code === 'Space') keys.delete('Space');
    recomputeMove();
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onMouseDown(event) {
    const point = canvasPoint(event);
    state.clickTarget = point;
    state.passTarget = null;
  }

  function onBlur() {
    keys.clear();
    recomputeMove();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    state,
    /** Read and clear one-shot presses (pass / switch / pause / ...). */
    takePressed() {
      const out = new Set(state.pressed);
      state.pressed.clear();
      return out;
    },
    /** Read and clear the click-to-move target. */
    takeClickTarget() {
      const target = state.clickTarget;
      state.clickTarget = null;
      return target;
    },
    /** Read and clear a click-pass request. */
    takePassTarget() {
      const target = state.passTarget;
      state.passTarget = null;
      return target;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
