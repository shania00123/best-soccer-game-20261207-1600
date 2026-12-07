// The footballers: ten outfielders and two keepers. Each one has a formation spot,
// a stamina tank, and a job that changes with the ball: support runs and shape when
// their team has it, pressing and marking when they have not. The human plays the
// Foxes player nearest the ball; the rest of the Foxes think for themselves.
import { AWAY, BALL, FORMATION, HOME, KEEPER, PITCH, PLAYER } from './config.js';

const FOX_NAMES = ['A. Fern', 'B. Moss', 'C. Wren', 'D. Alder', 'E. Brook'];
const BADGER_NAMES = ['F. Thorne', 'G. Slate', 'H. Bramble', 'I. Flint', 'J. Rowan'];

function spotFor(team, index, ballX, ballY) {
  const f = FORMATION[index];
  // The formation leans toward the ball: the whole shape shifts up the pitch
  // with it, so a move is built by the team, not one chaser.
  const lean = 0.16;
  const bx = (ballX - (PITCH.x + PITCH.width / 2)) / PITCH.width;
  const by = (ballY - (PITCH.y + PITCH.height / 2)) / PITCH.height;
  const fx = f.x + bx * lean * (f.role === 'GK' ? 0.25 : 1);
  const fy = f.y + by * 0.1;
  const fromOwnGoal = team.attackDir === 1 ? fx : 1 - fx;
  return {
    x: PITCH.x + fromOwnGoal * PITCH.width,
    y: PITCH.y + Math.min(0.94, Math.max(0.06, fy)) * PITCH.height,
  };
}

export function createPlayer(team, index) {
  const names = team.key === 'home' ? FOX_NAMES : BADGER_NAMES;
  return {
    team,
    index,
    role: FORMATION[index].role,
    name: names[index],
    number: index + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team.attackDir,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    tackleAt: -10,
    protectUntil: 0, // first touch after a restart: tackles cannot win it yet
    hasBall: false,
    kickCooldown: 0,
    // Where this player wants to be right now (AI target).
    tx: 0,
    ty: 0,
  };
}

export function createTeams() {
  const home = [0, 1, 2, 3, 4].map((i) => createPlayer(HOME, i));
  const away = [0, 1, 2, 3, 4].map((i) => createPlayer(AWAY, i));
  return { home, away, all: [...home, ...away] };
}

function clampToPitch(p) {
  p.x = Math.min(PITCH.x + PITCH.width - 8, Math.max(PITCH.x + 8, p.x));
  p.y = Math.min(PITCH.y + PITCH.height - 8, Math.max(PITCH.y + 8, p.y));
}

function tiredFactor(p) {
  return p.stamina < PLAYER.tiredBelow ? PLAYER.tiredSpeed : 1;
}

function moveToward(p, tx, ty, dt, maxSpeed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= Math.pow(0.0001, dt);
    p.vy *= Math.pow(0.0001, dt);
  } else {
    const want = Math.min(maxSpeed, d * 6);
    p.vx += ((dx / d) * want - p.vx) * Math.min(1, PLAYER.accel * dt / want + 0.2);
    p.vy += ((dy / d) * want - p.vy) * Math.min(1, PLAYER.accel * dt / want + 0.2);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > maxSpeed) {
      p.vx = (p.vx / sp) * maxSpeed;
      p.vy = (p.vy / sp) * maxSpeed;
    }
    p.faceX = dx / d;
    p.faceY = dy / d;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
}

// The keeper's job: stand on the goal line, track the ball across it, and dive
// at a shot that is coming in. They stand on the angle: the line from the ball
// through the centre of the goal, met at their line — so a ball on the wing
// pulls them toward the near post and the far corner stays open to a placed
// shot. A dive reads the shot's line part-way ahead (KEEPER.diveLead): a keeper
// who read it perfectly would save everything, so the read is partial.
function keeperTarget(p, ball, team) {
  const goalX = team.attackDir === 1 ? PITCH.x + 16 : PITCH.x + PITCH.width - 16;
  const goalCentreX = team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const cy = PITCH.y + PITCH.height / 2;
  const along = (goalX - ball.x) / (goalCentreX - ball.x || 1);
  const angleY = ball.y + (cy - ball.y) * Math.max(0, Math.min(1, along));
  const standY = cy + Math.max(-64, Math.min(64, angleY - cy));
  const shotClose = Math.abs(ball.x - goalX) < KEEPER.diveTrigger;
  // A shot is a ball flying fast at the goal. The keeper commits to the dive
  // for the whole flight — a rising ball is still a ball to save.
  const ballComing = ball.z < 90 && Math.hypot(ball.vx, ball.vy) > 380
    && ((team.attackDir === 1 && ball.vx < 0) || (team.attackDir === -1 && ball.vx > 0));
  if (ballComing && shotClose) {
    const t = Math.max(0, Math.min(0.5, Math.abs(ball.x - goalX) / Math.max(1, Math.abs(ball.vx))));
    // The read error: an angled shot is read late, so the dive ends short of
    // the far corner by an amount that grows with the shot's angle across the
    // mouth. A straight shot is read true.
    const angle = Math.min(1, Math.abs(ball.vy / (ball.vx || 1)));
    const error = angle * KEEPER.readError;
    return { x: goalX, y: ball.y + ball.vy * t * KEEPER.diveLead - Math.sign(ball.vy) * error, dive: true };
  }
  return { x: goalX, y: standY, dive: false };
}

