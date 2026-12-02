// NEON VELOCITY — every number the game runs on, in one place. The world,
// the track builder and the renderer only read these values; nothing here
// touches the DOM, the network or the clock, so the headless probe can
// import this file under plain Node and drive the same race.

// Where best lap times live in localStorage: one JSON object, keyed by
// track id, holding seconds as numbers.
export const BEST_KEY = 'neon-velocity-best-times';

// The playfield the renderer draws into, in pixels. The canvas is scaled
// to fit the window, so this is the game's own coordinate system.
export const VIEW = { width: 1280, height: 720 };

// The race advances in fixed steps of this many seconds. The main loop
// runs several steps in a slow frame and none in a fast one.
export const STEP = 1 / 60;

// Typefaces: the workhorse for HUD labels, and the heavy display face for
// the big numbers — lap, position, speed, countdown.
export const FONT = `'Trebuchet MS', Verdana, sans-serif`;
export const FONT_DISPLAY = `'Arial Black', 'Trebuchet MS', sans-serif`;

// HUD and panel colours. The tracks bring their own sky and road colours.
export const PALETTE = {
  text: '#f2ede4',
  muted: '#9aa3b2',
  gold: '#ffd166',
  hudShadow: 'rgba(3, 6, 18, 0.55)',
  boost: '#00e5ff',
  panel: 'rgba(8, 12, 28, 0.92)',
  panelEdge: 'rgba(55, 230, 255, 0.45)',
  good: '#34c759',
};

// The player car. Speeds are world units per second; the HUD reads about
// 320 km/h at maxSpeed. Off the road the car is dragged down to a 45%
// crawl but never to a stop, so it can always drive back.
export const CAR = {
  maxSpeed: 12000,
  accel: 6200,
  brake: 15000,
  decel: 4200,
  offRoadDecel: 7200,
  boostMultiplier: 1.45,
  boostSeconds: 2.2,
  steer: 2.2,
  centrifugal: 0.3,
  offRoadLimit: 1.15,
  width: 0.42,
  bumpSlow: 0.72,
  maxNitro: 3,
};

// The race format. The countdown is 2 seconds of beeps: the world adds
// 0.4 s of grace, so the screen shows 3, 2, 1, GO. Rivals start ahead of
// the player on the grid, so the player begins 6th and races through them.
export const RACE = {
  rivals: 5,
  laps: 3,
  countdown: 2,
  gridGap: 600,
  gridSpacing: 600,
};

// The road the renderer projects. One segment is 200 world units long;
// the camera sits 1000 units above the road and looks ahead with a depth
// of 0.84; 300 segments are drawn, and the fog closes in over that range.
export const ROAD = {
  segmentLength: 200,
  rumbleLength: 3,
  lanes: 3,
  roadWidth: 2000,
  cameraHeight: 1000,
  cameraDepth: 0.84,
  drawDistance: 300,
  fogDensity: 5,
};

// The three tracks. A section is [length in segments, curve, hill]: the
// curve bends the road (positive bends one way), the hill lifts it by
// hill * 200 world units across the section. Each track also carries its
// own dusk palette: sky, sun, ground, rumble strips, road, lane paint, fog.
export const TRACKS = [
  {
    id: 'sunset',
    name: 'Sunset Strip',
    tag: 'Coastal cruise at dusk',
    difficulty: 'EASY',
    sections: [
      [140, 0, 0], [120, 2, 8], [95, 0, 0], [140, -2, 12],
      [105, 0, -6], [130, 3, 0], [95, 0, 10], [150, -3, 0],
      [105, 2, 14], [95, 0, 0], [115, -2, -8], [60, 0, 0],
    ],
    skyTop: '#241040',
    skyBottom: '#c94b6d',
    sun: '#ffb02e',
    groundLight: '#16281c',
    groundDark: '#122016',
    rumbleLight: '#f5f0e6',
    rumbleDark: '#d23b3b',
    roadLight: '#3a3f4a',
    roadDark: '#343945',
    lane: '#e8e8e8',
    fog: '#241040',
  },
  {
    id: 'neoncity',
    name: 'Neon City',
    tag: 'Downtown lights, tight turns',
    difficulty: 'MEDIUM',
    sections: [
      [115, 0, 0], [130, 3, 6], [80, 0, 0], [140, -4, 10],
      [95, 0, -4], [150, 4, 0], [105, -2, 8], [130, 5, 0],
      [80, 0, 12], [140, -5, 0], [105, 2, -6], [130, -3, 0], [70, 0, 0],
    ],
    skyTop: '#050514',
    skyBottom: '#123a6b',
    sun: '#37e6ff',
    groundLight: '#0e1626',
    groundDark: '#0b1220',
    rumbleLight: '#37e6ff',
    rumbleDark: '#ff2e88',
    roadLight: '#2c3140',
    roadDark: '#272c39',
    lane: '#37e6ff',
    fog: '#050514',
  },
  {
    id: 'volcano',
    name: 'Volcano Pass',
    tag: 'Hairpins over lava',
    difficulty: 'HARD',
    sections: [
      [105, 0, 0], [120, 4, 10], [80, 0, 0], [140, -5, 16],
      [95, 0, -8], [130, 6, 0], [80, 0, 12], [155, -6, 0],
      [105, 3, 18], [120, -4, 0], [95, 5, -10], [130, -3, 0], [80, 0, 0],
    ],
    skyTop: '#160a0a',
    skyBottom: '#7a1f0d',
    sun: '#ff4d2e',
    groundLight: '#241014',
    groundDark: '#1c0d10',
    rumbleLight: '#ffb02e',
    rumbleDark: '#8c1f28',
    roadLight: '#33282e',
    roadDark: '#2c2328',
    lane: '#ffb02e',
    fog: '#160a0a',
  },
];

// The five rivals. Pace is a fraction of the player's top speed; the
// rubber band in the world closes the gap either way, so the field stays
// close for a whole race instead of spreading out.
export const RIVALS = [
  { name: 'VEX', color: '#ff2e88', roof: '#4d0f2e', pace: 0.94 },
  { name: 'NOVA', color: '#ffb02e', roof: '#4d340f', pace: 0.92 },
  { name: 'ORION', color: '#37e6ff', roof: '#0f3a4d', pace: 0.90 },
  { name: 'BLAZE', color: '#ff4d2e', roof: '#4d160f', pace: 0.88 },
  { name: 'GHOST', color: '#b7c1d9', roof: '#2a2f3d', pace: 0.86 },
];
