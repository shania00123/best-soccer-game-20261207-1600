// The ball: a point with a height. It rolls with friction, flies with lift, and
// falls back under gravity; its shadow shrinks as it climbs, so a shot that rises
// reads at a glance. A pass travels flat and fast; a shot rises and bends.
import { BALL, GOAL, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    lastTouch: null, // 'home' | 'away' | null: who touched it last (for throw-ins)
    trail: [], // recent positions, for the motion trail

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.trail.length = 0;
    },
    place(x, y) {
      this.reset(x, y);
    },
    speed() {
      return Math.hypot(this.vx, this.vy);
    },
    // A kick from (x, y) in direction (dx, dy): speed along the ground, lift up.
    kick(dx, dy, speed, lift, team) {
      const len = Math.hypot(dx, dy) || 1;
      this.vx = (dx / len) * speed;
      this.vy = (dy / len) * speed;
      this.vz = lift;
      this.lastTouch = team;
    },
    step(dt) {
      this.trail.unshift({ x: this.x, y: this.y, z: this.z });
      if (this.trail.length > 14) this.trail.pop();
      const drag = Math.exp(-(this.z > 1 ? BALL.airDrag : BALL.groundDrag) * dt);
      this.vx *= drag;
      this.vy *= drag;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.z > 0 || this.vz !== 0) {
        this.z += this.vz * dt;
        this.vz -= BALL.gravity * dt;
        if (this.z <= 0) {
          this.z = 0;
          // A bounce keeps a little of the lift, and the roll keeps going.
          if (this.vz < -140) this.vz = -this.vz * 0.28;
          else this.vz = 0;
        }
      }
      // The ball stays inside the arena; the match logic decides what a crossing
      // of a line means (goal, throw-in, goal kick) and resets it.
      const m = 14;
      if (this.x < PITCH.x - GOAL.depth - m) this.x = PITCH.x - GOAL.depth - m;
      if (this.x > PITCH.x + PITCH.width + GOAL.depth + m) this.x = PITCH.x + PITCH.width + GOAL.depth + m;
      if (this.y < PITCH.y - m) { this.y = PITCH.y - m; this.vy = Math.abs(this.vy) * 0.4; }
      if (this.y > PITCH.y + PITCH.height + m) { this.y = PITCH.y + PITCH.height + m; this.vy = -Math.abs(this.vy) * 0.4; }
      if (this.speed() > BALL.maxSpeed) {
        const s = BALL.maxSpeed / this.speed();
        this.vx *= s;
        this.vy *= s;
      }
    },
    draw(ctx) {
      // The trail: a fading line that shows the ball travelling.
      for (let i = this.trail.length - 1; i >= 1; i -= 1) {
        const p = this.trail[i];
        const a = 0.35 * (1 - i / this.trail.length);
        ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(this.trail[i - 1].x, this.trail[i - 1].y - this.trail[i - 1].z);
        ctx.lineTo(p.x, p.y - p.z);
        ctx.stroke();
      }
      // The shadow on the turf, smaller the higher the ball flies.
      const shadowScale = Math.max(0.45, 1 - this.z / 320);
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, BALL.radius * shadowScale, BALL.radius * 0.55 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      // The ball itself: white with dark patches, so it reads at speed.
      const bx = this.x;
      const by = this.y - this.z;
      ctx.fillStyle = '#fbfbf7';
      ctx.beginPath();
      ctx.arc(bx, by, BALL.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#20242a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#20242a';
      ctx.beginPath();
      ctx.arc(bx - 2, by - 1, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx + 4, by + 3, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx + 1, by - 5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    },
  };
}
