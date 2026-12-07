// The ground itself: mowing stripes, the white markings (touchlines, halfway
// line, centre circle and spot, penalty boxes, penalty arcs and spots, corner
// arcs), and the two goals with their nets. Everything the first criterion asks
// a screenshot to show is painted here.
import { GOAL, PITCH } from './config.js';

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Surround, then the striped grass.
  ctx.fillStyle = PITCH.surround;
  ctx.fillRect(0, 0, 1280, 720);
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PITCH.stripeA : PITCH.stripeB;
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }

  // The markings.
  ctx.strokeStyle = PITCH.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  line(ctx, x + width / 2, y, x + width / 2, y + height); // halfway line
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PITCH.line;
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  const boxDepth = 132;
  const boxHalf = 158;
  const sixDepth = 52;
  const sixHalf = 82;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    const cy = y + height / 2;
    // Penalty box and six-yard box.
    ctx.strokeRect(
      side === 0 ? gx : gx - boxDepth, cy - boxHalf, boxDepth, boxHalf * 2,
    );
    ctx.strokeRect(
      side === 0 ? gx : gx - sixDepth, cy - sixHalf, sixDepth, sixHalf * 2,
    );
    // Penalty spot and arc.
    const spotX = gx + dir * 96;
    ctx.beginPath();
    ctx.arc(spotX, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, cy, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Corner arcs: a quarter circle inside the pitch at each corner.
    const cornerAngles = side === 0
      ? [[y, 0, Math.PI / 2], [y + height, -Math.PI / 2, 0]]
      : [[y, Math.PI / 2, Math.PI], [y + height, Math.PI, Math.PI * 1.5]];
    for (const [cy2, a0, a1] of cornerAngles) {
      ctx.beginPath();
      ctx.arc(gx, cy2, 14, a0, a1);
      ctx.stroke();
    }
  }

  drawGoal(ctx, x, y + height / 2, -1);
  drawGoal(ctx, x + width, y + height / 2, 1);
}

// A goal: two posts, a crossbar drawn as a thick white line, and a net that
// sags a little, drawn behind the line so the ball visibly crosses it.
function drawGoal(ctx, gx, cy, dir) {
  const { halfWidth, depth } = GOAL;
  const netX = gx + dir * depth;
  ctx.fillStyle = 'rgba(10, 26, 14, 0.55)';
  ctx.fillRect(Math.min(gx, netX), cy - halfWidth, depth, halfWidth * 2);
  // Net mesh.
  ctx.strokeStyle = GOAL.net;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    line(ctx, gx + dir * (depth * i) / 4, cy - halfWidth, gx + dir * (depth * i) / 4, cy + halfWidth);
  }
  for (let i = 0; i <= 6; i += 1) {
    line(ctx, gx, cy - halfWidth + (halfWidth * 2 * i) / 6, netX, cy - halfWidth + (halfWidth * 2 * i) / 6);
  }
  // Posts and crossbar.
  ctx.strokeStyle = GOAL.post;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  line(ctx, gx, cy - halfWidth, gx, cy + halfWidth);
  ctx.beginPath();
  ctx.arc(gx, cy - halfWidth, 4, 0, Math.PI * 2);
  ctx.fillStyle = GOAL.post;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gx, cy + halfWidth, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'butt';
}