// A save: a fast ball inside the keeper's reach is parried away from the goal —
// pushed back out and up, for either side to win. Without this a keeper could
// stand on the ball's line and still watch it fly past.
export function trySave(teams, ball) {
  for (const p of teams.all) {
    if (p.role !== 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d > KEEPER.parryRadius || ball.z > 70) continue;
    const towardGoal = (p.team.attackDir === 1 && ball.vx < 0) || (p.team.attackDir === -1 && ball.vx > 0);
    if (!towardGoal) continue;
    if (ball.speed() < BALL.trapSpeed) continue; // a slow ball is trapped, not parried
    // Parry it back out and wide, toward the nearest touchline, so the rebound
    // is not served straight back to the shooter.
    const cy = PITCH.y + PITCH.height / 2;
    ball.vx = -ball.vx * 0.3;
    ball.vy = (ball.y < cy ? -1 : 1) * 300 + ball.vy * 0.2;
    ball.vz = 150;
    ball.lastTouch = p.team.key;
    return p;
  }
  return null;
}

export function resetPositions(teams, ball) {
  for (const p of teams.all) {
    const spot = spotFor(p.team, p.index, ball.x, ball.y);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.hasBall = false;
    p.faceX = p.team.attackDir;
    p.faceY = 0;
  }
}

export function placeKickoff(teams, kickingTeam) {
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  for (const p of teams.all) {
    const spot = spotFor(p.team, p.index, cx, cy);
    // Kickoff shape: the kicking side's forwards start either side of the ball.
    if (p.team === kickingTeam && p.role === 'FW') {
      p.x = cx + (p.index === 3 ? -16 : 16) * kickingTeam.attackDir;
      p.y = cy + (p.index === 3 ? -18 : 18);
    } else {
      p.x = spot.x;
      p.y = spot.y;
    }
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.faceX = p.team.attackDir;
    p.faceY = 0;
  }
  const taker = teams[kickingTeam.key === 'home' ? 'home' : 'away'].find((p) => p.role === 'FW' && p.index === 3);
  taker.hasBall = true;
  return taker;
}

// Who has the ball, or null when it is loose.
export function ballCarrier(teams) {
  return teams.all.find((p) => p.hasBall) || null;
}

