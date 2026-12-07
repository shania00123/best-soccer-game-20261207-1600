// The match: the clock, the score, and the states a game moves through —
// kickoff, play, goal, throw-in, half time, full time. The match can end: at
// 90:00 the whistle goes three times and the result screen follows.
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_TACKLE,
} from './input.js';
import {
  AWAY, BALL, GOAL, HOME, MATCH, PITCH,
} from './config.js';
import { createBall } from './ball.js';
import {
  ballCarrier, choosePassTarget, createTeams, passBall, pickControlled,
  placeKickoff, resetPositions, shootBall, trapLooseBall, tryBlock, trySave, tryTackle,
  updatePlayers,
} from './players.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function fmtClock(minutes) {
  const total = Math.floor(minutes);
  const m = Math.floor(total);
  const s = Math.floor((minutes - total) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createMatch(random, audio, crowd) {
  const ball = createBall();
  const teams = createTeams();
  const state = {
    screen: SCREEN_TITLE,
    phase: 'title', // title | kickoff | play | goal | throwin | halftime | fulltime
    phaseAt: 0,
    time: 0, // real seconds since the match started (drives animation)
    clock: 0, // game minutes, 0..90
    half: 1,
    scoreHome: 0,
    scoreAway: 0,
    scorers: [], // { name, team, minute } in order
    banner: null, // { text, sub, until }
    controlled: null,
    passTarget: null,
    passTargetAt: -10,
    lastGoalTeam: null,
    muted: false,
    goalFlash: 0,
    paused: false,
  };

  function showBanner(text, sub, seconds) {
    state.banner = { text, sub, until: state.time + seconds };
  }

  function startMatch() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.scorers = [];
    state.clock = 0;
    state.half = 1;
    state.screen = SCREEN_PLAY;
    kickoff(HOME);
    audio.unlock();
    audio.whistle();
    showBanner('KICK OFF', 'Emberfield Foxes vs Thornwick Badgers', 1.6);
  }

  function kickoff(team) {
    ball.place(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    const taker = placeKickoff(teams, team);
    taker.protectUntil = state.time + 1.5;
    state.controlled = pickControlled(teams, ball);
    state.phase = 'kickoff';
    state.phaseAt = state.time;
    state.passTarget = null;
  }

  function goalScored(team) {
    if (team.key === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    state.lastGoalTeam = team;
    // The scorer is the scoring side's player nearest the ball as it crossed.
    let scorer = teams[team.key][3];
    let bestD = Infinity;
    for (const p of teams[team.key]) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) {
        bestD = d;
        scorer = p;
      }
    }
    state.scorers.push({ name: scorer.name, team: team.key, minute: Math.floor(state.clock) + 1 });
    state.phase = 'goal';
    state.phaseAt = state.time;
    state.goalFlash = 1;
    // The ball stays where it crossed the line, in the net, for the celebration.
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    crowd.excite(1);
    audio.cheer();
    audio.horn();
    showBanner('GOAL!', `${scorer.name} scores for ${team.name}`, MATCH.goalCelebrateSeconds);
  }

  function restartAfterGoal() {
    // The conceding side kicks off.
    kickoff(state.lastGoalTeam.key === 'home' ? AWAY : HOME);
    audio.whistle();
  }

  function awardThrowIn(team, x, y) {
    state.phase = 'throwin';
    state.phaseAt = state.time;
    const ty = y < PITCH.y + PITCH.height / 2 ? PITCH.y + 10 : PITCH.y + PITCH.height - 10;
    ball.place(Math.min(PITCH.x + PITCH.width - 20, Math.max(PITCH.x + 20, x)), ty);
    const taker = teams[team.key].reduce((a, p) => {
      if (p.role === 'GK') return a;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      const ad = Math.hypot(a.x - ball.x, a.y - ball.y);
      return d < ad ? p : a;
    });
    taker.hasBall = true;
    taker.protectUntil = state.time + 1.0;
    state.controlled = pickControlled(teams, ball);
    showBanner('THROW-IN', `${team.short} to restart`, MATCH.throwInSeconds);
  }

  function awardGoalKick(team) {
    state.phase = 'throwin';
    state.phaseAt = state.time;
    const gk = teams[team.key][0];
    const gx = team.attackDir === 1 ? PITCH.x + 30 : PITCH.x + PITCH.width - 30;
    ball.place(gx, PITCH.y + PITCH.height / 2);
    gk.hasBall = true;
    gk.x = gx;
    gk.y = PITCH.y + PITCH.height / 2;
    state.controlled = pickControlled(teams, ball);
    showBanner('GOAL KICK', `${team.short} to restart`, MATCH.throwInSeconds);
  }

  function halfTime() {
    state.phase = 'halftime';
    state.phaseAt = state.time;
    state.half = 2;
    audio.whistle();
    showBanner('HALF TIME', `${HOME.short} ${state.scoreHome} – ${state.scoreAway} ${AWAY.short}`, 2.4);
  }

  function fullTime() {
    state.phase = 'fulltime';
    state.screen = SCREEN_OVER;
    state.phaseAt = state.time;
    state.banner = null; // the result panel carries the message, not the banner
    audio.whistle(true);
    crowd.excite(1);
  }

  // What crossing a line means. Goals count only inside the mouth and under the
  // bar; anywhere else off the goal line is a goal kick; off a touchline is a
  // throw-in to the side that did not touch it last.
  function checkLines() {
    // Only live play can cross a line into a decision: during a celebration or
    // a restart the ball is already where the last decision put it.
    if (state.phase !== 'play') return;
    const cy = PITCH.y + PITCH.height / 2;
    if (ball.x <= PITCH.x - 2) {
      if (Math.abs(ball.y - cy) < GOAL.halfWidth && ball.z < 60) goalScored(AWAY);
      else awardGoalKick(HOME);
      return;
    }
    if (ball.x >= PITCH.x + PITCH.width + 2) {
      if (Math.abs(ball.y - cy) < GOAL.halfWidth && ball.z < 60) goalScored(HOME);
      else awardGoalKick(AWAY);
      return;
    }
    if (ball.y <= PITCH.y - 2) {
      awardThrowIn(ball.lastTouch === 'home' ? AWAY : HOME, ball.x, ball.y);
      return;
    }
    if (ball.y >= PITCH.y + PITCH.height + 2) {
      awardThrowIn(ball.lastTouch === 'home' ? AWAY : HOME, ball.x, ball.y);
    }
  }

  function step(dt, input) {
    state.time += dt;
    if (state.banner && state.time > state.banner.until) state.banner = null;
    state.goalFlash = Math.max(0, state.goalFlash - dt * 0.8);
    crowd.update(dt);

    if (state.screen === SCREEN_TITLE) {
      // The title screen idles behind the menu: the teams hold their shape and
      // the ball rests at the centre spot.
      resetPositions(teams, ball);
      ball.place(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
      const actions = input.takeActions();
      if (actions & (ACTION_CONFIRM | ACTION_PASS)) {
        audio.click();
        startMatch();
      }
      return;
    }

    if (state.screen === SCREEN_OVER) {
      const actions = input.takeActions();
      if (actions & (ACTION_CONFIRM | ACTION_PASS)) {
        audio.click();
        state.screen = SCREEN_TITLE;
        state.phase = 'title';
      }
      return;
    }

    // Pausing freezes the match where it stands; the same key resumes it.
    if (state.paused) {
      const actions = input.takeActions();
      if (actions & ACTION_PAUSE) {
        state.paused = false;
        state.banner = null;
      }
      return;
    }

    // Timed phases run themselves out, then play resumes.
    if (state.phase === 'kickoff' && state.time - state.phaseAt >= MATCH.kickoffSeconds) {
      state.phase = 'play';
    }
    if (state.phase === 'goal' && state.time - state.phaseAt >= MATCH.goalCelebrateSeconds) {
      restartAfterGoal();
    }
    if (state.phase === 'throwin' && state.time - state.phaseAt >= MATCH.throwInSeconds) {
      state.phase = 'play';
    }
    if (state.phase === 'halftime' && state.time - state.phaseAt >= 2.6) {
      kickoff(AWAY);
      audio.whistle();
    }

    const actions = input.takeActions();
    if (actions & ACTION_PAUSE) {
      state.paused = true;
      showBanner('PAUSED', 'Press P to resume', 999);
      return;
    }
    if (actions & ACTION_MUTE) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
    }
    if (actions & ACTION_PASS) {
      const carrier = ballCarrier(teams);
      if (carrier && carrier.team.key === 'home' && state.phase === 'play') {
        const click = input.takeClick();
        const aim = click
          ? { x: click.x - carrier.x, y: click.y - carrier.y }
          : { x: carrier.faceX, y: carrier.faceY };
        const target = choosePassTarget(teams, carrier, aim.x, aim.y, click);
        if (target) {
          passBall(ball, carrier, target);
          state.passTarget = target;
          state.passTargetAt = state.time;
          audio.kick(0.45);
        }
      }
    }
    if (actions & ACTION_SHOOT) {
      const carrier = ballCarrier(teams);
      if (carrier && carrier.team.key === 'home' && state.phase === 'play') {
        const charge = Math.max(0.25, input.takeShootCharge());
        shootBall(ball, carrier, charge);
        audio.kick(0.5 + charge * 0.5);
      }
    }
    if (actions & ACTION_TACKLE) {
      if (state.controlled && state.phase === 'play') {
        tryTackle(teams, ball, state.controlled, state.time);
      }
    }

    // The AI shoots when it is in range and the angle is on: the Badgers are a
    // real threat, not scenery.
    const carrier = ballCarrier(teams);
    if (carrier && carrier.team.key === 'away' && state.phase === 'play' && carrier.kickCooldown <= 0) {
      const goalX = PITCH.x;
      const dGoal = Math.hypot(goalX - carrier.x, (PITCH.y + PITCH.height / 2) - carrier.y);
      const angle = Math.abs(carrier.y - (PITCH.y + PITCH.height / 2)) < 170;
      let nearestFoe = Infinity;
      for (const foe of teams.home) {
        nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - carrier.x, foe.y - carrier.y));
      }
      if (nearestFoe < 46) {
        // Pressed: work the ball to a teammate instead of losing it.
        const target = choosePassTarget(teams, carrier, carrier.faceX, carrier.faceY, null);
        if (target) {
          passBall(ball, carrier, target);
          audio.kick(0.35);
        }
        carrier.kickCooldown = 1.2;
      } else if (dGoal < 260 && angle) {
        shootBall(ball, carrier, 0.55 + random.next() * 0.4);
        carrier.kickCooldown = 1.4;
        audio.kick(0.8);
      } else if (dGoal > 420 && random.next() < 0.008) {
        // Or it works the ball wide with a pass up the line.
        const target = choosePassTarget(teams, carrier, carrier.faceX, carrier.faceY, null);
        if (target) {
          passBall(ball, carrier, target);
          audio.kick(0.4);
        }
        carrier.kickCooldown = 1.0;
      }
    }

    // Foxes AI teammates never shoot for the human; they pass when crowded.
    const foxCarrier = ballCarrier(teams);
    if (foxCarrier && foxCarrier.team.key === 'home' && foxCarrier !== state.controlled
      && state.phase === 'play' && foxCarrier.kickCooldown <= 0) {
      let nearestFoe = Infinity;
      for (const foe of teams.away) {
        nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - foxCarrier.x, foe.y - foxCarrier.y));
      }
      if (nearestFoe < 46) {
        const target = choosePassTarget(teams, foxCarrier, foxCarrier.faceX, foxCarrier.faceY, null);
        if (target) {
          passBall(ball, foxCarrier, target);
          audio.kick(0.35);
        }
        foxCarrier.kickCooldown = 1.2;
      }
    }

    if (state.phase === 'play') {
      state.clock += dt; // one real second is one game minute
      if (state.clock >= MATCH.halfMinutes * MATCH.halves) {
        fullTime();
      } else if (state.half === 1 && state.clock >= MATCH.halfMinutes) {
        halfTime();
      }
    }

    updatePlayers(teams, ball, dt, state.time, state.controlled, input, state.phase === 'play');
    if (!ballCarrier(teams)) {
      ball.step(dt);
      trySave(teams, ball);
      tryBlock(teams, ball);
      trapLooseBall(teams, ball);
      checkLines();
    }

    // The human's player follows the ball: switch when the ball changes hands.
    const next = pickControlled(teams, ball);
    if (next !== state.controlled) state.controlled = next;
  }

  return {
    state,
    teams,
    ball,
    startMatch,
    step,
    clockText() {
      return fmtClock(state.clock);
    },
    halfText() {
      if (state.screen === SCREEN_OVER) return 'FULL TIME';
      if (state.phase === 'halftime') return 'HALF TIME';
      return state.half === 1 ? '1ST HALF' : '2ND HALF';
    },
    scoreText() {
      return `${state.scoreHome} – ${state.scoreAway}`;
    },
  };
}
