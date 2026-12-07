// Everything the eye sees, painted in layers: the stands and crowd, the pitch,
// the players and the ball, then the scoreboard, the clock, the banners and the
// screens. The scoreboard and clock are drawn on the canvas itself, so every
// screenshot carries them.
import { AWAY, BALL, HOME, PITCH, PLAYER, VIEW } from './config.js';
import { drawPitch } from './pitch.js';
import { SCREEN_OVER, SCREEN_TITLE } from './match.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlayer(ctx, p, isControlled, time) {
  // A soft shadow under the boots.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The shirt: a circle with a trim ring, shorts below, and the number on top.
  ctx.fillStyle = p.team.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.shirtTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // The goalkeeper wears gloves: yellow cuffs.
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(p.x - 11, p.y + 2, 3, 0, Math.PI * 2);
    ctx.arc(p.x + 11, p.y + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isControlled) {
    // A pulsing ring says "this one is yours", and a bar shows its stamina.
    const pulse = 15 + Math.sin(time * 5) * 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse + 3, 0, Math.PI * 2);
    ctx.stroke();
    const bw = 34;
    const bx = p.x - bw / 2;
    const by = p.y - 30;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, bx - 1, by - 1, bw + 2, 6, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina < PLAYER.tiredBelow ? '#ff5a3c' : '#7ee787';
    roundRect(ctx, bx, by, bw * (p.stamina / PLAYER.staminaMax), 4, 2);
    ctx.fill();
  }
  if (p.hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, match) {
  const { state } = match;
  const w = 420;
  const h = 56;
  const x = (VIEW.width - w) / 2;
  const y = 12;
  ctx.fillStyle = 'rgba(8, 18, 12, 0.82)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home kit chip, name and score.
  ctx.fillStyle = HOME.shirt;
  roundRect(ctx, x + 12, y + 16, 22, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(HOME.short, x + 42, y + 28);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${state.scoreHome} – ${state.scoreAway}`, x + w / 2, y + 28);
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(AWAY.short, x + w - 42, y + 28);
  ctx.fillStyle = AWAY.shirt;
  roundRect(ctx, x + w - 34, y + 16, 22, 22, 5);
  ctx.fill();
  // The clock and the half, under the score.
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.clockText()}  ·  ${match.halfText()}`, x + w / 2, y + h - 6);
  // Stamina of the controlled player, labelled, at the board's right.
  if (match.state.controlled && match.state.screen !== SCREEN_TITLE) {
    const p = match.state.controlled;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe8d8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`STAMINA ${Math.round(p.stamina)}`, VIEW.width - 18, y + 22);
  }
}

function drawHint(ctx, match) {
  if (match.state.screen !== 'play') return;
  ctx.fillStyle = 'rgba(8, 18, 12, 0.65)';
  roundRect(ctx, 12, VIEW.height - 34, 640, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#e8f2ea';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'Move WASD / arrows · X pass · hold C shoot (release to strike) · Shift sprint · Space tackle · click a teammate to pass',
    22, VIEW.height - 22,
  );
}

