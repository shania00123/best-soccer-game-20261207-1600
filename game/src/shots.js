// The screenshot scenes behind ?shot=kickoff|play|goal|fulltime. Each one plays
// the real match forward from a fresh kickoff, steered by an autopilot that chases
// the ball, passes when pressed and shoots in range — so every frame is what a
// real game looks like, and the same seed always stages the same frame.
import { ACTION_PASS, ACTION_SHOOT, createScriptedInput } from './input.js';
import { PITCH, STEP } from './config.js';
import { ballCarrier } from './players.js';

// Steer the controlled Foxes player for one step: chase the ball, carry it up
// the pitch, pass when a Badger gets too close, shoot when the goal is in range.
function autopilot(match, input) {
  const { state, teams, ball } = match;
  const me = state.controlled;
  if (!me) return;
  const carrier = ballCarrier(teams);
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  if (carrier === me) {
    const dGoal = Math.hypot(goalX - me.x, goalY - me.y);
    let nearestFoe = Infinity;
    for (const foe of teams.away) {
      nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - me.x, foe.y - me.y));
    }
    if (dGoal < 300 && Math.abs(me.y - goalY) < 190) {
      input.press(ACTION_SHOOT, 0.75);
      return;
    }
    if (nearestFoe < 52) {
      input.press(ACTION_PASS);
      return;
    }
    const dx = goalX - me.x;
    const dy = (goalY - me.y) * 0.4;
    const len = Math.hypot(dx, dy) || 1;
    input.steer({ x: dx / len, y: dy / len }, me.stamina > 40);
    return;
  }
  // Without the ball: run at it, and tackle when close.
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const d = Math.hypot(dx, dy) || 1;
  input.steer({ x: dx / d, y: dy / d }, d > 120 && me.stamina > 30);
}

function stepMatch(match, input, steps) {
  for (let i = 0; i < steps; i += 1) {
    autopilot(match, input);
    match.step(STEP, input);
  }
}

/**
 * Set `match` to the named scene and return how long to keep stepping it before
 * the frame is taken (0 means the scene is already the frame).
 */
export function stageShot(name, match, random) {
  const input = createScriptedInput();
  match.startMatch();
  if (name === 'kickoff') {
    stepMatch(match, input, Math.floor(0.1 / STEP));
    return { extraSteps: 0 };
  }
  if (name === 'goal') {
    // Play until the Foxes score, then hold the celebration for half a second.
    for (let t = 0; t < 240; t += 1) {
      stepMatch(match, input, Math.floor(1 / STEP));
      if (match.state.phase === 'goal' && match.state.lastGoalTeam?.key === 'home') {
        stepMatch(match, input, Math.floor(0.5 / STEP));
        return { extraSteps: 0 };
      }
      if (match.state.screen === 'over') break;
    }
    // No goal came in four minutes of play: stage a breakaway the honest way —
    // put the ball at a forward's feet near the box and let the shot fly.
    const fwd = match.teams.home.find((p) => p.role === 'FW');
    match.ball.place(fwd.x + 40, fwd.y);
    fwd.hasBall = true;
    match.state.phase = 'play';
    input.press(ACTION_SHOOT, 0.85);
    stepMatch(match, input, Math.floor(1.6 / STEP));
    return { extraSteps: 0 };
  }
  if (name === 'fulltime') {
    // Play the whole match out.
    while (match.state.screen !== 'over') {
      stepMatch(match, input, Math.floor(1 / STEP));
    }
    return { extraSteps: 0 };
  }
  // play: about half an hour of game time, mid-match.
  while (match.state.clock < 32 && match.state.screen !== 'over') {
    stepMatch(match, input, Math.floor(1 / STEP));
  }
  return { extraSteps: 0 };
}
