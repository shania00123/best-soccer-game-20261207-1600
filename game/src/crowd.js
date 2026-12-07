// The crowd in the stands: a few hundred specks, each with a fixed seat and a
// shirt colour, swaying gently — until a goal, when they leap and wave, and the
// whole stand ripples. The crowd is part of the feel: it reacts to the ball
// crossing the line.
import { CROWD, PITCH } from './config.js';

const SHIRTS = ['#e8722a', '#147a6e', '#f4f7ef', '#ffd23e', '#d94f3d', '#4d7dd9', '#f2a6c8', '#8a5a2b'];

export function createCrowd(random) {
  const people = [];
  const margin = 26;
  for (let i = 0; i < CROWD.count; i += 1) {
    // Seats ring the pitch: top and bottom banks, plus the two ends.
    const side = random.next();
    let x;
    let y;
    if (side < 0.42) {
      x = random.range(PITCH.x - 110, PITCH.x + PITCH.width + 110);
      y = random.range(margin + 6, PITCH.y - 16);
    } else if (side < 0.84) {
      x = random.range(PITCH.x - 110, PITCH.x + PITCH.width + 110);
      y = random.range(PITCH.y + PITCH.height + 16, 720 - margin - 6);
    } else if (side < 0.92) {
      x = random.range(margin + 6, PITCH.x - 74);
      y = random.range(PITCH.y, PITCH.y + PITCH.height);
    } else {
      x = random.range(PITCH.x + PITCH.width + 74, 1280 - margin - 6);
      y = random.range(PITCH.y, PITCH.y + PITCH.height);
    }
    people.push({
      x, y,
      shirt: random.pick(SHIRTS),
      phase: random.range(0, Math.PI * 2),
      speed: random.range(1.2, 2.6),
      size: random.range(2.2, 3.6),
    });
  }
  let excitement = 0; // 0 calm … 1 the stand is bouncing
  let wave = 0; // a ripple travelling around the stands after a goal

  return {
    excite(strength = 1) {
      excitement = Math.min(1, excitement + strength);
      wave = 1;
    },
    update(dt) {
      excitement = Math.max(0, excitement - dt * 0.25);
      if (wave > 0) wave = Math.max(0, wave - dt * 0.45);
    },
    excitement() {
      return excitement;
    },
    draw(ctx, time) {
      for (const p of people) {
        const sway = Math.sin(time * p.speed + p.phase) * 1.2;
        // A goal sends a wave around the ground: each seat jumps as it passes.
        const waveAt = Math.sin((p.x + p.y) * 0.012 - wave * 22) * wave * 7;
        const jump = excitement * (Math.abs(Math.sin(time * 9 + p.phase)) * 7 + waveAt);
        ctx.fillStyle = p.shirt;
        ctx.beginPath();
        ctx.arc(p.x + sway, p.y - jump, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}
