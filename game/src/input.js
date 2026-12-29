// Keyboard and pointer input for the sheet. The mouse aims the line, A/D (or Q/E) turn the
// handle, holding Space or the mouse button charges weight and releasing delivers; while a
// stone travels the same hold sweeps. One-shot presses queue up so no tap is ever lost.

import { VIEW, clamp } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.mouse = { x: 776, y: 360, down: false, inside: true };
    this.keys = new Set();
    this.presses = [];
    this.wheelDelta = 0;
    canvas.addEventListener('pointermove', (event) => this.trackPointer(event));
    canvas.addEventListener('pointerdown', (event) => {
      this.trackPointer(event);
      this.mouse.down = true;
      this.presses.push('pointer');
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointerup', () => {
      this.mouse.down = false;
      this.presses.push('release');
    });
    canvas.addEventListener('pointerleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheelDelta += Math.sign(event.deltaY);
    }, { passive: false });
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      this.presses.push(event.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      if (event.code === 'Space') this.presses.push('release');
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
  }

  trackPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = clamp(((event.clientX - rect.left) / rect.width) * VIEW.width, 0, VIEW.width);
    this.mouse.y = clamp(((event.clientY - rect.top) / rect.height) * VIEW.height, 0, VIEW.height);
    this.mouse.inside = true;
  }

  held(code) {
    return this.keys.has(code);
  }

  charging() {
    return this.mouse.down || this.keys.has('Space');
  }

  /** Drain queued one-shot presses: key codes, 'pointer' and 'release'. */
  takePresses() {
    const taken = this.presses;
    this.presses = [];
    return taken;
  }

  takeWheel() {
    const taken = this.wheelDelta;
    this.wheelDelta = 0;
    return taken;
  }
}