// The Foxes player the human controls: the outfielder nearest the ball.
export function pickControlled(teams, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of teams.home) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// A pass: pick the teammate best aligned with the aim (or the clicked one), and
// lead them — the ball travels to where they will be, not where they stand.
export function choosePassTarget(teams, passer, aimX, aimY, clicked) {
  const mates = teams[passer.team.key].filter((p) => p !== passer && p.role !== 'GK');
  if (clicked) {
    let best = null;
    let bestD = Infinity;
    for (const p of mates) {
      const d = Math.hypot(p.x - clicked.x, p.y - clicked.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < 130) return best;
  }
  let best = null;
  let bestScore = -Infinity;
  const aimLen = Math.hypot(aimX, aimY) || 1;
  const ax = aimX / aimLen;
  const ay = aimY / aimLen;
  for (const p of mates) {
    const dx = p.x - passer.x;
    const dy = p.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx / d) * ax + (dy / d) * ay;
    // Prefer a well-aligned, open teammate in space over a marked one.
    const score = align * 2 - d / 700 + (p.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function passBall(ball, passer, target) {
  const leadX = target.x + target.vx * BALL.passLead;
  const leadY = target.y + target.vy * BALL.passLead;
  passer.hasBall = false;
  // Weight the pass by the distance: a short ball arrives soft enough to trap,
  // a long one still travels. A pass that arrives too hot runs through the
  // receiver and straight to the other side.
  const dist = Math.hypot(leadX - ball.x, leadY - ball.y);
  const speed = Math.min(BALL.passSpeed, Math.max(220, dist * 2.1));
  ball.kick(leadX - ball.x, leadY - ball.y, speed, 0, passer.team.key);
  return target;
}

export function shootBall(ball, shooter, charge) {
  const goalX = shooter.team.attackDir === 1
    ? PITCH.x + PITCH.width + 10
    : PITCH.x - 10;
  // Aim at the far corner from the shooter's line, with a little of the run's
  // angle in it, so a shaped shot bends away from the keeper.
  const cy = PITCH.y + PITCH.height / 2;
  const farSide = shooter.y < cy ? 1 : -1;
  const aimY = cy + farSide * 30 + shooter.faceY * 24;
  const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * charge;
  const lift = BALL.shotLiftMin + (BALL.shotLiftMax - BALL.shotLiftMin) * charge;
  shooter.hasBall = false;
  ball.kick(goalX - ball.x, aimY - ball.y, speed, lift, shooter.team.key);
}

export function updatePlayers(teams, ball, dt, time, controlled, input, canControl) {
  const carrier = ballCarrier(teams);
  const carrierTeam = carrier ? carrier.team : null;
  for (const p of teams.all) {
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    const isControlled = canControl && p === controlled;
    const tired = tiredFactor(p);
    if (isControlled) {
      const dir = input.direction();
      const sprint = input.sprinting() && (dir.x !== 0 || dir.y !== 0);
      if (sprint && p.stamina > 0) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
      else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.regen * dt);
      // Dribbling costs pace: the ball at your feet is slower than a free run.
      const dribble = p.hasBall ? 0.86 : 1;
      const speed = (sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * tired * dribble;
      const tx = p.x + dir.x * 60;
      const ty = p.y + dir.y * 60;
      moveToward(p, tx, ty, dt, speed);
      if (dir.x !== 0 || dir.y !== 0) {
        p.faceX = dir.x;
        p.faceY = dir.y;
      }
      continue;
    }

    // Stamina recovers for everyone else while they jog.
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.regen * dt);

    if (p.role === 'GK') {
      const t = keeperTarget(p, ball, p.team);
      moveToward(p, t.x, t.y, dt, t.dive ? KEEPER.diveSpeed : PLAYER.walkSpeed * 0.9);
      continue;
    }

    // The carrier dribbles: up the pitch toward the goal, veering away from the
    // nearest opponent so a straight chase does not catch them.
    if (carrier === p) {
      const goalX = p.team.attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x;
      const goalY = PITCH.y + PITCH.height / 2;
      let nearestFoe = null;
      let nearestD = Infinity;
      for (const foe of teams[p.team.key === 'home' ? 'away' : 'home']) {
        const d = Math.hypot(foe.x - p.x, foe.y - p.y);
        if (d < nearestD) {
          nearestD = d;
          nearestFoe = foe;
        }
      }
      let tx = goalX;
      // Hold the lane: the carrier keeps most of their width as they advance,
      // so the attack comes down a wing and the shot goes across the keeper,
      // rather than converging on the centre where the defence is set.
      let ty = goalY + (p.y - goalY) * 0.5;
      if (nearestFoe && nearestD < 90) {
        // Sidestep away from the press.
        const away = p.y < nearestFoe.y ? -1 : 1;
        ty += away * 60;
      }
      // In open field the carrier sprints, just as the human does; under a
      // press they keep the ball close and look for the pass. Sprinting costs
      // stamina (the regen above is undone here, so the net drain matches).
      const openField = !nearestFoe || nearestD > 70;
      if (openField) p.stamina = Math.max(0, p.stamina - (PLAYER.sprintDrain + PLAYER.regen) * dt);
      const dribbleSpeed = (openField ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * 0.95 * tired * 0.86;
      moveToward(p, tx, ty, dt, dribbleSpeed);
      continue;
    }

    const hasIt = carrierTeam === p.team;
    if (carrier && !hasIt) {
      // Defending: the nearest outfielder presses the carrier — sprinting to
      // close down, which costs stamina just as it costs the human's — and the
      // rest drop goal-side and mark, so pressing is a team shape, not a chase.
      const distToBall = Math.hypot(p.x - ball.x, p.y - ball.y);
      let nearest = true;
      for (const mate of teams[p.team.key]) {
        if (mate === p || mate.role === 'GK') continue;
        if (Math.hypot(mate.x - ball.x, mate.y - ball.y) < distToBall - 6) nearest = false;
      }
      if (nearest) {
        const pressing = distToBall > 30;
        if (pressing && p.stamina > 0) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
        const pressSpeed = (pressing ? PLAYER.sprintSpeed : PLAYER.walkSpeed * 1.08) * tired;
        moveToward(p, ball.x, ball.y, dt, pressSpeed);
        // Close enough, and the press becomes a tackle: the ball pops loose.
        // A tackle is not free: it needs a beat to recover, and a player who
        // has just received the ball cannot be robbed on their first touch.
        if (distToBall < PLAYER.tackleRange + 10 && time - p.tackleAt > 1.6) {
          tryTackle(teams, ball, p, time);
        }
      } else {
        // The rest get goal-side of the ball, between it and their own goal, so
        // a shot has to travel through them: a defender in the lane blocks it.
        // They cover the middle of the goal, not the ball's exact line, so a
        // ball placed wide of them still has a lane to the far corner.
        const ownGoalX = p.team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
        const towardGoal = ownGoalX > ball.x ? 1 : -1;
        const laneX = ball.x + towardGoal * 70;
        const cy = PITCH.y + PITCH.height / 2;
        const laneY = (ball.y + cy) / 2 + (p.index % 2 === 0 ? -30 : 30);
        moveToward(p, laneX, laneY, dt, PLAYER.walkSpeed * 0.95 * tired);
      }
      continue;
    }

    // Attacking without the ball: hold the shape, shifted toward the ball, and
    // forwards bend their runs into the space ahead of it.
    const spot = spotFor(p.team, p.index, ball.x, ball.y);
    let tx = spot.x;
    let ty = spot.y;
    if (p.role === 'FW' && carrier && carrier !== p) {
      tx += carrier.team.attackDir * 46;
      ty += (ball.y > PITCH.y + PITCH.height / 2 ? -1 : 1) * 18;
    }
    moveToward(p, tx, ty, dt, PLAYER.walkSpeed * 0.95 * tired);
  }

  // The carrier dribbles: the ball stays at their feet, a step ahead.
  if (carrier) {
    const ahead = 14;
    ball.x = carrier.x + carrier.faceX * ahead;
    ball.y = carrier.y + carrier.faceY * ahead;
    ball.z = 0;
    ball.vx = carrier.vx;
    ball.vy = carrier.vy;
  }
}

// A block: a fast ball that runs into an outfielder in its path is stopped
// dead and ricochets away. Defenders who get goal-side of the ball earn their
// blocks; a pass threaded through a defender can be cut out the same way.
export function tryBlock(teams, ball) {
  if (ball.speed() < 300 || ball.z > 50) return null;
  for (const p of teams.all) {
    if (p.role === 'GK' || p.hasBall) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d > 18) continue;
    ball.vx *= -0.25;
    ball.vy = (ball.y - p.y) * 4 + ball.vy * 0.2;
    ball.vz = 90;
    ball.lastTouch = p.team.key;
    return p;
  }
  return null;
}

// A loose ball is trapped by the first player close enough while it is slow;
// a fast ball runs through and must be chased.
export function trapLooseBall(teams, ball) {
  if (ball.z > 26) return null;
  if (ball.speed() > BALL.trapSpeed) return null;
  let best = null;
  let bestD = Infinity;
  for (const p of teams.all) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < BALL.controlRadius && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    best.hasBall = true;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.lastTouch = best.team.key;
  }
  return best;
}

// A tackle: the defender lunges at the carrier. Close enough and the ball pops
// loose for either side to win.
export function tryTackle(teams, ball, tackler, time) {
  if (time - tackler.tackleAt < PLAYER.tackleCooldown) return false;
  if (tackler.stamina < PLAYER.tackleCost) return false;
  const carrier = ballCarrier(teams);
  if (!carrier || carrier.team === tackler.team) return false;
  // First touch after a restart is protected: the game lets the taker settle.
  if (time < (carrier.protectUntil || 0)) return false;
  const d = Math.hypot(tackler.x - carrier.x, tackler.y - carrier.y);
  if (d > PLAYER.tackleRange + 14) return false;
  tackler.tackleAt = time;
  tackler.stamina -= PLAYER.tackleCost;
  // Lunge toward the carrier.
  tackler.vx = ((carrier.x - tackler.x) / d) * 420;
  tackler.vy = ((carrier.y - tackler.y) / d) * 420;
  if (d < PLAYER.tackleRange) {
    carrier.hasBall = false;
    // A won tackle pops the ball loose, slowly, for either side to win — the
    // tackler is right there and usually gathers it.
    ball.kick(carrier.x - tackler.x, carrier.y - tackler.y, 130, 40, tackler.team.key);
    ball.x = carrier.x;
    ball.y = carrier.y;
    return true;
  }
  return false;
}
