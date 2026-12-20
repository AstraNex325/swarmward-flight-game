// Input: keyboard flight controls and mouse-drag steering. Keys are read
// as held state each frame; presses (flaps, decisions, shop) queue as
// one-shot actions the game drains.

export class PilotInput {
  constructor(canvas) {
    this.keys = new Set();
    this.presses = [];
    this.mouseSteer = null;
    this.onAnyInput = null;

    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.presses.push(key);
      this.keys.add(key);
      this.onAnyInput?.();
    });
    window.addEventListener("keyup", (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener("blur", () => this.keys.clear());

    let dragging = false;
    canvas.addEventListener("pointerdown", (event) => {
      dragging = true;
      this.mouseSteer = { x: event.clientX, y: event.clientY, roll: 0, pitch: 0 };
      this.onAnyInput?.();
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!dragging || !this.mouseSteer) return;
      this.mouseSteer.roll = clamp((event.clientX - this.mouseSteer.x) / 160, -1, 1);
      this.mouseSteer.pitch = clamp(-(event.clientY - this.mouseSteer.y) / 160, -1, 1);
    });
    const endDrag = () => { dragging = false; this.mouseSteer = null; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
  }

  held(...keys) {
    return keys.some((k) => this.keys.has(k));
  }

  drainPresses() {
    const out = this.presses;
    this.presses = [];
    return out;
  }

  // The continuous flight controls for this frame.
  flightControls() {
    let roll = 0, pitch = 0, throttleDelta = 0;
    if (this.held("arrowleft", "a")) roll -= 1;
    if (this.held("arrowright", "d")) roll += 1;
    if (this.held("arrowup")) pitch += 1;
    if (this.held("arrowdown")) pitch -= 1;
    if (this.held("w")) throttleDelta += 0.55;
    if (this.held("s")) throttleDelta -= 0.55;
    if (this.mouseSteer) {
      roll = this.mouseSteer.roll;
      pitch = this.mouseSteer.pitch;
    }
    return {
      roll, pitch, throttleDelta,
      spray: this.held(" "),
      brake: this.held("b"),
    };
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
