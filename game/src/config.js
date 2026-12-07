// Emberfield Cup: every number the game is tuned from. One place to change the
// feel of the match — pitch size, team colours, speeds, stamina, clock, audio.
export const STEP = 1 / 60;

// Canvas the screenshots are taken at. The pitch sits inside the stands.
export const VIEW = { width: 1280, height: 720 };

// The pitch, in world units. Goals sit on the left (x = PITCH.x) and right edges.
export const PITCH = {
  x: 150, y: 96, width: 980, height: 528,
  line: '#f4f7ef', stripeA: '#3f9e4d', stripeB: '#379147',
  surround: '#2b6a35',
};

// Goal mouth: centred on each short edge, 96 units wide.
export const GOAL = { halfWidth: 48, depth: 26, post: '#f8faf5', net: 'rgba(255,255,255,0.55)' };

// The two clubs. Foxes (home, orange) kick off attacking right; Badgers (teal) left.
export const HOME = {
  key: 'home', name: 'Emberfield Foxes', short: 'FOX',
  shirt: '#e8722a', shirtTrim: '#ffffff', shorts: '#ffffff', socks: '#e8722a',
  attackDir: 1,
};
export const AWAY = {
  key: 'away', name: 'Thornwick Badgers', short: 'BAD',
  shirt: '#147a6e', shirtTrim: '#d8f3ee', shorts: '#123a33', socks: '#147a6e',
  attackDir: -1,
};

// Five a side: goalkeeper, two defenders, two forwards. Spots are fractions of the
// pitch measured from the team's own goal line, so a formation mirrors cleanly.
export const FORMATION = [
  { role: 'GK', x: 0.03, y: 0.50 },
  { role: 'DF', x: 0.28, y: 0.26 },
  { role: 'DF', x: 0.28, y: 0.74 },
  { role: 'FW', x: 0.58, y: 0.32 },
  { role: 'FW', x: 0.58, y: 0.68 },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  sprintSpeed: 238,
  accel: 1500,
  // Stamina: sprinting drains it, standing and jogging refill it. Tired legs
  // are slower and shoot softer, so shaping a move beats chasing the ball.
  staminaMax: 100,
  sprintDrain: 26,
  regen: 13,
  tiredBelow: 25,
  tiredSpeed: 0.74,
  tiredShot: 0.82,
  // A tackle lunges the controlled player at the ball carrier; it costs stamina.
  tackleCost: 9,
  tackleRange: 34,
  tackleCooldown: 0.9,
};

export const BALL = {
  radius: 8,
  // Rolling drag: exponential decay, per second. A 460 pass then travels about
  // 500 units and arrives near trapping speed; a 700 shot still carries pace
  // into the goal. A lifted ball meets far less drag in the air.
  groundDrag: 0.9,
  airDrag: 0.25,
  gravity: 620, // pulls a lifted ball back to the turf
  maxSpeed: 820,
  // A pass travels: quick, flat, and led ahead of the receiver's run.
  passSpeed: 460,
  passLead: 0.35,
  // A shot rises: the harder the charge, the higher it climbs and the faster it flies.
  shotMin: 380,
  shotMax: 760,
  shotLiftMin: 110,
  shotLiftMax: 300,
  controlRadius: 26, // how close a player must be to trap the ball
  trapSpeed: 230, // a ball slower than this is trapped on contact
};

// The clock: one real second is one game minute. A half is 45 game-minutes, so a
// full match lasts about three real minutes plus stoppages. The match can end:
// full time blows at 90:00 and the result screen follows.
export const MATCH = {
  halfMinutes: 45,
  halves: 2,
  goalCelebrateSeconds: 2.6,
  throwInSeconds: 1.1,
  kickoffSeconds: 0.9,
};

// The keeper: how they stand, how they dive, and how close the ball must be to
// be parried. The dive reads the shot's line part-way ahead: a keeper who read
// it perfectly would save everything, so the read is partial and a ball placed
// in the far corner beats them.
export const KEEPER = {
  diveSpeed: 300,
  diveLead: 0.55,
  diveTrigger: 300,
  parryRadius: 22,
  // How far the keeper under-reads an angled shot: a ball travelling across
  // the mouth is read late, so the dive ends short of the far corner by up to
  // this many units. A straight shot is read true.
  readError: 45,
};

// Crowd: the stands hold this many specks, each with its own seat and shirt colour.
export const CROWD = { count: 640, jumpOnGoal: 1.6 };

// Sounds are all made in code (WebAudio): no audio files are shipped.
export const AUDIO = { enabled: true };
