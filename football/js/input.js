// Клавиатура, геймпад и сенсорный экран → одно состояние управления.
const keys = new Set(), pressed = new Set(); let prevPad = [];
export const touch = { x: 0, y: 0, sprint: false, shoot: false, slow: false };
export const look = { x: 0, y: 0 };
const GAME = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
export let active = false; export const setActive = v => { active = v; keys.clear(); pressed.clear(); touch.x = touch.y = 0; touch.sprint = touch.shoot = false; look.x = look.y = 0; };
addEventListener('keydown', e => { if (!active) return; if (GAME.includes(e.code)) e.preventDefault(); if (!e.repeat) pressed.add(e.code); keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
export const press = c => pressed.add(c);
export function read() {
  const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0, hit = (...c) => c.some(x => pressed.has(x));
  let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  let sprint = !!k('ShiftLeft', 'ShiftRight', 'KeyE') || touch.sprint, slow = !!k('KeyC', 'ControlLeft'), cam = hit('KeyV'), pause = hit('Escape', 'KeyP'), skip = hit('Space', 'Enter');
  let pass = hit('KeyF', 'KeyJ'), slide = hit('KeyQ', 'KeyL'), shoot = !!k('Space', 'KeyK') || touch.shoot, lx = look.x, ly = look.y; look.x = look.y = 0;
  if (touch.x || touch.y) { x = touch.x; y = touch.y; }
  const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (pad) {
    const b = i => !!pad.buttons[i]?.pressed, h = i => b(i) && !prevPad[i];
    const [px, py] = pad.axes; if (Math.hypot(px, py) > .18) { x = px; y = -py; }
    if (b(14) || b(15) || b(12) || b(13)) { x = b(15) - b(14); y = b(12) - b(13); }
    sprint ||= (pad.buttons[7]?.value || 0) > .3; slow ||= (pad.buttons[6]?.value || 0) > .3; cam ||= h(8); pause ||= h(9); skip ||= h(0); pass ||= h(0) || h(4); slide ||= h(2); shoot ||= b(1);
    const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0; if (Math.hypot(rx, ry) > .2) { lx += rx * 14; ly += ry * 9; }
    prevPad = pad.buttons.map(q => q.pressed);
  }
  pressed.clear(); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  return { x, y, sprint, slow, cam, pause, skip, pass, slide, shoot, lx, ly };
}
