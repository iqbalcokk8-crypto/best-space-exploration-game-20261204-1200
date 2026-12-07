// LUMEN DRIFT — keyboard and mouse. One job: turn raw events into one
// small input object the simulation reads each frame.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    scan: false, interact: false, pause: false, restart: false, confirm: false,
    mouseX: 0, mouseY: 0, clicked: false, clickX: 0, clickY: 0,
    keys: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, canvas, hooks) {
  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code] !== undefined) { input[KEYMAP[e.code]] = true; input.keys.add(e.code); e.preventDefault(); }
    if (e.code === 'Space') { input.scan = true; e.preventDefault(); }
    if (e.code === 'KeyE') input.interact = true;
    if (e.code === 'KeyP' || e.code === 'Escape') input.pause = true;
    if (e.code === 'KeyR') input.restart = true;
    if (e.code === 'Enter') input.confirm = true;
    if (e.code === 'Digit1') hooks.dockChoice(0);
    if (e.code === 'Digit2') hooks.dockChoice(1);
    if (e.code === 'Digit3') hooks.dockChoice(2);
    if (e.code === 'Digit4') hooks.dockChoice(3);
    if (e.code === 'Digit5') hooks.dockChoice(4);
    if (e.code === 'Digit6') hooks.dockChoice(5);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code] !== undefined) { input[KEYMAP[e.code]] = false; input.keys.delete(e.code); }
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.clicked = true;
    hooks.click(input.clickX, input.clickY);
  });
}

export function endFrame(input) {
  input.scan = false;
  input.interact = false;
  input.pause = false;
  input.restart = false;
  input.confirm = false;
  input.clicked = false;
}
