// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between three screens: title, play and
// full time.
//
// ?seed=N fixes the crowd and the AI's rolls. ?shot=kickoff|play|goal|fulltime
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createCrowd } from './crowd.js';
import { createMatch } from './match.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const audio = createAudio();
const crowd = createCrowd(random);
const match = createMatch(random, audio, crowd);
const renderer = createRenderer(canvas, crowd);

// A handle for play-testing: the score, the clock, the phase and the ball.
window.__soccer = {
  match,
  state: () => ({
    screen: match.state.screen,
    phase: match.state.phase,
    clock: match.clockText(),
    half: match.halfText(),
    score: match.scoreText(),
    scorers: match.state.scorers,
    ball: { x: Math.round(match.ball.x), y: Math.round(match.ball.y), z: Math.round(match.ball.z) },
  }),
};

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  stageShot(name, match, random);
  let painted = 0;
  function paint() {
    renderer.draw(match, { shootChargeNow: () => 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      match.step(STEP, input);
      accumulator -= STEP;
    }
    renderer.draw(match, input);
    const s = match.state;
    if (s.screen === 'play' && s.phase === 'play') {
      announce(`Emberfield Foxes ${s.scoreHome}, Thornwick Badgers ${s.scoreAway}. ${match.clockText()}, ${match.halfText()}.`);
    }
  }

  // Sound needs a gesture first: unlock it on the first key or click.
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  canvas.addEventListener('mousedown', () => audio.unlock(), { once: true });

  announce('Emberfield Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
