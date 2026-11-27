// Keyboard, mouse and touch input, kept as plain edge-triggered state so the
// game loop can ask "was jump pressed this frame?" instead of tracking keys.

export function makeInput() {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: cleared once per frame
  let pointerJump = false;
  let pointerSlide = false;

  function isJumpCode(code) {
    return code === 'Space' || code === 'ArrowUp' || code === 'KeyW';
  }
  function isSlideCode(code) {
    return code === 'ArrowDown' || code === 'KeyS';
  }

  function onKeyDown(e) {
    if (isJumpCode(e.code) || isSlideCode(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onPointerDown(e) {
    // A tap is a jump; holding the lower half of the screen is a slide.
    const rect = e.target.getBoundingClientRect();
    const y = (e.clientY - rect.top) / rect.height;
    if (y > 0.62) pointerSlide = true;
    else pointerJump = true;
    pressed.add('Pointer');
  }
  function onPointerUp() {
    pointerSlide = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('blur', () => keys.clear());

  return {
    jumpHeld() {
      return keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || pointerJump;
    },
    slideHeld() {
      return keys.has('ArrowDown') || keys.has('KeyS') || pointerSlide;
    },
    jumpPressed() {
      return pressed.has('Space') || pressed.has('ArrowUp') || pressed.has('KeyW') || pressed.has('Pointer');
    },
    actionPressed() {
      return pressed.size > 0;
    },
    anyKey(code) {
      return pressed.has(code);
    },
    endFrame() {
      pressed.clear();
      pointerJump = false;
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    },
  };
}