function drawBanner(ctx, match) {
  const b = match.state.banner;
  if (!b) return;
  const big = b.text === 'GOAL!' || b.text === 'FULL TIME';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (big) {
    ctx.fillStyle = 'rgba(8, 18, 12, 0.72)';
    roundRect(ctx, VIEW.width / 2 - 260, 250, 520, 120, 16);
    ctx.fill();
    ctx.fillStyle = b.text === 'GOAL!' ? '#ffd23e' : '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(b.text, VIEW.width / 2, 292);
    ctx.fillStyle = '#e8f2ea';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(b.sub, VIEW.width / 2, 338);
  } else {
    ctx.fillStyle = 'rgba(8, 18, 12, 0.72)';
    roundRect(ctx, VIEW.width / 2 - 220, 268, 440, 74, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(b.text, VIEW.width / 2, 292);
    ctx.fillStyle = '#cfe8d8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(b.sub, VIEW.width / 2, 322);
  }
}

function drawShotPower(ctx, match, input) {
  const charge = input.shootChargeNow();
  if (charge <= 0) return;
  const w = 200;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height - 70;
  ctx.fillStyle = 'rgba(8, 18, 12, 0.7)';
  roundRect(ctx, x - 6, y - 6, w + 12, 22, 8);
  ctx.fill();
  ctx.fillStyle = charge > 0.75 ? '#ff5a3c' : '#ffd23e';
  roundRect(ctx, x, y, w * charge, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER', x + w / 2, y - 12);
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(6, 14, 9, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FOXGLADE PARK  ·  UNDER THE LIGHTS', VIEW.width / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBERFIELD CUP', VIEW.width / 2, 240);
  ctx.fillStyle = '#e8f2ea';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Emberfield Foxes  vs  Thornwick Badgers', VIEW.width / 2, 300);
  ctx.fillStyle = '#cfe8d8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Five-a-side under the lights. Two 45-minute halves. Win the cup.', VIEW.width / 2, 336);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 420);
  ctx.fillStyle = '#9db8a6';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD move · X pass · hold C to shoot · Shift sprint · Space tackle · M mute', VIEW.width / 2, 452);
}

function drawFullTime(ctx, match) {
  const { state } = match;
  ctx.fillStyle = 'rgba(6, 14, 9, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 560;
  const h = 300;
  const x = (VIEW.width - w) / 2;
  const y = 180;
  ctx.fillStyle = 'rgba(8, 18, 12, 0.92)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${HOME.short} ${state.scoreHome} – ${state.scoreAway} ${AWAY.short}`, VIEW.width / 2, y + 116);
  ctx.fillStyle = '#e8f2ea';
  ctx.font = '18px system-ui, sans-serif';
  const line = state.scoreHome === state.scoreAway
    ? 'Honours even at Foxglade Park.'
    : `${state.scoreHome > state.scoreAway ? HOME.name : AWAY.name} lift the Emberfield Cup.`;
  ctx.fillText(line, VIEW.width / 2, y + 158);
  // The scorers, in order.
  ctx.fillStyle = '#cfe8d8';
  ctx.font = '16px system-ui, sans-serif';
  if (state.scorers.length === 0) {
    ctx.fillText('No goals — a goalless draw under the lights.', VIEW.width / 2, y + 196);
  } else {
    state.scorers.slice(0, 5).forEach((s, i) => {
      ctx.fillText(`${s.minute}′  ${s.name}  (${s.team === 'home' ? HOME.short : AWAY.short})`, VIEW.width / 2, y + 192 + i * 22);
    });
  }
  ctx.fillStyle = '#9db8a6';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press ENTER for the title screen', VIEW.width / 2, y + h - 24);
}

export function createRenderer(canvas, crowd) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return {
    draw(match, input) {
      const { state, teams, ball } = match;
      const time = state.time;
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      // The stands first, then the pitch, then the players and the ball. The
      // crowd is painted after the pitch so the stands show around it.
      ctx.fillStyle = '#1d3a24';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawPitch(ctx);
      crowd.draw(ctx, time);
      // The pass target: a ring on the teammate about to receive it.
      if (match.state.passTarget && time - match.state.passTargetAt < 0.9) {
        const t = match.state.passTarget;
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Players, sorted so the lower ones paint over the higher ones.
      const ordered = [...teams.all].sort((a, b) => a.y - b.y);
      for (const p of ordered) drawPlayer(ctx, p, p === state.controlled && state.screen !== SCREEN_TITLE, time);
      ball.draw(ctx);
      drawScoreboard(ctx, match);
      drawHint(ctx, match);
      drawShotPower(ctx, match, input);
      drawBanner(ctx, match);
      if (state.screen === SCREEN_TITLE) drawTitle(ctx, match);
      if (state.screen === SCREEN_OVER) drawFullTime(ctx, match);
      // A goal flashes the frame gold for a beat.
      if (state.goalFlash > 0) {
        ctx.fillStyle = `rgba(255, 210, 62, ${(state.goalFlash * 0.12).toFixed(3)})`;
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      }
    },
  };
}
