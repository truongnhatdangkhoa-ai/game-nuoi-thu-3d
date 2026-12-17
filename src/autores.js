// Sharpness that follows the computer's speed: every WINDOW seconds the average frame time is looked at. When the
// game runs slower than about 45 frames a second, the picture is drawn with fewer pixels (a step of 0.25 of the
// pixel ratio, down to MIN); when it runs at about 58 or more for a while, it goes back up, never past max.
// Nothing in the game is taken away: only how sharp the picture is.
export const MIN = 0.75, WINDOW = 2, SLOW = 1 / 45, FAST = 1 / 58, STEP = 0.25, CALM = 6;
export class AutoRes {
  constructor(max) { this.max = max; this.ratio = max; this.t = 0; this.n = 0; this.sum = 0; this.wait = 3; }
  // dt: this frame's seconds (unclamped). Returns the new ratio when it changes, else null.
  frame(dt) {
    if (dt > 0.5) return null;               // the tab was away: not a real frame
    if (this.wait > 0) { this.wait -= dt; return null; }
    this.t += dt; this.sum += dt; this.n++;
    if (this.t < WINDOW) return null;
    const avg = this.sum / this.n; this.t = 0; this.sum = 0; this.n = 0;
    let r = this.ratio;
    if (avg > SLOW && r > MIN) r = Math.max(MIN, r - STEP);
    else if (avg < FAST && r < this.max) { this.calm = (this.calm || 0) + WINDOW; if (this.calm >= CALM) { r = Math.min(this.max, r + STEP); this.calm = 0; } }
    else this.calm = 0;
    if (r === this.ratio) return null;
    if (r < this.ratio) this.calm = -CALM;    // after a step down, wait longer before trying a step up
    this.ratio = r; return r;
  }
}
